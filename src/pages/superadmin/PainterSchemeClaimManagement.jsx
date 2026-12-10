import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import "../../css/superadmin/painterSchemeClaims.css";

const API_URL = `${
  import.meta.env.VITE_API_URL ||
  "https://oneplussparkpaintsserver.onrender.com"
}/api/schemes`;

const getAuthConfig = () => {
  const token = localStorage.getItem("token");
  return {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  };
};

const PainterSchemeClaimManagement = () => {
  const [claims, setClaims] = useState([]);
  const [status, setStatus] = useState("PENDING");
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reviewingId, setReviewingId] = useState(null);

  const fetchClaims = useCallback(async () => {
    try {
      setLoading(true);
      const response = await axios.get(
        `${API_URL}/claims`,
        {
          ...getAuthConfig(),
          params: status ? { status } : {},
        }
      );
      if (!response.data?.success) {
        throw new Error(response.data?.message || "Failed to fetch claims");
      }
      setClaims(response.data.claims || []);
      setLoadError("");
    } catch (error) {
      console.error("Fetch painter scheme claims error:", error);
      const message = error.response?.data?.message || error.message;
      setLoadError(message || "Failed to fetch claims");
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    fetchClaims();
  }, [fetchClaims]);

  const handleReview = async (claim, action) => {
    try {
      setReviewingId(claim._id);
      const response = await axios.patch(
        `${API_URL}/claims/${claim._id}/review`,
        { action, note: notes[claim._id] || "" },
        getAuthConfig()
      );
      if (!response.data?.success) {
        throw new Error(response.data?.message || "Claim review failed");
      }
      toast.success(response.data.message);
      await fetchClaims();
    } catch (error) {
      console.error("Review painter scheme claim error:", error);
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <div className="painter-scheme-claims-page">
      <header className="painter-scheme-claims-header">
        <div>
          <h1>Painter Scheme Claims</h1>
          <p>Review scan-verified claims before issuing rewards.</p>
        </div>
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          aria-label="Filter claims by status"
        >
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="">All claims</option>
        </select>
      </header>

      {loading ? (
        <p>Loading claims...</p>
      ) : loadError ? (
        <p className="painter-scheme-claims-empty">{loadError}</p>
      ) : claims.length === 0 ? (
        <p className="painter-scheme-claims-empty">No claims found.</p>
      ) : (
        <div className="painter-scheme-claims-list">
          {claims.map((claim) => (
            <article className="painter-scheme-claim-card" key={claim._id}>
              <div className="painter-scheme-claim-top">
                <div>
                  <h2>{claim.scheme?.schemeName || "Scheme unavailable"}</h2>
                  <p>
                    {claim.painter?.name || "Painter"} ·{" "}
                    {claim.painter?.userId || claim.painter?._id}
                  </p>
                </div>
                <strong className={`claim-status ${claim.status.toLowerCase()}`}>
                  {claim.status}
                </strong>
              </div>

              <dl>
                <div>
                  <dt>Submitted</dt>
                  <dd>{new Date(claim.createdAt).toLocaleString()}</dd>
                </div>
                <div>
                  <dt>Scans verified</dt>
                  <dd>
                    {claim.validScanCodes?.length || 0}/{claim.scanTarget}
                  </dd>
                </div>
                <div>
                  <dt>Reward</dt>
                  <dd>
                    {claim.rewardType === "POINTS"
                      ? `${claim.rewardAmount} points`
                      : claim.rewardType === "CASH"
                        ? `₹${claim.rewardAmount}`
                        : "Manual discount entitlement"}
                  </dd>
                </div>
              </dl>

              <details>
                <summary>Review history and scan codes</summary>
                <p>{claim.validScanCodes?.join(", ")}</p>
                {claim.history?.map((entry, index) => (
                  <p key={`${claim._id}-${index}`}>
                    {entry.status} — {entry.note || "No note"} (
                    {new Date(entry.createdAt).toLocaleString()})
                  </p>
                ))}
              </details>

              {claim.status === "PENDING" && (
                <div className="painter-scheme-claim-review">
                  <textarea
                    value={notes[claim._id] || ""}
                    onChange={(event) =>
                      setNotes((current) => ({
                        ...current,
                        [claim._id]: event.target.value,
                      }))
                    }
                    maxLength={1000}
                    placeholder="Optional review note"
                    aria-label="Review note"
                  />
                  <div>
                    <button
                      type="button"
                      onClick={() => handleReview(claim, "APPROVE")}
                      disabled={reviewingId === claim._id}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReview(claim, "REJECT")}
                      disabled={reviewingId === claim._id}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default PainterSchemeClaimManagement;
