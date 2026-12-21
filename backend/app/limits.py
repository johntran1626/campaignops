"""Demo spend limits for the public generate endpoint.

Each brief costs real API credit, so the public demo caps it two ways:
- per visitor: a rolling 24-hour count per client IP, kept in memory;
- site-wide: user runs saved in the last 24 hours (read from the store, so it survives restarts)
  plus briefs still in progress.
A free-tier restart clears the per-visitor counts; the site-wide cap still holds.
"""

import time
from collections import defaultdict, deque
from collections.abc import Callable
from dataclasses import dataclass

DAY_SECONDS = 24 * 60 * 60


@dataclass(frozen=True)
class LimitHit:
    message: str
    retry_after_seconds: int


class DemoLimiter:
    def __init__(
        self,
        per_visitor_per_day: int,
        site_per_day: int,
        clock: Callable[[], float] = time.time,
    ) -> None:
        self.per_visitor_per_day = per_visitor_per_day
        self.site_per_day = site_per_day
        self._clock = clock
        self._visits: dict[str, deque[float]] = defaultdict(deque)
        self._in_flight = 0

    def reserve(self, visitor: str, site_used_today: int) -> LimitHit | None:
        """Count one brief for this visitor, or say which limit it hits."""
        now = self._clock()
        visits = self._visits[visitor]
        while visits and visits[0] <= now - DAY_SECONDS:
            visits.popleft()
        if len(visits) >= self.per_visitor_per_day:
            wait = int(visits[0] + DAY_SECONDS - now) + 1 if visits else DAY_SECONDS
            return LimitHit(
                f"Demo limit reached: {self.per_visitor_per_day} briefs per visitor per day. "
                f"Try again in about {_hours(wait)}.",
                wait,
            )
        if site_used_today + self._in_flight >= self.site_per_day:
            return LimitHit(
                "The demo has hit its daily limit for everyone. Try again tomorrow.", 60 * 60
            )
        visits.append(now)
        self._in_flight += 1
        return None

    def finish(self) -> None:
        """The brief is done: saved (the store counts it from now on) or failed."""
        self._in_flight = max(0, self._in_flight - 1)

    def refund(self, visitor: str) -> None:
        """The brief never reached the model: give the visitor their try back."""
        visits = self._visits.get(visitor)
        if visits:
            visits.pop()


def _hours(seconds: int) -> str:
    hours = max(1, round(seconds / 3600))
    return "1 hour" if hours == 1 else f"{hours} hours"
