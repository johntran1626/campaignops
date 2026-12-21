"""Load the repo-root .env before any module reads settings at import (the catalog does).
Variables already set in the environment (Render, pytest) win over .env."""

from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / ".env")
