import React, { useEffect, useState } from "react";
import { CalendarDays, Download, Eye, FileText, RefreshCw, Tag, ArrowLeft, } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { downloadSchemePdf, getSchemeFileUrl, SCHEME_API_BASE_URL } from "../../utils/dealerSchemeMedia";
import "../../css/dealer/DealerOffers.css";

const DealerOffers = () => {
    const navigate = useNavigate();
    const [offers, setOffers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selectedOffer, setSelectedOffer] = useState(null);

    const fetchOffers = async () => {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("token");
            const response = await fetch(`${SCHEME_API_BASE_URL}/api/schemes/dealer/active`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Failed to fetch offers");
            }

            if (!Array.isArray(result.schemes)) {
                throw new Error("Invalid offers response");
            }

            const dealerOffers = result.schemes.filter(
                (scheme) =>
                    (scheme.applicableTo === "DEALERS" ||
                        scheme.applicableTo === "BOTH") &&
                    ["CASHBACK", "REWARD", "DISCOUNT"].includes(scheme.schemeType)
            );

            setOffers(dealerOffers);
            setSelectedOffer(null);
        } catch (err) {
            setError(err.message || "Failed to load offers");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOffers();
    }, []);

    const formatDate = (date) => {
        if (!date) return "-";

        return new Date(date).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            timeZone: "UTC",
        });
    };

    const getOfferTypeLabel = (type) => {
        const labels = {
            CASHBACK: "Cashback Offer",
            REWARD: "Reward Offer",
            DISCOUNT: "Discount Offer",
        };

        return labels[type] || type;
    };

    if (loading) {
        return (
            <div className="dealer-offers-page">
                <div className="dealer-offers-loading">
                    <RefreshCw size={28} className="dealer-offers-spinner" />
                    <p>Loading offers...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="dealer-offers-page">
            <div className="dealer-offers-header">
                <div>
                    <h1>Offers</h1>
                    <p>Explore active offers available for you.</p>
                </div>

                <div className="dealer-offers-header-actions">
                    <button
                        className="dealer-offers-back-btn"
                        onClick={() => navigate("/dealer/schemes")}
                    >
                        <ArrowLeft size={17} />
                        Back
                    </button>

                    <button
                        className="dealer-offers-refresh-btn"
                        onClick={fetchOffers}
                    >
                        <RefreshCw size={17} />
                        Refresh
                    </button>
                </div>
            </div>

            {error && (
                <div className="dealer-offers-error">
                    <p>{error}</p>
                    <button onClick={fetchOffers}>Try Again</button>
                </div>
            )}

            {!error && offers.length === 0 && (
                <div className="dealer-offers-empty">
                    <Tag size={40} />
                    <h3>No Active Offers</h3>
                    <p>There are currently no active offers available.</p>
                </div>
            )}

            {!error && offers.length > 0 && (
                <div className="dealer-offers-grid">
                    {offers.map((offer) => (
                        <div className="dealer-offer-card" key={offer._id}>
                            <div className="dealer-offer-banner">
                                {offer.banner ? (
                                    <img
                                        src={getSchemeFileUrl(offer.banner)}
                                        alt={offer.schemeName}
                                    />
                                ) : (
                                    <div className="dealer-offer-banner-placeholder">
                                        <Tag size={38} />
                                    </div>
                                )}

                                <span className="dealer-offer-status">
                                    {offer.status}
                                </span>
                            </div>

                            <div className="dealer-offer-content">
                                <div className="dealer-offer-top">
                                    <span className="dealer-offer-type">
                                        {getOfferTypeLabel(offer.schemeType)}
                                    </span>

                                    <span className="dealer-offer-id">
                                        {offer.schemeId}
                                    </span>
                                </div>

                                <h2>{offer.schemeName}</h2>

                                <p className="dealer-offer-description">
                                    {offer.description || "No description available."}
                                </p>

                                <div className="dealer-offer-dates">
                                    <div>
                                        <CalendarDays size={16} />
                                        <span>
                                            <small>Valid From</small>
                                            {formatDate(offer.startDate)}
                                        </span>
                                    </div>

                                    <div>
                                        <CalendarDays size={16} />
                                        <span>
                                            <small>Valid Till</small>
                                            {formatDate(offer.endDate)}
                                        </span>
                                    </div>
                                </div>

                                <div className="dealer-offer-actions">
                                    <button
                                        className="dealer-offer-view-btn"
                                        onClick={() => setSelectedOffer(offer)}
                                    >
                                        <Eye size={16} />
                                        View Details
                                    </button>

                                    {offer.pdf && (
                                        <button
                                            className="dealer-offer-download-btn"
                                            onClick={() =>
                                                downloadSchemePdf(offer.pdf, offer.schemeName)
                                            }
                                        >
                                            <Download size={16} />
                                            Download PDF
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {selectedOffer && (
                <div
                    className="dealer-offer-modal-overlay"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) {
                            setSelectedOffer(null);
                        }
                    }}
                    onKeyDown={(e) => {
                        if (e.key === "Escape") setSelectedOffer(null);
                    }}
                >
                    <div className="dealer-offer-modal" role="dialog" aria-labelledby="dealer-offer-title">
                        <div className="dealer-offer-modal-header">
                            <div>
                                <h2 id="dealer-offer-title">{selectedOffer.schemeName}</h2>
                                <span>{selectedOffer.schemeId}</span>
                            </div>

                            <button autoFocus aria-label="Close offer details" onClick={() => setSelectedOffer(null)}>×</button>
                        </div>

                        {selectedOffer.banner && (
                            <img
                                className="dealer-offer-modal-banner"
                                src={getSchemeFileUrl(selectedOffer.banner)}
                                alt={selectedOffer.schemeName}
                            />
                        )}

                        <div className="dealer-offer-details">
                            <div>
                                <span>Offer Type</span>
                                <strong>
                                    {getOfferTypeLabel(selectedOffer.schemeType)}
                                </strong>
                            </div>

                            <div>
                                <span>Applicable To</span>
                                <strong>
                                    {selectedOffer.applicableTo === "BOTH"
                                        ? "Dealers & Painters"
                                        : selectedOffer.applicableTo}
                                </strong>
                            </div>

                            <div>
                                <span>Valid From</span>
                                <strong>{formatDate(selectedOffer.startDate)}</strong>
                            </div>

                            <div>
                                <span>Valid Till</span>
                                <strong>{formatDate(selectedOffer.endDate)}</strong>
                            </div>

                            <div className="dealer-offer-full-detail">
                                <span>Description</span>
                                <p>{selectedOffer.description || "-"}</p>
                            </div>

                            <div className="dealer-offer-full-detail">
                                <span>Terms & Conditions</span>
                                <p>
                                    {selectedOffer.termsAndConditions || "-"}
                                </p>
                            </div>
                        </div>

                        <div className="dealer-offer-modal-footer">
                            {selectedOffer.pdf && (
                                <button
                                    className="dealer-offer-download-btn"
                                    onClick={() =>
                                        downloadSchemePdf(
                                            selectedOffer.pdf,
                                            selectedOffer.schemeName
                                        )
                                    }
                                >
                                    <Download size={16} />
                                    Download PDF
                                </button>
                            )}

                            <button
                                className="dealer-offer-close-btn"
                                onClick={() => setSelectedOffer(null)}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DealerOffers;