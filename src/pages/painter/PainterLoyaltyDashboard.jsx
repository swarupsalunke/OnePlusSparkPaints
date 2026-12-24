import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, BadgeCheck, Gift, Sparkles, Trophy, Wallet } from "lucide-react";
import { toast } from "sonner";
import "../../css/painter/PainterLoyaltyDashboard.css";

const API_URL = import.meta.env.VITE_API_URL || "https://oneplussparkpaintsserver.onrender.com";

const PainterLoyaltyDashboard = () => {
  const navigate = useNavigate();

  const [loyalty, setLoyalty] = useState(null);
  const [tiers, setTiers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLoyaltyDashboard = async () => {
      try {
        setLoading(true);

        const token = localStorage.getItem("token");

        const response = await fetch(
          `${API_URL}/api/painter/loyalty-dashboard`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Failed to fetch loyalty dashboard"
          );
        }

        setLoyalty(data.loyalty || null);
        setTiers(data.tiers || []);
      } catch (err) {
        console.error("Loyalty Dashboard Error:", err);

        toast.error(
          err.message || "Failed to load loyalty dashboard"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchLoyaltyDashboard();
  }, []);

  const currentTierName = loyalty?.currentTier || "-";

  const achievementPercentage = Math.min(
    100,
    Math.max(0, loyalty?.achievementPercentage || 0)
  );
  const nextTierName =
    loyalty?.nextTier && loyalty.nextTier !== "-" ? loyalty.nextTier : null;

  if (loading) {
    return (
      <div className="painter-loyalty-dashboard">
        <div className="painter-loyalty-state" role="status">
          <span className="painter-loyalty-spinner" aria-hidden="true" />
          <span>Loading your rewards...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="painter-loyalty-dashboard">

      {/* Page Header */}
      <div className="painter-loyalty-header">
        <div className="painter-loyalty-eyebrow">
          <Sparkles size={15} aria-hidden="true" />
          <span>PAINTER REWARDS</span>
        </div>
        <h1>Your Loyalty Dashboard</h1>
        <p>Track your progress, unlock new tiers, and explore your rewards.</p>
      </div>

      {/* Main Dashboard */}
      <div className="painter-loyalty-content">

        {!loyalty?.payoutEligible && (
          <div className="painter-loyalty-kyc-notice" role="status">
            <BadgeCheck size={20} aria-hidden="true" />
            <span>
              Complete and get approval for your Aadhaar, PAN, and bank details
              to receive tier cash rewards.
            </span>
          </div>
        )}

        {/* Current Tier Card */}
        <div className="painter-current-tier-card">
          <div className="painter-current-tier-top">
            <div className="painter-current-tier-label">
              <Sparkles size={16} aria-hidden="true" />
              <span>YOUR CURRENT TIER</span>
            </div>
            <div className="painter-current-tier-emblem" aria-hidden="true">
              <Trophy size={27} />
            </div>
          </div>

          <h2>{currentTierName}</h2>

          <p className="painter-tier-progress-text">
            {nextTierName ? (
              <>Keep going to unlock <strong>{nextTierName}</strong></>
            ) : tiers.length > 0 ? (
              "You have reached the highest active tier."
            ) : (
              "No active painter tiers are configured yet."
            )}
          </p>

          <div className="painter-tier-progress-block">
            <div className="painter-tier-progress-heading">
              <span>{nextTierName ? "Progress to next tier" : "Tier progress"}</span>
              <strong>{achievementPercentage}%</strong>
            </div>

            <div
              className="painter-tier-progress-bar"
              role="progressbar"
              aria-label="Progress toward next tier"
              aria-valuenow={achievementPercentage}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="painter-tier-progress-fill"
                style={{ width: `${achievementPercentage}%` }}
              />
            </div>

            <div className="painter-tier-points-text">
              <div>
                <strong>{Number(loyalty?.currentPoints || 0).toLocaleString("en-IN")}</strong>
                <span>Current points</span>
              </div>
              <div className="painter-tier-points-target">
                <strong>
                  {nextTierName
                      ? Number(loyalty?.nextTierTarget || 0).toLocaleString("en-IN")
                      : "—"}
                </strong>
                <span>{nextTierName ? "Next tier target" : "Top tier reached"}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="painter-view-benefits-btn"
            onClick={() => navigate("/painter/tier-benefits")}
          >
            <span>Explore tier benefits</span>
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>

        {/* Tier Overview */}
        <div className="painter-tier-overview-card">
          <div className="painter-tier-overview-header">
            <div>
              <span className="painter-tier-overview-kicker">YOUR JOURNEY</span>
              <h2>Explore the tiers</h2>
              <p>See what you can earn as you collect points.</p>
            </div>
            <span className="painter-tier-count">
              {tiers.length} {tiers.length === 1 ? "tier" : "tiers"}
            </span>
          </div>

          <div className="painter-tier-list">

            {tiers.length > 0 ? tiers.map((tier, index) => {
              const isCurrent = tier.id === loyalty?.currentTierId;
              const maxPoints = tier.maxPoints;

              return (
                <article
                  className={`painter-tier-item ${isCurrent
                      ? "painter-tier-item-active"
                      : ""
                    }`}
                  key={tier.id || tier.tierName}
                >
                  <div className="painter-tier-number" aria-hidden="true">
                      {isCurrent ? <Trophy size={19} /> : index + 1}
                  </div>

                  <div className="painter-tier-info">
                      <div className="painter-tier-title-row">
                        <h3>{tier.tierName}</h3>
                        {isCurrent && (
                          <span className="painter-tier-current-badge">Your tier</span>
                        )}
                      </div>

                    <span className="painter-tier-range">
                        {Number(tier.minPoints || 0).toLocaleString("en-IN")}
                        {maxPoints == null
                          ? "+ points"
                          : `–${Number(maxPoints).toLocaleString("en-IN")} points`}
                    </span>

                    <p>
                      {tier.description || tier.tierType || "Loyalty tier"}
                    </p>

                    <div className="painter-tier-rewards">
                      <span className="painter-tier-cash-reward">
                        <Wallet size={15} aria-hidden="true" />
                        <strong>₹{Number(tier.cashReward || 0).toLocaleString("en-IN")}</strong>
                        <span>cash reward</span>
                      </span>
                      {tier.giftReward && tier.giftReward !== "-" && (
                        <span className="painter-tier-gift-reward">
                          <Gift size={14} aria-hidden="true" />
                          {tier.giftReward}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="painter-tier-gift-image-wrap">
                    <Gift className="painter-tier-gift-placeholder" size={27} aria-hidden="true" />
                    {tier.giftImageUrl && tier.giftReward !== "-" && (
                      <img
                        className="painter-tier-gift-image"
                        src={tier.giftImageUrl}
                        alt={tier.giftReward || `${tier.tierName} gift`}
                        loading="lazy"
                        onError={(event) => {
                          event.currentTarget.hidden = true;
                        }}
                      />
                    )}
                  </div>
                </article>
              );
            }) : (
              <div className="painter-tier-empty">
                <span className="painter-tier-empty-icon">
                  <Trophy size={22} aria-hidden="true" />
                </span>
                <strong>More rewards are on the way</strong>
                <span>No active painter tiers are configured right now.</span>
              </div>
            )}

          </div>
        </div>

      </div>
    </div>
  );
};

export default PainterLoyaltyDashboard;