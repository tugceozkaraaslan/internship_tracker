import unittest
from unittest.mock import patch

from .check_live_isolation import TokenInputError, parse_token, report
from .test_auth import USER_A, token_for


class TokenInputTests(unittest.TestCase):
    def test_accepts_only_one_bearer_prefix(self):
        token = token_for(USER_A)
        for value in (token, f" Bearer {token} ", f" \r\naUtHoRiZaTiOn:  bEaReR\t{token}\r\n"):
            self.assertEqual(parse_token(value), token)
        with self.assertRaisesRegex(TokenInputError, "iki kez"):
            parse_token(f"Authorization: Bearer Bearer {token}")

    def test_rejects_empty_malformed_and_expired_input_without_echo(self):
        for value, category in (
            ("Authorization: Bearer ", "boş"), ("broken-token", "biçimi"),
            ("bad.jwt.signature", "başlığı"), (token_for(USER_A, exp=1), "süresi dolmuş"),
        ):
            with self.subTest(category=category), self.assertRaisesRegex(TokenInputError, category) as error:
                parse_token(value)
            self.assertNotIn(value, str(error.exception))

    def test_reports_401_without_returning_private_response_details(self):
        with patch("builtins.print") as output:
            self.assertFalse(report("GET /applications", "A", 200, 401))
        self.assertIn("API oturumu reddetti", output.call_args.args[0])
