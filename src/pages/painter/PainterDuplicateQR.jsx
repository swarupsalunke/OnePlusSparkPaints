import React from "react";
import { AlertCircle, ScanLine } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import "../../css/painter/PainterDuplicateQR.css";

const PainterDuplicateQR = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const data = location.state || {};

  const handleScanAnother = () => {
    navigate("/painter/quick-scan");
  };

  return (
    <main className="painter-duplicate-qr-page">
      <section
        className="painter-duplicate-qr-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="painter-duplicate-title"
        aria-describedby="painter-duplicate-message"
      >
        <div className="painter-duplicate-qr-icon"><AlertCircle size={24} /></div>
        <h1 id="painter-duplicate-title">Duplicate QR Code</h1>
        <p id="painter-duplicate-message" className="painter-duplicate-qr-message">
          {data.message || "This code has already been scanned."}
        </p>
        <button
          type="button"
          className="painter-duplicate-qr-scan-btn"
          onClick={handleScanAnother}
        >
          <ScanLine size={17} />
          <span>Scan another</span>
        </button>
      </section>
    </main>
  );
};

export default PainterDuplicateQR;