"""Create a Windows DPAPI-encrypted logical snapshot of the applications table."""

import argparse
import csv
import ctypes
from ctypes import wintypes
from datetime import datetime, timezone
import hashlib
import io
import json
import logging
from pathlib import Path
import sys

import psycopg
from sqlalchemy.dialects.postgresql.psycopg import PGDialect_psycopg

from .config import load_settings
from .postgres_store import parse_database_url

BACKUP_DIR = Path(__file__).resolve().parents[1] / ".db-backups"
TABLE = "internship_tracker.applications"


class DataBlob(ctypes.Structure):
    _fields_ = [("length", wintypes.DWORD), ("data", ctypes.POINTER(ctypes.c_char))]


def protect(data: bytes, *, decrypt: bool = False) -> bytes:
    buffer = ctypes.create_string_buffer(data)
    source = DataBlob(len(data), ctypes.cast(buffer, ctypes.POINTER(ctypes.c_char)))
    result = DataBlob()
    crypt32 = ctypes.WinDLL("crypt32", use_last_error=True)
    operation = crypt32.CryptUnprotectData if decrypt else crypt32.CryptProtectData
    operation.argtypes = [
        ctypes.POINTER(DataBlob), ctypes.c_void_p, ctypes.c_void_p,
        ctypes.c_void_p, ctypes.c_void_p, wintypes.DWORD, ctypes.POINTER(DataBlob),
    ]
    operation.restype = wintypes.BOOL
    if not operation(ctypes.byref(source), None, None, None, None, 1, ctypes.byref(result)):
        raise ctypes.WinError(ctypes.get_last_error())
    free = ctypes.WinDLL("kernel32").LocalFree
    free.argtypes = [ctypes.c_void_p]
    free.restype = ctypes.c_void_p
    try:
        return ctypes.string_at(result.data, result.length)
    finally:
        free(result.data)


def snapshot() -> tuple[dict, dict]:
    settings = load_settings()
    if settings.data_store != "postgres":
        raise ValueError("PostgreSQL mode required")
    url = parse_database_url(settings.database_url)
    _, options = PGDialect_psycopg().create_connect_args(url)
    options["connect_timeout"] = 5
    with psycopg.connect(**options) as conn, conn.cursor() as cur:
        cur.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        # Fail if RLS would filter the snapshot taken by a restricted login.
        cur.execute("SET LOCAL row_security = off")
        cur.execute("""
            SELECT c.relrowsecurity, c.relforcerowsecurity,
                   r.rolsuper OR r.rolbypassrls, pg_has_role(c.relowner, 'USAGE'),
                   has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE'),
                   has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE'),
                   has_database_privilege(current_user, current_database(), 'CONNECT'),
                   has_column_privilege(current_user, 'auth.users', 'id', 'REFERENCES')
            FROM pg_class c JOIN pg_roles r ON r.rolname = current_user
            WHERE c.oid = 'internship_tracker.applications'::regclass
        """)
        rls, force_rls, bypass, owner, anon, authenticated, _, references = cur.fetchone()
        cur.execute("""
            SELECT a.attname, format_type(a.atttypid, a.atttypmod), a.attnotnull,
                   a.attidentity, pg_get_expr(d.adbin, d.adrelid)
            FROM pg_attribute a LEFT JOIN pg_attrdef d
                ON d.adrelid = a.attrelid AND d.adnum = a.attnum
            WHERE a.attrelid = 'internship_tracker.applications'::regclass
                  AND a.attnum > 0 AND NOT a.attisdropped ORDER BY a.attnum
        """)
        columns = cur.fetchall()
        cur.execute("""
            SELECT conname, pg_get_constraintdef(oid), convalidated
            FROM pg_constraint WHERE conrelid = 'internship_tracker.applications'::regclass
            ORDER BY conname
        """)
        constraints = cur.fetchall()
        cur.execute("""
            SELECT indexname, indexdef FROM pg_indexes
            WHERE schemaname = 'internship_tracker' AND tablename = 'applications' ORDER BY indexname
        """)
        indexes = cur.fetchall()
        cur.execute("""
            SELECT policyname, permissive, roles, cmd, qual, with_check FROM pg_policies
            WHERE schemaname = 'internship_tracker' AND tablename = 'applications'
        """)
        policies = cur.fetchall()
        cur.execute("""
            SELECT grantor, grantee, privilege_type, is_grantable
            FROM information_schema.table_privileges
            WHERE table_schema = 'internship_tracker' AND table_name = 'applications'
        """)
        grants = cur.fetchall()
        names = {column[0] for column in columns}
        cur.execute("SELECT count(*) FROM internship_tracker.applications")
        count = cur.fetchone()[0]
        unowned = count
        if "user_id" in names:
            cur.execute("SELECT count(*) FROM internship_tracker.applications WHERE user_id IS NULL")
            unowned = cur.fetchone()[0]
        with cur.copy("COPY internship_tracker.applications TO STDOUT WITH (FORMAT CSV, HEADER)") as copy:
            data = b"".join(bytes(chunk) for chunk in copy).decode("utf-8")
        report = {
            "tls": conn.pgconn.ssl_in_use, "user_id": "user_id" in names,
            "created_order": "created_order" in names,
            "foreign_key": any(row[0] == "applications_user_id_fkey" for row in constraints),
            "owner_check": any(row[0] == "applications_owner_required" for row in constraints),
            "owner_index": any(row[0] == "applications_user_order_idx" for row in indexes),
            "rls": rls, "policy_count": len(policies), "row_count": count, "unowned_count": unowned,
            "role_bypasses_rls": bypass, "role_can_act_as_owner": owner,
            "role_can_reference_auth_users_id": references,
            "anon_has_table_crud_grant": anon, "authenticated_has_table_crud_grant": authenticated,
        }
        backup = {
            "format": 1, "table": TABLE, "captured_at": datetime.now(timezone.utc).isoformat(),
            "schema": {"columns": columns, "constraints": constraints, "indexes": indexes,
                       "policies": policies, "grants": grants, "rls": rls, "force_rls": force_rls},
            "csv": data, "row_count": count,
        }
        return backup, report


