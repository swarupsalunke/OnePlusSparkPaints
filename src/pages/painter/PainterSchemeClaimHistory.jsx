import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import "../../css/painter/PainterSchemeClaimHistory.css";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "https://oneplussparkpaintsserver.onrender.com";

const PainterSchemeClaimHistory = () => {
  const navigate = useNavigate();
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const fetchClaims = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await fetch(
          `${API_URL}/api/painter/schemes/claims`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.message || "Failed to fetch claim history");
        }
        setClaims(data.claims || []);
        setLoadError("");
      } catch (error) {
        console.error("Fetch painter scheme claim history error:", error);
        setLoadError(error.message || "Failed to load claim history");
        toast.error(error.message || "Failed to load claim history");
      } finally {
        setLoading(false);
      }
    };

    fetchClaims();
  }, []);

  return (
    <div className="painter-scheme-claim-history-page">
      <header>
        <div>
          <h1>My Scheme Claims</h1>
          <p>Track review outcomes and rewards for your scheme claims.</p>
        </div>
        <button type="button" onClick={() => navigate("/painter/scheme-listing")}>
          Browse Schemes
        </button>
      </header>

      {loading ? (
        <p>Loading claim history...</p>
      ) : loadError ? (
        <p>{loadError}</p>
      ) : claims.length === 0 ? (
        <p>No scheme claims have been submitted.</p>
      ) : (
        <div className="painter-scheme-claim-history-list">
          {claims.map((claim) => (
            <article key={claim._id}>
              <div>
                <h2>{claim.scheme?.schemeName || "Scheme unavailable"}</h2>
                <strong className={`claim-status ${claim.status.toLowerCase()}`}>
                  {claim.status}
                </strong>
              </div>
              <p>
                {claim.rewardType === "POINTS"
                  ? `${claim.rewardAmount} points`
                  : claim.rewardType === "CASH"
                    ? `₹${claim.rewardAmount}`
                    : "Manual discount entitlement"}
              </p>
              <p>
                Submitted {new Date(claim.createdAt).toLocaleDateString("en-IN")}
              </p>
              {claim.history?.map((entry, index) => (
                <p key={`${claim._id}-${index}`}>
                  {entry.status}: {entry.note || "No review note"} ·{" "}
                  {new Date(entry.createdAt).toLocaleDateString("en-IN")}
                </p>
              ))}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default PainterSchemeClaimHistory;
