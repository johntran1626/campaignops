"""Write contracts/schema.json from the Pydantic contract. `--check` fails if the file is stale."""

import json
import sys
from pathlib import Path

from pydantic.json_schema import models_json_schema

from backend.app.contract import (
    BrazeCampaignPayload,
    CampaignBriefRequest,
    CampaignRunResponse,
    CampaignSummary,
    EvalRunSummary,
    HealthResponse,
)

OUT = Path(__file__).resolve().parent.parent / "contracts" / "schema.json"
MODELS = [
    CampaignBriefRequest,
    BrazeCampaignPayload,
    CampaignRunResponse,
    CampaignSummary,
    EvalRunSummary,
    HealthResponse,
]


def render() -> str:
    _, schema = models_json_schema(
        [(m, "serialization") for m in MODELS], title="CampaignOps contract"
    )
    return json.dumps(schema, indent=2, sort_keys=True) + "\n"


def main() -> int:
    text = render()
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text() != text:
            print("contracts/schema.json is stale: run `uv run python -m scripts.export_schema`")
            return 1
        return 0
    OUT.write_text(text)
    print(f"wrote {OUT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
