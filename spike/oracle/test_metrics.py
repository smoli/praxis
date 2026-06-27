"""Mirror of spike/metrics.test.ts — keeps the Python oracle's metrics in lockstep
with the TypeScript harness. Run with: pytest (no torch needed)."""

import pytest

from metrics import mean, percentile, recall_at_k, reciprocal_rank


class TestRecallAtK:
    def test_fraction_of_relevant_in_top_k(self):
        ranked = ["a", "b", "c", "d"]
        assert recall_at_k(ranked, {"a", "c"}, 3) == 1.0
        assert recall_at_k(ranked, {"a", "d"}, 2) == 0.5

    def test_counts_each_relevant_once_despite_duplicates(self):
        assert recall_at_k(["a", "a", "a"], {"a", "b"}, 3) == 0.5

    def test_clamps_k_larger_than_ranking(self):
        assert recall_at_k(["a", "b"], {"a", "b"}, 99) == 1.0

    def test_zero_when_nothing_relevant_in_top_k(self):
        assert recall_at_k(["x", "y", "z"], {"a"}, 2) == 0.0

    def test_zero_for_non_positive_k(self):
        assert recall_at_k(["a"], {"a"}, 0) == 0.0
        assert recall_at_k(["a"], {"a"}, -5) == 0.0

    def test_raises_on_empty_relevant(self):
        with pytest.raises(ValueError, match="non-empty"):
            recall_at_k(["a"], set(), 5)

    def test_empty_ranking(self):
        assert recall_at_k([], {"a"}, 5) == 0.0


class TestReciprocalRank:
    def test_first_hit_position(self):
        assert reciprocal_rank(["a", "b", "c"], {"b"}) == 1 / 2
        assert reciprocal_rank(["a", "b", "c"], {"a"}) == 1.0

    def test_zero_when_no_hit(self):
        assert reciprocal_rank(["a", "b"], {"z"}) == 0.0
        assert reciprocal_rank([], {"z"}) == 0.0


class TestMean:
    def test_average(self):
        assert mean([1, 2, 3, 4]) == 2.5

    def test_empty(self):
        assert mean([]) == 0.0


class TestPercentile:
    def test_nearest_rank(self):
        xs = [10, 20, 30, 40, 50]
        assert percentile(xs, 50) == 30
        assert percentile(xs, 95) == 50

    def test_order_independent(self):
        assert percentile([50, 10, 40, 20, 30], 50) == 30

    def test_bounds_and_empty(self):
        assert percentile([5, 1, 9], 0) == 1
        assert percentile([5, 1, 9], 100) == 9
        assert percentile([], 95) == 0.0
