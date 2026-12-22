import React, { useCallback, useEffect, useState } from "react";
import {
  User,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import SearchableStateSelect from "../../components/SearchableStateSelect";
import "../../css/painter/PainterMyProfile.css";

const getProfileImageUrl = (image, apiBaseUrl) => {
  if (!image) return "";
  return image.startsWith("http") ? image : `${apiBaseUrl}${image}`;
};

const PainterMyProfile = () => {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [kycDetails, setKycDetails] = useState({
    aadhaarNumber: "",
    accountHolder: "",
    bankName: "",
    bankAccountNumber: "",
    ifscCode: "",
    panNumber: "",
    gstNumber: "",
    shopActLicenceNumber: "",
  });
  const [kycFiles, setKycFiles] = useState({});
  const [submittingKyc, setSubmittingKyc] = useState(false);
  const [personalDetails, setPersonalDetails] = useState({
    name: "",
    mobile: "",
    email: "",
    address: "",
    city: "",
    district: "",
    state: "",
    pinCode: "",
    serviceableArea: "",
  });
  const [personalPhoto, setPersonalPhoto] = useState(null);
  const [personalPhotoPreview, setPersonalPhotoPreview] = useState("");
  const [personalInfoSaved, setPersonalInfoSaved] = useState(false);
  const [savingPersonalInfo, setSavingPersonalInfo] = useState(false);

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
      const nextPersonalDetails = {
        name: result.data.name || "",
        mobile: result.data.mobile || "",
        email: result.data.email || "",
        address: result.data.address || "",
        city: result.data.city || "",
        district: result.data.district || "",
        state: result.data.state || "",
        pinCode: result.data.pinCode || "",
        serviceableArea: result.data.serviceableArea || "",
      };
      setPersonalDetails(nextPersonalDetails);
      const profileImage = result.data.profileImage || "";
      setPersonalPhotoPreview(profileImage ? getProfileImageUrl(profileImage, API_BASE_URL) : "");
      setPersonalInfoSaved(
        Object.values(nextPersonalDetails).slice(0, 3).every((value) => value.trim()) &&
        Boolean(profileImage)
      );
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

  const handlePersonalDetailChange = (event) => {
    const { name, value } = event.target;
    setPersonalDetails((current) => ({ ...current, [name]: value }));
    setPersonalInfoSaved(false);
  };

  const handlePersonalPhotoChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Select a valid image file");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Profile photo must be smaller than 5MB");
      return;
    }
    setPersonalPhoto(file);
    setPersonalPhotoPreview(URL.createObjectURL(file));
    setPersonalInfoSaved(false);
  };

  const submitPersonalInfo = async (event) => {
    event.preventDefault();
    if (!personalPhoto && !personalPhotoPreview) {
      toast.error("Upload a profile photo before continuing to KYC");
      return;
    }
    if (addressFieldsStarted && !personalDetails.state.trim()) {
      toast.error("Select a state");
      return;
    }

    try {
      setSavingPersonalInfo(true);
      const body = new FormData();
      Object.entries(personalDetails).forEach(([key, value]) => body.append(key, value));
      if (personalPhoto) body.append("profileImage", personalPhoto);
      const response = await fetch(`${API_BASE_URL}/api/painter/profile/edit`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        body,
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to save personal information");
      }
      setPersonalPhoto(null);
      setPersonalInfoSaved(true);
      toast.success(result.message || "Personal information saved");
      await fetchProfile();
    } catch (error) {
      console.error("Save Painter Personal Information Error:", error);
      toast.error(error.message || "Failed to save personal information");
    } finally {
      setSavingPersonalInfo(false);
    }
  };

  const submitKyc = async (event) => {
    event.preventDefault();
    if (!personalInfoSaved) {
      toast.error("Save your personal information before submitting KYC");
      return;
    }
    const docs = profile.kycDocuments || {};
    if (!docs.aadhaar && !kycFiles.aadhaar) {
      toast.error("Upload your Aadhaar document");
      return;
    }
    if (!docs.profilePhoto && !kycFiles.profilePhoto) {
      toast.error("Upload a profile photo");
      return;
    }
    if (!docs.bankPassbook && !kycFiles.bankPassbook) {
      toast.error("Upload a bank passbook");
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

  const addressFieldsStarted = [
    personalDetails.address,
    personalDetails.city,
    personalDetails.district,
    personalDetails.state,
    personalDetails.pinCode,
  ].some((value) => String(value || "").trim());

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
          <p>Update your details and KYC documents here.</p>
          <div className="painter-profile-summary">
            <span className="painter-profile-tier">Tier: {profile.tier || "-"}</span>
            <span className="painter-profile-tier">Account: {profile.accountStatus || "ACTIVE"}</span>
          </div>
        </div>
      </div>

      <section className="painter-profile-card painter-personal-card" id="personal-information">
        <div className="painter-kyc-heading">
          <div>
            <h2>Personal Information</h2>
            <p>Save your contact details and profile photo before submitting KYC.</p>
          </div>
        </div>
        <form onSubmit={submitPersonalInfo}>
          <div className="painter-personal-photo">
            <div className="painter-profile-image">
              {personalPhotoPreview ? <img src={personalPhotoPreview} alt={personalDetails.name || "Painter"} /> : <User size={42} />}
            </div>
            <label className="painter-personal-photo-upload">
              <span><Upload size={15} /> Profile Photo *</span>
              <input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={handlePersonalPhotoChange} />
              <small>{personalPhoto?.name || (personalPhotoPreview ? "Photo selected" : "Upload a profile photo (max 5MB)")}</small>
            </label>
          </div>
          <div className="painter-personal-fields">
            <label>
              Painter Name *
              <input name="name" value={personalDetails.name} onChange={handlePersonalDetailChange} required />
            </label>
            <label>
              Mobile Number *
              <input
                type="tel"
                name="mobile"
                value={personalDetails.mobile}
                onChange={handlePersonalDetailChange}
                inputMode="numeric"
                maxLength={10}
                pattern="[0-9]{10}"
                required
              />
            </label>
            <label>
              Email Address *
              <input type="email" name="email" value={personalDetails.email} onChange={handlePersonalDetailChange} required />
            </label>
            <label>
              Address
              <input
                name="address"
                value={personalDetails.address}
                onChange={handlePersonalDetailChange}
                required={addressFieldsStarted}
              />
            </label>
            <label>
              City
              <input name="city" value={personalDetails.city} onChange={handlePersonalDetailChange} required={addressFieldsStarted} />
            </label>
            <label>
              District
              <input name="district" value={personalDetails.district} onChange={handlePersonalDetailChange} required={addressFieldsStarted} />
            </label>
            <label>
              State
              <SearchableStateSelect
                value={personalDetails.state}
                onChange={(state) => {
                  setPersonalDetails((current) => ({ ...current, state }));
                  setPersonalInfoSaved(false);
                }}
              />
            </label>
            <label>
              PIN Code
              <input
                name="pinCode"
                value={personalDetails.pinCode}
                onChange={handlePersonalDetailChange}
                inputMode="numeric"
                maxLength={6}
                pattern="[0-9]{6}"
                required={addressFieldsStarted}
              />
            </label>
            <label>
              Serviceable Area
              <input name="serviceableArea" value={personalDetails.serviceableArea} onChange={handlePersonalDetailChange} />
            </label>
            <label>
              Registered Through
              <input value={profile.registrationSource?.name || "Not assigned"} readOnly />
            </label>
          </div>
          <button className="painter-kyc-submit" type="submit" disabled={savingPersonalInfo}>
            {savingPersonalInfo ? "Saving..." : "Save Personal Information"}
          </button>
        </form>
      </section>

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

        {profile.kycStatus === "APPROVED" && (
          <p className="painter-kyc-notice">
            Your KYC has been approved. Your submitted details and document status are shown below.
            Submitting changes will send them for verification again.
          </p>
        )}
        {profile.kycStatus === "PENDING" && (
          <p className="painter-kyc-notice">Your KYC documents are under review.</p>
        )}

        <form className="painter-kyc-form" onSubmit={submitKyc}>
            <div className="painter-kyc-fields">
              <label>
                Aadhaar Number
                <input name="aadhaarNumber" value={kycDetails.aadhaarNumber || ""} onChange={updateKycDetail} inputMode="numeric" maxLength={12} required />
              </label>
              <label>
                Account Holder
                <input name="accountHolder" value={kycDetails.accountHolder || ""} onChange={updateKycDetail} required />
              </label>
              <label>
                Bank Name
                <input name="bankName" value={kycDetails.bankName || ""} onChange={updateKycDetail} required />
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
              <label>
                GST Number (optional)
                <input name="gstNumber" value={kycDetails.gstNumber || ""} onChange={updateKycDetail} />
              </label>
              <label>
                Shop Licence Number (optional)
                <input name="shopActLicenceNumber" value={kycDetails.shopActLicenceNumber || ""} onChange={updateKycDetail} />
              </label>
            </div>

            {!personalInfoSaved && (
              <p className="painter-kyc-notice">Save your personal information above before submitting KYC.</p>
            )}
            <div className="painter-kyc-files">
              {[
                ["aadhaar", "Aadhaar Document", profile.kycDocuments?.aadhaar],
                ["bankPassbook", "Bank Passbook", profile.kycDocuments?.bankPassbook],
                ["panCard", "PAN Card (optional)", profile.kycDocuments?.panCard],
              ].map(([name, label, uploaded]) => (
                <label className="painter-kyc-file" key={name}>
                  <span><Upload size={15} />{label}</span>
                  <input
                    type="file"
                    name={name}
                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                    onChange={updateKycFile}
                  />
                  <small>{kycFiles[name]?.name || (uploaded ? "Already submitted" : "No document submitted")}</small>
                </label>
              ))}
            </div>

            <button className="painter-kyc-submit" type="submit" disabled={submittingKyc || !personalInfoSaved}>
              {submittingKyc ? "Submitting..." : "Submit KYC for Verification"}
            </button>
        </form>
      </section>
    </div>
  );
};

export default PainterMyProfile;