"""Run read-only isolation checks against the local API with two existing sessions."""

import getpass
import logging
import re
import sys
import time
from uuid import UUID
import warnings

import httpx

from .auth import JWT_FORMAT, decode_segment

API_URL = "http://127.0.0.1:8000"


class TokenInputError(ValueError):
    """An input error whose message must never contain the submitted value."""


def parse_token(value: str) -> str:
    token = value.strip()
    token = re.sub(r"^Authorization\s*:\s*", "", token, count=1, flags=re.IGNORECASE)
    token = re.sub(r"^Bearer(?:\s+|$)", "", token, count=1, flags=re.IGNORECASE).strip()
    if not token:
        raise TokenInputError("Token girişi boş.")
    if re.match(r"^Bearer(?:\s+|$)", token, flags=re.IGNORECASE):
        raise TokenInputError("Bearer öneki iki kez girildi.")
    if len(token) > 8192 or not JWT_FORMAT.fullmatch(token):
        raise TokenInputError("JWT biçimi geçersiz veya yapıştırılan değer eksik.")
    try:
        header, payload, _ = token.split(".")
        decode_segment(header)
        claims = decode_segment(payload)
        UUID(claims["sub"])
        expiration = claims["exp"]
        if type(expiration) is not int:
            raise ValueError
    except (ValueError, KeyError, TypeError, AttributeError):
        raise TokenInputError("JWT başlığı veya oturum alanları geçersiz.") from None
    if expiration <= time.time():
        raise TokenInputError("Tokenın süresi dolmuş görünüyor. Tarayıcı testini kullan.")
    return token


def read_token(role: str) -> str:
    try:
        return parse_token(getpass.getpass(f"{role} Authorization başlığı veya access token (gizli): "))
    except TokenInputError as error:
        raise TokenInputError(f"{role}: {error}") from None


def report(endpoint: str, role: str, expected: int, actual: int, check: bool = True) -> bool:
    passed = actual == expected and check
    print(f"{endpoint} | {role} | beklenen {expected} | gerçek {actual} | "
          f"{'başarılı' if passed else 'başarısız'}")
    if actual == 401:
        print("Kategori: API oturumu reddetti. Yanıt, reddin ayrıntılı nedenini açıklamıyor.")
    return passed


def main() -> int:
    if not sys.stdin.isatty():
        print("Girdi yalnızca gizli giriş destekleyen etkileşimli bir terminalden alınır.")
        return 2

    warnings.simplefilter("error", getpass.GetPassWarning)
    a_token = read_token("A")
    b_token = read_token("B")
    a_headers = {"Authorization": f"Bearer {a_token}"}
    b_headers = {"Authorization": f"Bearer {b_token}"}
    with httpx.Client(base_url=API_URL, trust_env=False, follow_redirects=False, timeout=10) as client:
        a_list = client.get("/applications", headers=a_headers)
        b_list = client.get("/applications", headers=b_headers)
        a_ok = report("GET /applications", "A", 200, a_list.status_code)
        if not a_ok or b_list.status_code != 200:
            report("GET /applications", "B", 200, b_list.status_code)
            print("İki geçerli oturum doğrulanamadı. Tekil kayıt testleri çalıştırılmadı.")
            return 1

        # Only compare session identities after the API has accepted both tokens.
        a_user = UUID(decode_segment(a_token.split(".")[1])["sub"])
        b_user = UUID(decode_segment(b_token.split(".")[1])["sub"])
        if a_user == b_user:
            print("İki farklı hesap gerekli. Sahiplik testleri çalıştırılmadı.")
            return 2
        a_ids = {UUID(item["id"]) for item in a_list.json()}
        b_ids = {UUID(item["id"]) for item in b_list.json()}
        if not a_ids:
            print("A hesabında mevcut başvuru yok. En az bir başvurusu olan hesabı A olarak kullanın.")
            return 2
        isolated = report("GET /applications", "B", 200, b_list.status_code, a_ids.isdisjoint(b_ids))
        if not isolated:
            print("Hesap listeleri kesişiyor. Test durduruldu.")
            return 1
        path = f"/applications/{min(a_ids)}"
        mine = client.get(path, headers=a_headers)
        if not report("GET /applications/{id}", "A", 200, mine.status_code):
            return 1
        foreign = client.get(path, headers=b_headers)
        if not report("GET /applications/{id}", "B", 404, foreign.status_code):
            print("Beklenmeyen erişim sonucu. Test durduruldu.")
            return 1
    return 0


if __name__ == "__main__":
    logging.disable(logging.CRITICAL)
    try:
        raise SystemExit(main())
    except (KeyboardInterrupt, EOFError):
        raise SystemExit(2) from None
    except TokenInputError as error:
        print(error)
        raise SystemExit(2) from None
    except Exception as error:
        print(f"Test tamamlanamadı ({type(error).__name__}).")
        raise SystemExit(2) from None
