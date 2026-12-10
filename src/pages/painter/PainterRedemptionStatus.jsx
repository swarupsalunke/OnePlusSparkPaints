import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RefreshCw } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { API_BASE_URL } from "../../config/api";
import "../../css/painter/PainterRedemptionStatus.css";

const PainterRedemptionStatus = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [redemption, setRedemption] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestSequence = useRef(0);

  const requestId =
    new URLSearchParams(location.search).get("requestId") ||
    location.state?.requestId;

  const fetchRedemptionStatus = useCallback(async () => {
    const sequence = ++requestSequence.current;

    try {
      setLoading(true);
      setError("");
      setRedemption(null);

      if (!requestId) {
        setError("No redemption request selected. Submit a request or choose one from your history.");
        setLoading(false);
        return;
      }

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_BASE_URL}/api/painter/redemption-status/${encodeURIComponent(requestId)}`,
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
            "Failed to fetch redemption status"
        );
      }

      if (!data.redemption || typeof data.redemption !== "object") {
        throw new Error("Redemption status response is invalid");
      }

      if (sequence !== requestSequence.current) {
        return;
      }

      setRedemption(data.redemption);
    } catch (err) {
      console.error(
        "Redemption Status Error:",
        err
      );

      if (sequence === requestSequence.current) {
        setError(err.message || "Failed to load redemption status");
        toast.error(err.message || "Failed to load redemption status");
      }
    } finally {
      if (sequence === requestSequence.current) {
        setLoading(false);
      }
    }
  }, [requestId]);

  useEffect(() => {
    fetchRedemptionStatus();
    return () => {
      requestSequence.current += 1;
    };
  }, [fetchRedemptionStatus]);

  const statusSteps = [
    {
      key: "PENDING",
      label: "Request submitted",
    },
    {
      key: "UNDER_VERIFICATION",
      label: "Under verification",
    },
    {
      key: "APPROVED",
      label: "Approved",
    },
    {
      key: "PROCESSED",
      label: "Processed",
    },
    {
      key: "COMPLETED",
      label: "Completed",
    },
  ];

  const getCurrentStepIndex = () => {
    if (!redemption) {
      return -1;
    }

    if (redemption.status === "REJECTED") {
      return -1;
    }

    return statusSteps.findIndex(
      (step) => step.key === redemption.status
    );
  };

  const currentStepIndex = getCurrentStepIndex();

  const formatAmount = () => {
    if (!redemption) {
      return "-";
    }

    const amount = Number(
      redemption.requestedAmount || 0
    ).toLocaleString("en-IN");

    return redemption.rewardType === "CASH"
      ? `₹${amount}`
      : `${amount} Points`;
  };

  const getStatusTitle = () => {
    if (!redemption) {
      return "Redemption Status";
    }

    switch (redemption.status) {
      case "PENDING":
        return "Redemption Pending";

      case "UNDER_VERIFICATION":
        return "Under Verification";

      case "APPROVED":
        return "Redemption Approved";

      case "PROCESSED":
        return "Redemption Processed";

      case "COMPLETED":
        return "Redemption Completed";

      case "REJECTED":
        return "Redemption Rejected";

      default:
        return "Redemption Status";
    }
  };

  return (
    <div className="painter-redemption-status-page">
      <div className="painter-redemption-status-container">

        <div className="painter-redemption-status-header">
          <div>
            <h1>Redemption Status</h1>
            <p>Oneplus Spark PAINTS • Painter experience</p>
          </div>
          <button
            type="button"
            className="painter-redemption-status-refresh"
            onClick={fetchRedemptionStatus}
            disabled={!requestId || loading}
            aria-label="Refresh redemption status"
            title="Refresh status"
          >
            <RefreshCw size={17} />
          </button>
        </div>

        {loading ? (
          <div className="painter-redemption-status-card">
            <div className="painter-redemption-status-loading">
              Loading redemption status...
            </div>
          </div>
        ) : redemption ? (
          <div className="painter-redemption-status-card">

            <div className="painter-redemption-status-icon">
              {redemption.status === "REJECTED" ? (
                "!"
              ) : (
                <Check size={20} strokeWidth={3} />
              )}
            </div>

            <h2>
              {getStatusTitle()}
            </h2>

            <p className="painter-redemption-status-request">
              Request {redemption.requestId}
            </p>

            <div className="painter-redemption-status-amount">
              {formatAmount()}
            </div>

            {redemption.status === "REJECTED" ? (
              <p className="painter-redemption-status-rejected">
                This redemption request was rejected. Contact support if you need more information.
              </p>
            ) : (
              <div className="painter-redemption-status-timeline">
                {statusSteps.map((step, index) => {
                  const isCompleted = currentStepIndex >= index;
                  const isCurrent = currentStepIndex === index;

                  return (
                    <div
                      className={`painter-redemption-status-step ${
                        isCompleted ? "completed" : ""
                      } ${isCurrent ? "current" : ""}`}
                      key={step.key}
                    >
                      <div className="painter-redemption-status-step-marker">
                        {isCompleted ? <Check size={12} strokeWidth={3} /> : null}
                      </div>

                      {index < statusSteps.length - 1 && (
                        <div className="painter-redemption-status-step-line" />
                      )}

                      <span>{step.label}</span>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              className="painter-redemption-status-history-btn"
              onClick={() =>
                navigate(
                  "/painter/redemption-history"
                )
              }
            >
              View Redemption History
            </button>

          </div>
        ) : (
          <div className="painter-redemption-status-card">
            <div className="painter-redemption-status-error" role="alert">
              <h2>Request status unavailable</h2>
              <p>{error || "The redemption request could not be found."}</p>
              {requestId && (
                <button
                  type="button"
                  onClick={fetchRedemptionStatus}
                  disabled={loading}
                >
                  Retry
                </button>
              )}
              <button
                type="button"
                className="painter-redemption-status-history-btn"
                onClick={() => navigate("/painter/redemption-history")}
              >
                View Redemption History
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default PainterRedemptionStatus;