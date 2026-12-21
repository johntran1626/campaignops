"""Keep pytest off real services: no Supabase, and no Claude key unless running `-m paid`.

An env var that is already set (even empty) wins over `.env`, because load_dotenv does not override.
"""

import os

import pytest


def pytest_configure(config: pytest.Config) -> None:
    os.environ["DATABASE_URL"] = ""
    markexpr = config.getoption("markexpr") or ""
    if "paid" not in markexpr or "not paid" in markexpr:
        os.environ["ANTHROPIC_API_KEY"] = ""
