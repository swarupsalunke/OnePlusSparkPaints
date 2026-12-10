import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import "../../css/painter/PainterSchemeListing.css";

const API_URL = import.meta.env.VITE_API_URL || "https://oneplussparkpaintsserver.onrender.com";

const PainterSchemeListing = () => {
  const navigate = useNavigate();

  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    fetchSchemes();
  }, []);

  const fetchSchemes = async () => {
    try {
      setLoading(true);

      const token = localStorage.getItem("token");

      const response = await fetch(`${API_URL}/api/painter/schemes`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to fetch schemes");
      }

      setSchemes(data.schemes || []);
      setLoadError("");
    } catch (error) {
      console.error("Fetch painter schemes error:", error);
      setLoadError(error.message || "Failed to load schemes");

      toast.error(
        error.message || "Failed to load schemes"
      );
    } finally {
      setLoading(false);
    }
  };

  const getImageUrl = (banner) => {
    if (!banner) return "";

    if (banner.startsWith("http")) {
      return banner;
    }

    return `${API_URL}${banner}`;
  };

  const handleViewDetails = (schemeId) => {
    navigate(`/painter/scheme-details/${schemeId}`);
  };

  return (
    <div className="painter-scheme-listing">

      <div className="painter-scheme-page-header">
        <h1>Scheme Listing</h1>
        <p>Oneplus Spark PAINTS • Painter experience</p>
        <button
          type="button"
          onClick={() => navigate("/painter/scheme-claims")}
        >
          My Scheme Claims
        </button>
      </div>

      {loading && (
        <div className="painter-scheme-message">
          Loading schemes...
        </div>
      )}

      {!loading && loadError && (
        <div className="painter-scheme-message">{loadError}</div>
      )}

      {!loading && !loadError && schemes.length === 0 && (
        <div className="painter-scheme-message">
          No active schemes available.
        </div>
      )}

      {!loading && schemes.length > 0 && (
        <div className="painter-scheme-grid">

          {schemes.map((scheme) => (
            <div
              className="painter-scheme-card"
              key={scheme._id}
            >

              <div className="painter-scheme-banner">
                {scheme.banner ? (
                  <img
                    src={getImageUrl(scheme.banner)}
                    alt={scheme.schemeName || "Scheme"}
                  />
                ) : (
                  <div className="painter-scheme-banner-placeholder">
                    <span>SCHEME</span>
                  </div>
                )}
              </div>

              <div className="painter-scheme-content">

                <h3>{scheme.schemeName}</h3>

                <p className="painter-scheme-description">
                  {scheme.description || "No description available"}
                </p>

                <div className="painter-scheme-achievement">
                  {(() => {
                    const progress = scheme.claimProgress || {};
                    const target = Number(progress.scanTarget || 0);
                    const achieved = Number(progress.progress || 0);
                    const percentage = target
                      ? Math.min((achieved / target) * 100, 100)
                      : 0;

                    return (
                      <>
                        <div className="painter-scheme-achievement-header">
                          <span>Valid scans</span>
                          <span>{target ? `${achieved}/${target}` : "Not configured"}</span>
                        </div>

                        <div className="painter-scheme-progress">
                          <div
                            className="painter-scheme-progress-fill"
                            style={{ width: `${percentage}%` }}
                          ></div>
                        </div>
                        {progress.claimStatus && (
                          <small>
                            Latest claim: {progress.claimStatus.toLowerCase()}
                          </small>
                        )}
                      </>
                    );
                  })()}

                </div>

                <button
                  type="button"
                  className="painter-scheme-view-btn"
                  onClick={() => handleViewDetails(scheme._id)}
                >
                  View Details
                </button>

              </div>

            </div>
          ))}

        </div>
      )}

    </div>
  );
};

export default PainterSchemeListing;