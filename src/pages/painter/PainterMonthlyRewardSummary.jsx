import React, { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { API_BASE_URL } from "../../config/api";
import "../../css/painter/PainterMonthlyRewardSummary.css";

const PainterMonthlyRewardSummary = () => {
  const [monthlyRewards, setMonthlyRewards] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchMonthlyRewards = useCallback(async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_BASE_URL}/api/painter/dashboard`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to fetch monthly rewards");
      }

      setMonthlyRewards(data.monthlyRewardSummary || []);
    } catch (error) {
      console.error("Painter monthly reward summary error:", error);
      toast.error(error.message || "Unable to load monthly rewards");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMonthlyRewards();
  }, [fetchMonthlyRewards]);

  const totalPoints = useMemo(
    () =>
      monthlyRewards.reduce(
        (total, item) => total + (Number(item.points) || 0),
        0
      ),
    [monthlyRewards]
  );
  const maxPoints = useMemo(
    () =>
      Math.max(
        ...monthlyRewards.map((item) => Number(item.points) || 0),
        0
      ),
    [monthlyRewards]
  );
  const currentMonth = monthlyRewards.find((item) => item.current);

  return (
    <div className="painter-monthly-summary-page">
      <div className="painter-monthly-summary-header">
        <div>
          <h1>Monthly Reward Summary</h1>
          <p>Review your reward points earned over the last six months</p>
        </div>
        <button
          type="button"
          className="painter-monthly-summary-refresh"
          onClick={fetchMonthlyRewards}
          disabled={loading}
          aria-label="Refresh monthly rewards"
          title="Refresh"
        >
          <RefreshCw className={loading ? "painter-monthly-summary-spin" : ""} size={18} />
        </button>
      </div>

      <div className="painter-monthly-summary-stats">
        <div>
          <span>Last six months</span>
          <strong>{loading ? "-" : totalPoints.toLocaleString()} points</strong>
        </div>
        <div>
          <span>Current month</span>
          <strong>
            {loading ? "-" : `${Number(currentMonth?.points || 0).toLocaleString()} points`}
          </strong>
        </div>
      </div>

      <section className="painter-monthly-summary-card">
        <div className="painter-monthly-summary-card-heading">
          <div>
            <h2>Rewards earned by month</h2>
            <p>Points include approved, released, and completed rewards.</p>
          </div>
          {maxPoints > 0 && (
            <span>Peak: {maxPoints.toLocaleString()} points</span>
          )}
        </div>

        {loading ? (
          <div className="painter-monthly-summary-state">Loading monthly rewards...</div>
        ) : monthlyRewards.length === 0 ? (
          <div className="painter-monthly-summary-state">No monthly reward data available.</div>
        ) : (
          <>
            <div className="painter-monthly-summary-chart">
              {monthlyRewards.map((item) => {
                const points = Number(item.points) || 0;
                const height = points > 0
                  ? Math.max(Number(item.percentage) || 0, 4)
                  : 0;

                return (
                  <div
                    className="painter-monthly-summary-column"
                    key={`${item.year}-${item.month}`}
                  >
                    <div className="painter-monthly-summary-bar-area">
                      {points > 0 && (
                        <span>{points.toLocaleString()}</span>
                      )}
                      <div
                        className={`painter-monthly-summary-bar${item.current ? " current" : ""}`}
                        style={{ height: `${height}%` }}
                        title={`${item.month} ${item.year}: ${points} points`}
                      />
                    </div>
                    <span className="painter-monthly-summary-month">
                      {item.month}
                    </span>
                    <small>{item.year}</small>
                  </div>
                );
              })}
            </div>

            <div className="painter-monthly-summary-table-wrapper">
              <table className="painter-monthly-summary-table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Reward points</th>
                    <th>Period</th>
                  </tr>
                </thead>
                <tbody>
                  {monthlyRewards.map((item) => (
                    <tr key={`${item.year}-${item.month}`}>
                      <td>{item.month} {item.year}</td>
                      <td>{(Number(item.points) || 0).toLocaleString()}</td>
                      <td>{item.current ? "Current month" : "Completed"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
};

export default PainterMonthlyRewardSummary;
