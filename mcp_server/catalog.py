"""Catalog data access. Two backends with one interface:
- PostgresCatalog: Supabase Postgres (DATABASE_URL set)
- FixtureCatalog: supabase/seed/catalog.yaml (offline dev, tests, CI)
Search/filter logic is shared and runs in Python: the catalog is ~50 SKUs. At real scale the
filters would move into SQL (see roadmap)."""

import json
import os
import time
from datetime import date
from pathlib import Path
from typing import Any, Literal, Protocol

import yaml
from pydantic import BaseModel

SEED_PATH = Path(__file__).resolve().parent.parent / "supabase" / "seed" / "catalog.yaml"
LOW_STOCK_UNITS = 5


class Product(BaseModel):
    sku: str
    name: str
    brand: str
    category: Literal["sneakers", "apparel", "accessories"]
    price_cents: int
    sale_price_cents: int | None
    regions: list[str]
    sizes: dict[str, int]
    tags: list[str]
    release_date: date | None = None

    @property
    def current_price_cents(self) -> int:
        return self.sale_price_cents if self.sale_price_cents is not None else self.price_cents

    @property
    def total_units(self) -> int:
        return sum(self.sizes.values())

    @property
    def in_stock_sizes(self) -> list[str]:
        return [s for s, n in self.sizes.items() if n > 0]

    @property
    def low_stock(self) -> bool:
        return 0 < self.total_units <= LOW_STOCK_UNITS


class SegmentFilterRow(BaseModel):
    attribute: str
    operator: str
    value: str


class Segment(BaseModel):
    id: str
    name: str
    region: str
    description: str
    filters: list[SegmentFilterRow]


class CatalogSource(Protocol):
    kind: Literal["postgres", "fixture"]

    def products(self) -> list[Product]: ...
    def segments(self) -> list[Segment]: ...


class FixtureCatalog:
    kind: Literal["postgres", "fixture"] = "fixture"

    def __init__(self, path: Path = SEED_PATH) -> None:
        data = yaml.safe_load(path.read_text())
        self._products = [Product.model_validate(p) for p in data["products"]]
        self._segments = [Segment.model_validate(s) for s in data["segments"]]

    def products(self) -> list[Product]:
        return self._products

    def segments(self) -> list[Segment]:
        return self._segments


class PostgresCatalog:
    """Reads products/segments from Postgres with a short in-process cache."""

    kind: Literal["postgres", "fixture"] = "postgres"
    TTL_SECONDS = 30.0

    def __init__(self, dsn: str) -> None:
        self._dsn = dsn
        self._loaded_at = 0.0
        self._products: list[Product] = []
        self._segments: list[Segment] = []

    def _refresh(self) -> None:
        if time.monotonic() - self._loaded_at < self.TTL_SECONDS and self._products:
            return
        import psycopg
        from psycopg.rows import dict_row

        with (
            psycopg.connect(self._dsn, prepare_threshold=None) as conn,
            conn.cursor(row_factory=dict_row) as cur,
        ):
            prows = cur.execute("select * from products order by sku").fetchall()
            srows = cur.execute("select * from segments order by id").fetchall()
        self._products = [Product.model_validate(_jsonish(r)) for r in prows]
        self._segments = [Segment.model_validate(_jsonish(r)) for r in srows]
        self._loaded_at = time.monotonic()

    def products(self) -> list[Product]:
        self._refresh()
        return self._products

    def segments(self) -> list[Segment]:
        self._refresh()
        return self._segments


def _jsonish(row: dict[str, Any]) -> dict[str, Any]:
    return {
        k: json.loads(v) if isinstance(v, str) and k in ("sizes", "filters") else v
        for k, v in row.items()
    }


def load_catalog() -> CatalogSource:
    dsn = os.environ.get("DATABASE_URL", "").strip()
    return PostgresCatalog(dsn) if dsn else FixtureCatalog()


class Catalog:
    """Query helpers shared by the MCP tools and the QA validator."""

    def __init__(self, source: CatalogSource) -> None:
        self.source = source

    def by_sku(self) -> dict[str, Product]:
        return {p.sku: p for p in self.source.products()}

    def get(self, sku: str) -> Product | None:
        return self.by_sku().get(sku)

    def segment(self, segment_id: str) -> Segment | None:
        return next((s for s in self.source.segments() if s.id == segment_id), None)

    def search(
        self,
        query: str = "",
        brand: str | None = None,
        category: str | None = None,
        max_price_cents: int | None = None,
        on_sale_only: bool = False,
        in_stock_only: bool = False,
        region: str | None = None,
        limit: int = 8,
    ) -> list[Product]:
        terms = [t for t in query.lower().replace("'", " ").split() if t]
        scored: list[tuple[int, Product]] = []
        for p in self.source.products():
            if brand and p.brand.lower() != brand.lower():
                continue
            if category and p.category != category:
                continue
            if max_price_cents is not None and p.current_price_cents > max_price_cents:
                continue
            if on_sale_only and p.sale_price_cents is None:
                continue
            if in_stock_only and p.total_units == 0:
                continue
            if region and region.upper() not in p.regions:
                continue
            haystack = " ".join([p.sku, p.name, p.brand, *p.tags]).lower()
            score = sum(1 for t in terms if t in haystack)
            if terms and score == 0:
                continue
            scored.append((score, p))
        scored.sort(key=lambda sp: (-sp[0], sp[1].sku))
        return [p for _, p in scored[: max(1, min(limit, 20))]]
