import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { API_BASE_URL } from "../../config/api";
import "../../css/painter/PainterRedemptionHistory.css";

const PainterRedemptionHistory = () => {
  const navigate = useNavigate();
  const [redemptions, setRedemptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchRedemptionHistory = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_BASE_URL}/api/painter/redemption-history`,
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
          data.message ||
            "Failed to fetch redemption history"
        );
      }

      if (!Array.isArray(data.redemptions)) {
        throw new Error("Redemption history response is invalid");
      }

      setRedemptions(data.redemptions);
    } catch (err) {
      console.error(
        "Redemption History Error:",
        err
      );

      toast.error(
        err.message ||
          "Failed to load redemption history"
      );
      setError(err.message || "Failed to load redemption history");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRedemptionHistory();
  }, [fetchRedemptionHistory]);

  const formatDate = (date) => {
    if (!date) {
      return "-";
    }

    return new Date(date).toLocaleDateString(
      "en-IN",
      {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }
    );
  };

  const formatAmount = (amount, type) => {
    const value = Number(amount || 0);

    if (type === "Cash") {
      return `₹${value.toLocaleString("en-IN")}`;
    }

    return `${value.toLocaleString("en-IN")} points`;
  };

  const getStatusClass = (status) => {
    return String(status || "")
      .toLowerCase()
      .replace(/\s+/g, "-");
  };

  return (
    <div className="painter-redemption-history-page">
      <div className="painter-redemption-history-container">

        {/* HEADER */}
        <div className="painter-redemption-history-header">
          <div>
            <h1>Redemption History</h1>
            <p>
              Oneplus Spark PAINTS • Painter experience
            </p>
          </div>
          <button
            type="button"
            className="painter-redemption-history-refresh"
            onClick={fetchRedemptionHistory}
            disabled={loading}
            aria-label="Refresh redemption history"
            title="Refresh"
          >
            <RefreshCw size={17} />
          </button>
        </div>

        {/* TABLE CARD */}
        <div className="painter-redemption-history-card">

          {loading ? (
            <div className="painter-redemption-history-loading">
              Loading redemption history...
            </div>
          ) : error && redemptions.length === 0 ? (
            <div className="painter-redemption-history-error" role="alert">
              <span>{error}</span>
              <button type="button" onClick={fetchRedemptionHistory} disabled={loading}>
                Retry
              </button>
            </div>
          ) : (
            <div className="painter-redemption-history-table-wrapper">
              {error && (
                <div className="painter-redemption-history-error-banner" role="alert">
                  {error}
                </div>
              )}

              <table className="painter-redemption-history-table">

                <thead>
                  <tr>
                    <th>Request ID</th>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {redemptions.length > 0 ? (
                    redemptions.map((redemption) => (
                      <tr key={redemption._id}>
                        <td>
                          {redemption.requestId || "-"}
                        </td>

                        <td>
                          {formatDate(
                            redemption.date
                          )}
                        </td>

                        <td>
                          {redemption.type || "-"}
                        </td>

                        <td>
                          {formatAmount(
                            redemption.amount,
                            redemption.type
                          )}
                        </td>

                        <td>
                          <span
                            className={`painter-redemption-history-status painter-redemption-history-status-${getStatusClass(
                              redemption.status
                            )}`}
                          >
                            {redemption.status || "-"}
                          </span>
                        </td>

                        <td>
                          <button
                            type="button"
                            className="painter-redemption-history-view-btn"
                            onClick={() =>
                              navigate(
                                `/painter/redemption-status?requestId=${encodeURIComponent(redemption.requestId)}`,
                                { state: { requestId: redemption.requestId } }
                              )
                            }
                            disabled={!redemption.requestId}
                          >
                            View status
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan="6"
                        className="painter-redemption-history-empty"
                      >
                        No redemption history found.
                      </td>
                    </tr>
                  )}
                </tbody>

              </table>

            </div>
          )}

        </div>

      </div>
    </div>
  );
};

export default PainterRedemptionHistory;