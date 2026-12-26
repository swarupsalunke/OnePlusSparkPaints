import React, { useState } from "react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { API_BASE_URL } from "../../config/api";
import "../../css/painter/PainterManualCodeEntry.css";

const hasInvalidTokenIdCharacter = (code) => [...code].some(
  (character) => character.trim() === "" || character.charCodeAt(0) < 32
);

const isValidTokenId = (value) => {
  const code = value.trim();
  return code.length > 0 &&
    code.length <= 100 &&
    !/^\d{6}$/.test(code) &&
    !hasInvalidTokenIdCharacter(code);
};

const PainterManualCodeEntry = () => {
  const navigate = useNavigate();

  const [verificationCode, setVerificationCode] = useState("");
  const [loading, setLoading] = useState(false);

  const handleVerifyCode = async (event) => {
    event.preventDefault();

    const code = verificationCode.trim();
    if (!isValidTokenId(code)) {
      toast.error("Enter a Token ID. New IDs are 12 characters and start with SPK.");
      return;
    }

    try {
      setLoading(true);

      const token = localStorage.getItem("token");
      const tokenId = /^SPK/i.test(code) ? code.toUpperCase() : code;

      const response = await fetch(
        `${API_BASE_URL}/api/painter/tokens/redeem`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            tokenId,
          }),
        }
      );

      const data = await response.json();

      const status = data.scanStatus || data.verificationStatus;
      if (status === "DUPLICATE") {
        navigate("/painter/duplicate-qr", { state: data });
        return;
      }
      if (status === "INVALID") {
        navigate("/painter/invalid-qr", { state: data });
        return;
      }
      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Failed to verify code"
        );
      }

      if (status === "VALID") {
        navigate("/painter/scan-result", {
          state: data,
        });
      } else {
        throw new Error(data.message || "Failed to verify code");
      }
    } catch (err) {
      console.error("Manual code verification error:", err);
      toast.error(
        err.message || "Failed to verify code"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="painter-manual-code-page">
      {/* Header */}
      <div className="painter-manual-code-header">
        <div>
          <h1>Enter Token ID</h1>
          <p>
            Oneplus Spark PAINTS • Painter experience
          </p>
        </div>
      </div>

      {/* Main Card */}
      <form
        className="painter-manual-code-card"
        onSubmit={handleVerifyCode}
      >
        <div className="painter-manual-code-icon">
          <CheckCircle2 size={20} />
        </div>

        <h2>Redeem a token</h2>

        <p className="painter-manual-code-description">
          Enter the 12-character Token ID shown with the generated token QR.
        </p>

        <div className="painter-manual-code-input-group">
          <label htmlFor="verificationCode">
            Token ID
          </label>

          <input
            id="verificationCode"
            type="text"
            maxLength={100}
            value={verificationCode}
            disabled={loading}
            onChange={(e) => setVerificationCode(e.target.value)}
            placeholder="SPK + 9 letters or numbers"
          />
        </div>

        <button
          type="submit"
          className="painter-manual-code-verify-btn"
          disabled={loading || !isValidTokenId(verificationCode)}
        >
          {loading ? "Redeeming..." : "Redeem Token"}
        </button>

        <button
          type="button"
          className="painter-manual-code-back-btn"
          onClick={() => navigate("/painter/quick-scan")}
        >
          <ArrowLeft size={15} />
          <span>Back to Scanner</span>
        </button>
      </form>

      {/* Security Info */}
      <div className="painter-manual-code-security">
        <div className="painter-manual-code-security-icon">
          <CheckCircle2 size={16} />
        </div>

        <div>
          <h3>Fraud Protection Active</h3>
          <p>
            Token IDs are verified against Oneplus Spark PAINTS records.
          </p>
        </div>
      </div>
    </div>
  );
};

export default PainterManualCodeEntry;