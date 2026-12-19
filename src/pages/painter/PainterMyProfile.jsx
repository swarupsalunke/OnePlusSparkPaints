import React, { useCallback, useEffect, useState } from "react";
import {
  User,
  Mail,
  Phone,
  MapPin,
  ShieldCheck,
  CalendarDays,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import "../../css/painter/PainterMyProfile.css";

const PainterMyProfile = () => {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [kycDetails, setKycDetails] = useState({
    aadhaarNumber: "",
    bankAccountNumber: "",
    ifscCode: "",
    panNumber: "",
  });
  const [kycFiles, setKycFiles] = useState({});
  const [submittingKyc, setSubmittingKyc] = useState(false);

  const API_BASE_URL = import.meta.env.VITE_API_URL || "";

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_BASE_URL}/api/painter/profile`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to fetch profile"
        );
      }

      setProfile(result.data);
      setKycDetails((current) => ({
        ...current,
        ...result.data.kycDetails,
        panNumber: result.data.kycDetails?.panNumber || "",
      }));
    } catch (error) {
      console.error("Fetch Profile Error:", error);
      toast.error(
        error.message || "Failed to load profile"
      );
    } finally {
      setLoading(false);
    }
  }, [API_BASE_URL]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const submitKyc = async (event) => {
    event.preventDefault();
    const docs = profile.kycDocuments || {};
    if (!docs.aadhaar && !kycFiles.aadhaar) {
      toast.error("Upload your Aadhaar document");
      return;
    }
    if (!docs.profilePhoto && !kycFiles.profilePhoto) {
      toast.error("Upload a profile photo");
      return;
    }
    if (!docs.bankPassbook && !docs.cancelledCheque && !kycFiles.bankPassbook && !kycFiles.cancelledCheque) {
      toast.error("Upload a bank passbook or cancelled cheque");
      return;
    }

    try {
      setSubmittingKyc(true);
      const body = new FormData();
      Object.entries(kycDetails).forEach(([key, value]) => body.append(key, value));
      Object.entries(kycFiles).forEach(([key, file]) => body.append(key, file));
      const response = await fetch(`${API_BASE_URL}/api/painter/profile/kyc`, {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        body,
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to submit KYC");
      }
      toast.success(result.message || "KYC submitted successfully");
      setKycFiles({});
      await fetchProfile();
    } catch (error) {
      console.error("Submit Painter KYC Error:", error);
      toast.error(error.message || "Failed to submit KYC");
    } finally {
      setSubmittingKyc(false);
    }
  };

  const updateKycDetail = (event) => {
    setKycDetails((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const updateKycFile = (event) => {
    const { name, files } = event.target;
    setKycFiles((current) => ({ ...current, [name]: files?.[0] || null }));
  };

  const formatDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const getProfileImageUrl = (image) => {
    if (!image) return "";

    if (image.startsWith("http")) {
      return image;
    }

    return `${API_BASE_URL}${image}`;
  };

  if (loading) {
    return (
      <div className="painter-profile-page">
        <div className="painter-profile-loading">
          Loading profile...
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="painter-profile-page">
        <div className="painter-profile-error">
          <p>Profile not found.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="painter-profile-page">
      <div className="painter-profile-header">
        <div>
          <h1>My Profile</h1>
          <p>View your profile information</p>
        </div>
      </div>

      <div className="painter-profile-card">
        <div className="painter-profile-top">
          <div className="painter-profile-image">
            {profile.profileImage ? (
              <img
                src={getProfileImageUrl(
                  profile.profileImage
                )}
                alt={profile.name || "Painter"}
              />
            ) : (
              <User size={42} />
            )}
          </div>

          <div className="painter-profile-main-info">
            <h2>{profile.name || "-"}</h2>

            <span className="painter-profile-tier">
              {profile.tier || "-"}
            </span>

            <span
              className={`painter-profile-kyc ${
                profile.kycStatus
                  ? profile.kycStatus.toLowerCase()
                  : ""
              }`}
            >
              <ShieldCheck size={15} />
              KYC {(profile.kycStatus || "NOT_SUBMITTED").replaceAll("_", " ")}
            </span>

            <span className="painter-profile-tier">
              Account: {profile.accountStatus || "ACTIVE"}
            </span>

            <span className="painter-profile-tier">
              Payout: {profile.payoutEligible ? "Eligible" : "Pending KYC approval"}
            </span>
          </div>
        </div>

        <div className="painter-profile-divider"></div>

        <div className="painter-profile-details">
          <div className="painter-profile-detail-item">
            <div className="painter-profile-detail-icon">
              <Phone size={18} />
            </div>

            <div>
              <span>Mobile Number</span>
              <strong>
                {profile.mobile || "-"}
              </strong>
            </div>
          </div>

          <div className="painter-profile-detail-item">
            <div className="painter-profile-detail-icon">
              <Mail size={18} />
            </div>

            <div>
              <span>Email Address</span>
              <strong>
                {profile.email || "-"}
              </strong>
            </div>
          </div>

          <div className="painter-profile-detail-item">
            <div className="painter-profile-detail-icon">
              <MapPin size={18} />
            </div>

            <div>
              <span>City</span>
              <strong>
                {profile.city || "-"}
              </strong>
            </div>
          </div>

          <div className="painter-profile-detail-item">
            <div className="painter-profile-detail-icon">
              <MapPin size={18} />
            </div>

            <div>
              <span>Serviceable Area</span>
              <strong>
                {profile.serviceableArea || "-"}
              </strong>
            </div>
          </div>

          <div className="painter-profile-detail-item">
            <div className="painter-profile-detail-icon">
              <CalendarDays size={18} />
            </div>

            <div>
              <span>Joined Date</span>
              <strong>
                {formatDate(profile.joinedAt)}
              </strong>
            </div>
          </div>
        </div>
      </div>

      <section className="painter-profile-card painter-kyc-card" id="kyc-details">
        <div className="painter-kyc-heading">
          <div>
            <h2>KYC Documents</h2>
            <p>Submit your identity and bank details for verification. KYC is not required to log in.</p>
          </div>
          <span className={`painter-profile-kyc ${(profile.kycStatus || "NOT_SUBMITTED").toLowerCase()}`}>
            <ShieldCheck size={15} />
            {(profile.kycStatus || "NOT_SUBMITTED").replaceAll("_", " ")}
          </span>
        </div>

        {profile.kycStatus === "APPROVED" ? (
          <p className="painter-kyc-notice">Your KYC has been approved. Your submitted documents are available for verification purposes.</p>
        ) : (
          <form className="painter-kyc-form" onSubmit={submitKyc}>
            <div className="painter-kyc-fields">
              <label>
                Aadhaar Number
                <input name="aadhaarNumber" value={kycDetails.aadhaarNumber || ""} onChange={updateKycDetail} inputMode="numeric" maxLength={12} required />
              </label>
              <label>
                Bank Account Number
                <input name="bankAccountNumber" value={kycDetails.bankAccountNumber || ""} onChange={updateKycDetail} required />
              </label>
              <label>
                IFSC Code
                <input name="ifscCode" value={kycDetails.ifscCode || ""} onChange={updateKycDetail} maxLength={11} required />
              </label>
              <label>
                PAN Number (optional)
                <input name="panNumber" value={kycDetails.panNumber || ""} onChange={updateKycDetail} maxLength={10} />
              </label>
            </div>

            <div className="painter-kyc-files">
              {[
                ["aadhaar", "Aadhaar Document", profile.kycDocuments?.aadhaar],
                ["profilePhoto", "Profile Photo", profile.kycDocuments?.profilePhoto],
                ["bankPassbook", "Bank Passbook", profile.kycDocuments?.bankPassbook],
                ["cancelledCheque", "Cancelled Cheque", profile.kycDocuments?.cancelledCheque],
                ["panCard", "PAN Card (optional)", profile.kycDocuments?.panCard],
              ].map(([name, label, uploaded]) => (
                <label className="painter-kyc-file" key={name}>
                  <span><Upload size={15} />{label}</span>
                  <input
                    type="file"
                    name={name}
                    accept={name === "profilePhoto" ? ".jpg,.jpeg,.png,.webp" : ".pdf,.jpg,.jpeg,.png,.webp"}
                    onChange={updateKycFile}
                  />
                  <small>{kycFiles[name]?.name || (uploaded ? "Already submitted" : "No document submitted")}</small>
                </label>
              ))}
            </div>

            <button className="painter-kyc-submit" type="submit" disabled={submittingKyc}>
              {submittingKyc ? "Submitting..." : "Submit KYC for Verification"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
};

export default PainterMyProfile;