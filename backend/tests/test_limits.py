"""Demo spend limits: per visitor per rolling day, and site-wide per day."""

from backend.app.limits import DAY_SECONDS, DemoLimiter


class Clock:
    def __init__(self) -> None:
        self.now = 1_000_000.0

    def __call__(self) -> float:
        return self.now


def test_visitor_limit_then_resets_after_a_day() -> None:
    clock = Clock()
    lim = DemoLimiter(per_visitor_per_day=2, site_per_day=100, clock=clock)
    assert lim.reserve("a", 0) is None
    lim.finish()
    assert lim.reserve("a", 0) is None
    lim.finish()
    hit = lim.reserve("a", 0)
    assert hit is not None and "2 briefs per visitor" in hit.message
    assert lim.reserve("b", 0) is None, "another visitor has their own count"
    lim.finish()
    clock.now += DAY_SECONDS
    assert lim.reserve("a", 0) is None


def test_site_cap_counts_saved_runs_and_in_flight() -> None:
    lim = DemoLimiter(per_visitor_per_day=10, site_per_day=3)
    assert lim.reserve("a", 1) is None  # 1 saved + 0 in flight
    assert lim.reserve("b", 1) is None  # 1 saved + 1 in flight
    hit = lim.reserve("c", 1)  # 1 saved + 2 in flight = cap
    assert hit is not None and "everyone" in hit.message
    lim.finish()
    lim.finish()
    assert lim.reserve("c", 2) is None


def test_refund_gives_the_try_back() -> None:
    lim = DemoLimiter(per_visitor_per_day=1, site_per_day=10)
    assert lim.reserve("a", 0) is None
    lim.refund("a")
    lim.finish()
    assert lim.reserve("a", 0) is None
