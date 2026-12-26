import os
import unittest
from unittest.mock import patch

from .config import load_settings


class ProductionSettingsTests(unittest.TestCase):
    environment = {
        "TRACKER_ENV": "production",
        "DATA_STORE": "postgres",
        "DATABASE_URL": "postgresql://test.invalid/test?sslmode=verify-full",
        "SUPABASE_URL": "https://auth.invalid",
        "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_fixture",
        "TRACKER_CORS_ORIGINS": "https://tracker.invalid",
        "PORT": "10000",
    }

    def settings(self, **changes):
        with patch.dict(os.environ, {**self.environment, **changes}, clear=True), patch("backend.config.dotenv_values", return_value={}):
            return load_settings()

    def test_hosted_process_uses_platform_port(self):
        settings = self.settings()
        self.assertEqual((settings.host, settings.port), ("0.0.0.0", 10000))
        self.assertEqual(settings.cors_origins, ("https://tracker.invalid",))

    def test_invalid_production_settings_stop_startup(self):
        for changes in (
            {"DATA_STORE": "memory"}, {"DATABASE_URL": ""},
            {"DATABASE_URL": "postgresql://fixture.invalid/test"},
            {"SUPABASE_PUBLISHABLE_KEY": "sb_publishable_..."},
            {"SUPABASE_URL": "http://fixture.invalid"},
            {"TRACKER_CORS_ORIGINS": "*"}, {"TRACKER_CORS_ORIGINS": ""},
            {"TRACKER_CORS_ORIGINS": "http://localhost:5173"},
        ):
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                self.settings(**changes)