def validate(payload: dict) -> None:
    rows = csv.reader(io.StringIO(payload["csv"], newline=""))
    header = next(rows)
    expected = [column[0] for column in payload["schema"]["columns"]]
    if header != expected or payload["table"] != TABLE or payload["format"] != 1:
        raise ValueError("Invalid snapshot format")
    id_index = header.index("id")
    ids = set()
    for row in rows:
        if len(row) != len(header) or not row[id_index] or row[id_index] in ids:
            raise ValueError("Invalid snapshot row")
        ids.add(row[id_index])
    if len(ids) != payload["row_count"]:
        raise ValueError("Snapshot row count mismatch")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", type=Path, help="Verify an existing backup without printing its contents.")
    args = parser.parse_args()
    if sys.platform != "win32":
        raise OSError("Windows DPAPI required")
    if args.verify:
        encrypted = args.verify.read_bytes()
        payload = json.loads(protect(encrypted, decrypt=True))
        validate(payload)
        print(f"Backup verified; rows: {payload['row_count']}; SHA-256: {hashlib.sha256(encrypted).hexdigest()}")
        return

    payload, report = snapshot()
    validate(payload)
    contents = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    encrypted = protect(contents)
    BACKUP_DIR.mkdir(exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    path = BACKUP_DIR / f"applications-{stamp}.dpapi"
    with path.open("xb") as file:
        file.write(encrypted)
    downloaded = path.read_bytes()
    if protect(downloaded, decrypt=True) != contents:
        raise ValueError("Backup verification mismatch")
    print("Preflight:", json.dumps(report))
    print("Verified backup:", path)
    print("Encrypted SHA-256:", hashlib.sha256(downloaded).hexdigest())


if __name__ == "__main__":
    logging.disable(logging.CRITICAL)
    try:
        main()
    except Exception as exc:
        state = getattr(exc, "sqlstate", None)
        print(f"Backup failed: {type(exc).__name__}" + (f" (SQLSTATE {state})" if state else ""), file=sys.stderr)
        raise SystemExit(1) from None
