import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock3,
  History,
  Keyboard,
  RefreshCw,
  ScanLine,
  XCircle,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../../config/api";
import "../../css/painter/PainterBarcodeScanner.css";

const PainterBarcodeScanner = () => {
  const navigate = useNavigate();
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");

  const fetchScanHistory = useCallback(async () => {
    try {
      setHistoryLoading(true);
      setHistoryError("");
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_BASE_URL}/api/painter/scan-history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to fetch scan history");
      }
      setHistory(data.history || []);
    } catch (error) {
      console.error("Scan history error:", error);
      const message = error.message || "Failed to fetch scan history";
      setHistoryError(message);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchScanHistory();
  }, [fetchScanHistory]);

  const formatDateTime = (value) => {
    const date = new Date(value);
    if (!value || Number.isNaN(date.getTime())) return "-";
    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <main className="painter-barcode-scanner-page">
      <header className="painter-barcode-scanner-header">
        <div className="painter-scan-hub-heading-icon"><ScanLine size={22} /></div>
        <div>
          <h1>QR / Barcode Scanner</h1>
          <p>Choose how you want to verify a product or token.</p>
        </div>
      </header>

      <section className="painter-scan-actions" aria-label="Scan options">
        <button
          type="button"
          className="painter-scan-action-card"
          onClick={() => navigate("/painter/quick-scan")}
        >
          <span className="painter-scan-action-icon camera"><Camera size={21} /></span>
          <span className="painter-scan-action-copy">
            <strong>Camera scan</strong>
            <small>Scan the token QR or product barcode with your camera</small>
          </span>
          <ArrowRight size={18} className="painter-scan-action-arrow" />
        </button>

        <button
          type="button"
          className="painter-scan-action-card"
          onClick={() => navigate("/painter/manual-code-entry")}
        >
          <span className="painter-scan-action-icon manual"><Keyboard size={21} /></span>
          <span className="painter-scan-action-copy">
            <strong>Enter Token ID</strong>
            <small>Type the 12-character SPK ID if you cannot scan its QR</small>
          </span>
          <ArrowRight size={18} className="painter-scan-action-arrow" />
        </button>
      </section>

      <section className="painter-recent-scans-card">
        <div className="painter-recent-scans-header">
          <div>
            <span className="painter-recent-scans-icon"><History size={18} /></span>
            <div>
              <h2>Recent scans</h2>
              <p>Your latest verification activity</p>
            </div>
          </div>
          <div className="painter-recent-scans-actions">
            <button
              type="button"
              className="painter-scan-refresh"
              onClick={fetchScanHistory}
              disabled={historyLoading}
              aria-label="Refresh scan history"
            >
              <RefreshCw size={16} className={historyLoading ? "painter-scan-spin" : ""} />
            </button>
            <button
              type="button"
              className="painter-scan-history-link"
              onClick={() => navigate("/painter/scan-history")}
            >
              View all <ArrowRight size={15} />
            </button>
          </div>
        </div>

        {historyLoading ? (
          <div className="painter-recent-scans-state">
            <RefreshCw size={17} className="painter-scan-spin" /> Loading scan history…
          </div>
        ) : historyError ? (
          <div className="painter-recent-scans-state">
            {historyError}. Use refresh to try again.
          </div>
        ) : history.length === 0 ? (
          <div className="painter-recent-scans-state">
            <History size={18} /> No scans yet. Your recent activity will appear here.
          </div>
        ) : (
          <div className="painter-recent-scan-list">
            {history.slice(0, 5).map((item) => {
              const isDuplicate = item.status === "Duplicate";
              const isSuccess = item.status === "Success";
              return (
                <article className="painter-recent-scan-row" key={item.id}>
                  <span className={`painter-recent-scan-status ${isSuccess ? "success" : isDuplicate ? "duplicate" : "invalid"}`}>
                    {isSuccess ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
                  </span>
                  <div className="painter-recent-scan-details">
                    <strong>{item.product || "Product scan"}</strong>
                    <span>{item.code || "-"}</span>
                  </div>
                  <div className="painter-recent-scan-meta">
                    <span className={`painter-recent-scan-badge ${isSuccess ? "success" : isDuplicate ? "duplicate" : "invalid"}`}>
                      {item.status || "Invalid"}
                    </span>
                    <small><Clock3 size={13} /> {formatDateTime(item.dateTime)}</small>
                  </div>
                  <span className="painter-recent-scan-reward">
                    {Number(item.rewardPoints || 0).toLocaleString("en-IN")} pts
                  </span>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};

export default PainterBarcodeScanner;
