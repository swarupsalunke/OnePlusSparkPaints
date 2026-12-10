import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { API_BASE_URL } from "../../config/api";
import "../../css/painter/PainterRewardAnalytics.css";

const EMPTY_ANALYTICS = {
  monthlyRewards: [],
  monthlyScans: [],
  averageRewardPerScan: 0,
  redemptionRate: 0,
  bestMonth: {
    month: "-",
    year: null,
    rewardsEarned: 0,
  },
};

const PainterRewardAnalytics = () => {
  const [analytics, setAnalytics] = useState(EMPTY_ANALYTICS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchRewardAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_BASE_URL}/api/painter/reward-analytics`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Failed to fetch reward analytics"
        );
      }

      const result = data.analytics || {};
      setAnalytics({
        ...EMPTY_ANALYTICS,
        ...result,
        monthlyRewards: Array.isArray(result.monthlyRewards)
          ? result.monthlyRewards
          : [],
        monthlyScans: Array.isArray(result.monthlyScans)
          ? result.monthlyScans
          : [],
        bestMonth: {
          ...EMPTY_ANALYTICS.bestMonth,
          ...(result.bestMonth || {}),
        },
      });
    } catch (err) {
      console.error("Reward analytics error:", err);
      setError(err.message || "Failed to load reward analytics");
      toast.error(
        err.message || "Failed to load reward analytics"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRewardAnalytics();
  }, [fetchRewardAnalytics]);

  const getMaxValue = (data, key) => {
    if (!data || data.length === 0) {
      return 0;
    }

    return Math.max(
      ...data.map((item) => Math.max(0, Number(item[key]) || 0)),
      0
    );
  };

  const getBarHeight = (value, maxValue) => {
    if (!value || !maxValue) {
      return 0;
    }

    return Math.min(100, Math.max((value / maxValue) * 100, 8));
  };

  if (loading) {
    return (
      <div className="painter-reward-analytics-page">
        <div className="painter-reward-analytics-loading">
          Loading reward analytics...
        </div>
      </div>
    );
  }

  const rewardsMax = getMaxValue(
    analytics.monthlyRewards,
    "rewardsEarned"
  );

  const scansMax = getMaxValue(
    analytics.monthlyScans,
    "scans"
  );

  return (
    <div className="painter-reward-analytics-page">
      {/* Header */}
      <div className="painter-reward-analytics-header">
        <div>
          <h1>Reward Analytics</h1>
          <p>
            Track your reward performance and activity
          </p>
        </div>
        <button
          type="button"
          className="painter-reward-analytics-refresh"
          onClick={fetchRewardAnalytics}
          disabled={loading}
          aria-label="Refresh reward analytics"
          title="Refresh"
        >
          <RefreshCw size={17} className={loading ? "spinning" : ""} />
        </button>
      </div>

      {error && (
        <div className="painter-reward-analytics-error-banner" role="alert">
          <span>{error}</span>
          <button type="button" onClick={fetchRewardAnalytics} disabled={loading}>
            Retry
          </button>
        </div>
      )}

      {/* Charts */}
      <div className="painter-reward-analytics-charts">
        {/* Monthly Rewards */}
        <div className="painter-reward-analytics-chart-card rewards-chart">
          <h2>Monthly Rewards Earned</h2>

          <div className="painter-reward-analytics-chart">
            <div className="painter-reward-analytics-bars">
              {analytics.monthlyRewards.length > 0 ? analytics.monthlyRewards.map((item, index) => {
                return (
                  <div
                    className="painter-reward-analytics-bar-item"
                    key={`${item.month}-${item.year}`}
                  >
                    <div className="painter-reward-analytics-bar-area">
                      <div
                        className={`painter-reward-analytics-bar ${
                          index === analytics.monthlyRewards.length - 1 ? "active" : ""
                        }`}
                        style={{
                          height: `${getBarHeight(
                            Number(item.rewardsEarned) || 0,
                            rewardsMax
                          )}%`,
                        }}
                        title={`${item.rewardsEarned} points`}
                      />
                    </div>

                    <span>{item.month}</span>
                  </div>
                );
              }) : (
                <p className="painter-reward-analytics-empty">
                  No reward data for the last six months.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Monthly Scans */}
        <div className="painter-reward-analytics-chart-card scans-chart">
          <h2>Monthly Scans</h2>

          <div className="painter-reward-analytics-chart">
            <div className="painter-reward-analytics-bars">
              {analytics.monthlyScans.length > 0 ? analytics.monthlyScans.map((item, index) => {
                return (
                  <div
                    className="painter-reward-analytics-bar-item"
                    key={`${item.month}-${item.year}`}
                  >
                    <div className="painter-reward-analytics-bar-area">
                      <div
                        className={`painter-reward-analytics-bar ${
                          index === analytics.monthlyScans.length - 1 ? "active" : ""
                        }`}
                        style={{
                          height: `${getBarHeight(
                            Number(item.scans) || 0,
                            scansMax
                          )}%`,
                        }}
                        title={`${item.scans} scans`}
                      />
                    </div>

                    <span>
                      {item.month}
                    </span>
                  </div>
                );
              }) : (
                <p className="painter-reward-analytics-empty">
                  No successful scans for the last six months.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="painter-reward-analytics-summary">
        {/* Average Reward */}
        <div className="painter-reward-analytics-summary-card">
          <div className="painter-reward-analytics-summary-icon reward-icon">
            *
          </div>

          <div>
            <span>Avg. Reward / Scan</span>

            <strong>
              {Number(analytics.averageRewardPerScan || 0).toLocaleString("en-IN")} pts
            </strong>

            <small>Last 30 days</small>
          </div>
        </div>

        {/* Redemption Rate */}
        <div className="painter-reward-analytics-summary-card">
          <div className="painter-reward-analytics-summary-icon redemption-icon">
            %
          </div>

          <div>
            <span>Redemption Rate</span>

            <strong>
              {Number(analytics.redemptionRate || 0).toLocaleString("en-IN", {
                maximumFractionDigits: 2,
              })}%
            </strong>

            <small>
              {analytics.redemptionRate > 0
                ? "Based on earned rewards"
                : "No redemption data"}
            </small>
          </div>
        </div>

        {/* Best Month */}
        <div className="painter-reward-analytics-summary-card">
          <div className="painter-reward-analytics-summary-icon month-icon">
            ■
          </div>

          <div>
            <span>Best Month</span>

            <strong>
              {analytics.bestMonth?.month || "-"}
            </strong>

            <small>
              {analytics.bestMonth?.year ? `${analytics.bestMonth.year} · ` : ""}
              {analytics.bestMonth?.rewardsEarned || 0}{" "}
              points earned
            </small>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PainterRewardAnalytics;