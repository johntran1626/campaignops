"""Load versioned system prompts from /prompts."""

from functools import cache
from pathlib import Path

from backend.app.contract import PromptVersion

PROMPTS = Path(__file__).resolve().parents[2] / "prompts"


@cache
def system_prompt(version: PromptVersion) -> str:
    text = (PROMPTS / version / "system.md").read_text()
    text = text.replace("{{BRAND_VOICE}}", (PROMPTS / "brand_voice.md").read_text())
    return text.replace("{{QA_RULES}}", (PROMPTS / "qa_rules.md").read_text())
