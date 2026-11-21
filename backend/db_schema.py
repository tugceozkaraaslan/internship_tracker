from typing import get_args

from sqlalchemy import (
    BigInteger, Boolean, CheckConstraint, Column, Date, Identity, MetaData,
    String, Table, Uuid, false,
)

from .models import Status

SCHEMA = "internship_tracker"
metadata = MetaData(schema=SCHEMA)
statuses = ", ".join(f"'{value}'" for value in get_args(Status))

applications = Table(
    "applications",
    metadata,
    Column("id", Uuid(as_uuid=True), primary_key=True),
    Column("user_id", Uuid(as_uuid=True), nullable=True),
    Column("created_order", BigInteger, Identity(), nullable=False, unique=True),
    Column("company", String(100), nullable=False),
    Column("position", String(120), nullable=False),
    Column("country", String(80), nullable=False),
    Column("date", Date, nullable=False),
    Column("status", String(20), nullable=False),
    Column("url", String(2000), nullable=False, server_default=""),
    Column("notes", String(3000), nullable=False, server_default=""),
    Column("is_demo", Boolean, nullable=False, server_default=false()),
    CheckConstraint(f"status IN ({statuses})", name="applications_valid_status"),
)
