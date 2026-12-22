import React, { useCallback, useEffect, useState } from "react";
import { getMediaUrl } from "../../utils/mediaUrl";
import { Camera, Lock, Save, Upload, User, Share2, Copy, MessageCircle, ShieldCheck } from "lucide-react";
import "../../css/dealer/DealerProfileManagement.css";

const API_BASE_URL = import.meta.env.VITE_API_URL || "";
const hasCompletePersonalInfo = (details) => [
    details.dealerName,
    details.businessName,
    details.mobileNumber,
    details.email,
    details.businessAddress,
    details.city,
    details.district,
    details.state,
    details.pinCode,
].every((value) => String(value || "").trim());

const DealerProfileManagement = () => {
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(false);
    const [kycStatus, setKycStatus] = useState("NOT_SUBMITTED");
    const [kycRemarks, setKycRemarks] = useState("");
    const [kycDetails, setKycDetails] = useState({});
    const [kycDocuments, setKycDocuments] = useState({});
    const [kycFiles, setKycFiles] = useState({});
    const [kycSubmitting, setKycSubmitting] = useState(false);
    const [personalInfoSaved, setPersonalInfoSaved] = useState(false);

    const [profileForm, setProfileForm] = useState({
        dealerName: "",
        businessName: "",
        mobileNumber: "",
        email: "",
        registrationDate: "",
        businessAddress: "",
        city: "",
        district: "",
        state: "",
        pinCode: "",
        bankName: "",
        accountHolder: "",
    });

    const [passwordForm, setPasswordForm] = useState({
        currentPassword: "",
        newPassword: "",
    });

    const [profileImage, setProfileImage] = useState(null);
    const [profileImagePreview, setProfileImagePreview] = useState("");

    const token = localStorage.getItem("token");
    const fetchKycStatus = useCallback(async () => {
        const response = await fetch(`${API_BASE_URL}/api/dealer/profile/kyc-status`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();
        if (!response.ok || !data.success) {
            throw new Error(data.message || "Failed to fetch Dealer KYC status");
        }
        setKycStatus(data.kycStatus || "NOT_SUBMITTED");
        setKycRemarks(data.remarks || "");
        setKycDetails(data.details || {});
        setKycDocuments(data.documents || {});
    }, [token]);

    const fetchProfile = useCallback(async () => {
        try {
            setLoading(true);

            const response = await fetch(`${API_BASE_URL}/api/dealer/profile`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to fetch profile");
            }

            setProfile(data.profile);
            setPersonalInfoSaved(hasCompletePersonalInfo(data.profile));
            try {
                await fetchKycStatus();
            } catch (error) {
                console.error("Fetch Dealer KYC status error:", error);
            }

            setProfileForm({
                dealerName: data.profile.dealerName || "",
                businessName: data.profile.businessName || "",
                mobileNumber: data.profile.mobileNumber || "",
                email: data.profile.email || "",
                registrationDate: data.profile.registrationDate
                    ? data.profile.registrationDate.split("T")[0]
                    : "",
                businessAddress: data.profile.businessAddress || "",
                city: data.profile.city || "",
                district: data.profile.district || "",
                state: data.profile.state || "",
                pinCode: data.profile.pinCode || "",
                bankName: data.profile.bankDetails?.bankName || "",
                accountHolder: data.profile.bankDetails?.accountHolder || "",
            });

            if (data.profile.profilePicture) {
                setProfileImagePreview(
                    getMediaUrl(data.profile.profilePicture)
                );
            }
        } catch (error) {
            console.error("Fetch profile error:", error);
        } finally {
            setLoading(false);
        }
    }, [fetchKycStatus, token]);

    useEffect(() => {
        fetchProfile();
    }, [fetchProfile]);

    const handleProfileChange = (e) => {
        const { name, value } = e.target;

        setProfileForm((prev) => ({
            ...prev,
            [name]: value,
        }));
        setPersonalInfoSaved(false);
    };

    const handleKycDetailChange = (event) => {
        setKycDetails((current) => ({ ...current, [event.target.name]: event.target.value }));
    };

    const handleKycFileChange = (event) => {
        setKycFiles((current) => ({
            ...current,
            [event.target.name]: event.target.files?.[0] || null,
        }));
    };

    const handleKycSubmit = async (event) => {
        event.preventDefault();
        const requiredFiles = [
            ["aadhaar", "Aadhaar"],
            ["shopPhotograph", "Shop Photograph"],
            ["bankPassbook", "Bank Passbook"],
        ];
        const missing = requiredFiles
            .filter(([name]) => !kycDocuments[name] && !kycFiles[name])
            .map(([, label]) => label);
        if (missing.length) {
            alert(`Upload all required documents: ${missing.join(", ")}`);
            return;
        }

        try {
            setKycSubmitting(true);
            const formData = new FormData();
            Object.entries(kycDetails).forEach(([name, value]) => formData.append(name, value || ""));
            Object.entries(kycFiles).forEach(([name, file]) => formData.append(name, file));
            const response = await fetch(`${API_BASE_URL}/api/dealer/profile/kyc`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
                body: formData,
            });
            const data = await response.json();
            if (!response.ok || !data.success) {
                const missingDocuments = data.missingDocuments?.join(", ");
                throw new Error(missingDocuments ? `${data.message}: ${missingDocuments}` : data.message || "Failed to submit KYC");
            }
            alert(data.message || "KYC submitted successfully");
            setKycFiles({});
            await fetchKycStatus();
        } catch (error) {
            alert(error.message || "Failed to submit KYC");
        } finally {
            setKycSubmitting(false);
        }
    };

    const handlePasswordChange = (e) => {
        const { name, value } = e.target;

        setPasswordForm((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleProfileSubmit = async (e) => {
        e.preventDefault();

        try {
            setLoading(true);

            const response = await fetch(`${API_BASE_URL}/api/dealer/profile`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(profileForm),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to update profile");
            }

            setProfile(data.profile);
            setPersonalInfoSaved(true);
            alert(data.message);
        } catch (error) {
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    const handlePasswordSubmit = async (e) => {
        e.preventDefault();

        try {
            setLoading(true);

            const response = await fetch(
                `${API_BASE_URL}/api/dealer/profile/change-password`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify(passwordForm),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to change password");
            }

            setPasswordForm({
                currentPassword: "",
                newPassword: "",
            });

            alert(data.message);
        } catch (error) {
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleProfileImageChange = (e) => {
        const file = e.target.files[0];

        if (!file) return;

        setProfileImage(file);
        setProfileImagePreview(URL.createObjectURL(file));
    };

    const handleProfileImageUpload = async () => {
        if (!profileImage) {
            alert("Please select a profile picture");
            return;
        }

        try {
            setLoading(true);

            const formData = new FormData();

            formData.append("profilePicture", profileImage);

            const response = await fetch(
                `${API_BASE_URL}/api/dealer/profile/profile-picture`,
                {
                    method: "PUT",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    body: formData,
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to upload profile picture");
            }

            setProfile(data.profile);

            setProfileImagePreview(
                `${getMediaUrl(data.profilePicture)}?t=${Date.now()}`
            );

            setProfileImage(null);

            alert(data.message);
        } catch (error) {
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    const getProfileImage = () => {
        if (profileImagePreview) {
            return profileImagePreview;
        }

        return "";
    };

    const getDealerProfileLink = () => {
        return `${window.location.origin}/dealer/profile/${profile?.dealer?._id || profile?.dealer}`;
    };

    const handleCopyProfileLink = async () => {
        try {
            await navigator.clipboard.writeText(getDealerProfileLink());
            alert("Profile link copied successfully");
        } catch {
            alert("Failed to copy profile link");
        }
    };

    const handleWhatsAppShare = () => {
        const profileLink = getDealerProfileLink();

        const message = `Check out my dealer profile: ${profileLink}`;

        window.open(
            `https://wa.me/?text=${encodeURIComponent(message)}`,
            "_blank"
        );
    };

    return (
        <div className="dealer-profile-page">
            <div className="dealer-profile-header">
                <div>
                    <h1>Profile Management</h1>
                    <p>Manage your dealer profile, bank details and settings</p>
                </div>
            </div>

            <section className="dealer-profile-section dealer-kyc-section" id="dealer-kyc">
                <div className="section-title">
                    <ShieldCheck size={20} />
                    <div>
                        <h2>Dealer KYC</h2>
                        <p>Submit your KYC documents here. Dealer portal features unlock after Company Admin approval.</p>
                    </div>
                    <span className={`dealer-kyc-status dealer-kyc-${kycStatus.toLowerCase()}`}>
                        {kycStatus.replaceAll("_", " ")}
                    </span>
                </div>

                {kycRemarks && (
                    <div className="dealer-kyc-remarks">
                        <strong>Admin feedback:</strong> {kycRemarks}
                    </div>
                )}

                {kycStatus === "APPROVED" && (
                    <p className="dealer-kyc-message">
                        Your KYC is approved. All Dealer portal features are now available.
                        Submitted details remain editable; submitting changes will send them for verification again.
                    </p>
                )}
                {kycStatus === "PENDING" && (
                    <p className="dealer-kyc-message">Your documents are under review. Portal features will be available after approval.</p>
                )}
                {!personalInfoSaved && (
                    <p className="dealer-kyc-message">Save your personal and business information below before uploading KYC documents.</p>
                )}
                <form className="dealer-kyc-form" onSubmit={handleKycSubmit}>
                        <div className="dealer-kyc-form-grid">
                            {[
                                ["aadhaarNumber", "Aadhaar Number", "text"],
                                ["panNumber", "PAN Number (optional)", "text"],
                                ["gstNumber", "GST Number (optional)", "text"],
                                ["shopActLicenceNumber", "Shop Licence Number (optional)", "text"],
                                ["bankAccountNumber", "Bank Account Number", "text"],
                                ["ifscCode", "IFSC Code", "text"],
                            ].map(([name, label, type]) => (
                                <label className="dealer-kyc-field" key={name}>
                                    {label}
                                    <input
                                        type={type}
                                        name={name}
                                        value={kycDetails[name] || ""}
                                        onChange={handleKycDetailChange}
                                        required={["aadhaarNumber", "bankAccountNumber", "ifscCode"].includes(name)}
                                        maxLength={name === "aadhaarNumber" ? 12 : name === "panNumber" ? 10 : name === "ifscCode" ? 11 : undefined}
                                    />
                                </label>
                            ))}
                        </div>
                        <div className="dealer-kyc-documents">
                            {[
                                ["aadhaar", "Aadhaar Document", kycDocuments.aadhaar],
                                ["panCard", "PAN Card (optional)", kycDocuments.panCard],
                                ["gstCertificate", "GST Certificate (optional)", kycDocuments.gstCertificate],
                                ["shopPhotograph", "Shop Photograph", kycDocuments.shopPhotograph],
                                ["bankPassbook", "Bank Passbook", kycDocuments.bankPassbook],
                            ].map(([name, label, uploaded]) => (
                                <label className="dealer-kyc-document" key={name}>
                                    <span><Upload size={15} />{label}</span>
                                    <input
                                        type="file"
                                        name={name}
                                        accept={name === "shopPhotograph" ? ".jpg,.jpeg,.png,.webp" : ".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"}
                                        onChange={handleKycFileChange}
                                    />
                                    <small>{kycFiles[name]?.name || (uploaded ? "Already submitted" : "No document submitted")}</small>
                                </label>
                            ))}
                        </div>
                        <button className="dealer-kyc-submit" type="submit" disabled={kycSubmitting || !personalInfoSaved}>
                            {kycSubmitting ? "Submitting..." : "Submit KYC for Approval"}
                        </button>
                </form>
            </section>

            <div className="dealer-profile-image-card">
                <div className="dealer-profile-avatar">
                    {getProfileImage() ? (
                        <img src={getProfileImage()} alt="Dealer Profile" />
                    ) : (
                        <User size={42} />
                    )}

                    <label htmlFor="dealer-profile-picture" className="profile-camera">
                        <Camera size={17} />
                    </label>

                    <input
                        id="dealer-profile-picture"
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp"
                        onChange={handleProfileImageChange}
                        hidden
                    />
                </div>

                <div className="profile-image-info">
                    <h3>Dealer Profile Photo</h3>
                    <p>Update your account profile picture</p>

                    {profileImage && (
                        <button
                            type="button"
                            className="profile-upload-btn"
                            onClick={handleProfileImageUpload}
                            disabled={loading}
                        >
                            <Upload size={16} />
                            Upload Picture
                        </button>
                    )}
                </div>
            </div>

            <section className="dealer-profile-section dealer-personal-info-section">
                <div className="section-title">
                    <User size={20} />
                    <div>
                        <h2>Personal &amp; Business Information</h2>
                        <p>Your personal and business information</p>
                    </div>
                </div>

                <form onSubmit={handleProfileSubmit}>
                    <div className="profile-form-grid">
                        <div className="profile-form-group">
                            <label>Dealer Name</label>
                            <input
                                type="text"
                                name="dealerName"
                                value={profileForm.dealerName}
                                onChange={handleProfileChange}
                                required
                            />
                        </div>

                        <div className="profile-form-group">
                            <label>Business Name</label>
                            <input
                                type="text"
                                name="businessName"
                                value={profileForm.businessName}
                                onChange={handleProfileChange}
                                required
                            />
                        </div>

                        <div className="profile-form-group">
                            <label>Mobile Number</label>
                            <input
                                type="tel"
                                name="mobileNumber"
                                value={profileForm.mobileNumber}
                                onChange={handleProfileChange}
                                inputMode="numeric"
                                maxLength={10}
                                pattern="[0-9]{10}"
                                required
                            />
                        </div>

                        <div className="profile-form-group">
                            <label>Email</label>
                            <input
                                type="email"
                                name="email"
                                value={profileForm.email}
                                onChange={handleProfileChange}
                                required
                            />
                        </div>

                        <div className="profile-form-group">
                            <label>Registration Date</label>
                            <input
                                type="date"
                                name="registrationDate"
                                value={profileForm.registrationDate}
                                onChange={handleProfileChange}
                            />
                        </div>

                        <div className="profile-form-group profile-full-width">
                            <label>Business Address</label>
                            <textarea
                                name="businessAddress"
                                value={profileForm.businessAddress}
                                onChange={handleProfileChange}
                                rows="3"
                                required
                            />
                        </div>

                        <div className="profile-form-group">
                            <label>City</label>
                            <input
                                type="text"
                                name="city"
                                value={profileForm.city}
                                onChange={handleProfileChange}
                                required
                            />
                        </div>

                        <div className="profile-form-group">
                            <label>District</label>
                            <input
                                type="text"
                                name="district"
                                value={profileForm.district}
                                onChange={handleProfileChange}
                                required
                            />
                        </div>

                        <div className="profile-form-group">
                            <label>State</label>
                            <input
                                type="text"
                                name="state"
                                value={profileForm.state}
                                onChange={handleProfileChange}
                                required
                            />
                        </div>

                        <div className="profile-form-group">
                            <label>PIN Code</label>
                            <input
                                type="text"
                                name="pinCode"
                                value={profileForm.pinCode}
                                onChange={handleProfileChange}
                                inputMode="numeric"
                                maxLength={6}
                                pattern="[0-9]{6}"
                                required
                            />
                        </div>

                        <div className="profile-form-group">
                            <label>Bank Name</label>
                            <input
                                type="text"
                                name="bankName"
                                value={profileForm.bankName}
                                onChange={handleProfileChange}
                            />
                        </div>

                        <div className="profile-form-group">
                            <label>Account Holder</label>
                            <input
                                type="text"
                                name="accountHolder"
                                value={profileForm.accountHolder}
                                onChange={handleProfileChange}
                            />
                        </div>
                    </div>

                    <button className="profile-save-btn" type="submit" disabled={loading}>
                        <Save size={17} />
                        Save Profile
                    </button>
                </form>
            </section>

            <section className="dealer-profile-section">
                <div className="section-title">
                    <Lock size={20} />
                    <div>
                        <h2>Change Password</h2>
                        <p>Update your dealer account password</p>
                    </div>
                </div>

                <form onSubmit={handlePasswordSubmit}>
                    <div className="profile-form-grid password-grid">
                        <div className="profile-form-group">
                            <label>Current Password</label>
                            <input
                                type="password"
                                name="currentPassword"
                                value={passwordForm.currentPassword}
                                onChange={handlePasswordChange}
                            />
                        </div>

                        <div className="profile-form-group">
                            <label>New Password</label>
                            <input
                                type="password"
                                name="newPassword"
                                value={passwordForm.newPassword}
                                onChange={handlePasswordChange}
                            />
                        </div>
                    </div>

                    <button className="profile-save-btn" type="submit" disabled={loading}>
                        <Lock size={17} />
                        Change Password
                    </button>
                </form>
            </section>

            <section className="dealer-profile-section share-profile-section">
                <div className="section-title">
                    <Share2 size={20} />
                    <div>
                        <h2>Share Dealer Profile</h2>
                        <p>Share your dealer profile with others</p>
                    </div>
                </div>

                <div className="shared-dealer-details">
                    <div className="shared-profile-image">
                        {profileImagePreview ? (
                            <img src={profileImagePreview} alt="Dealer Profile" />
                        ) : (
                            <User size={35} />
                        )}
                    </div>

                    <div className="shared-profile-info">
                        <h3>{profileForm.dealerName || "Dealer Name"}</h3>
                        <p>{profileForm.businessName || "Business Name"}</p>
                    </div>
                </div>

                <div className="share-profile-actions">
                    <button
                        type="button"
                        className="share-copy-btn"
                        onClick={handleCopyProfileLink}
                    >
                        <Copy size={17} />
                        Copy Link
                    </button>

                    <button
                        type="button"
                        className="share-whatsapp-btn"
                        onClick={handleWhatsAppShare}
                    >
                        <MessageCircle size={17} />
                        WhatsApp
                    </button>
                </div>
            </section>
        </div>
    );
};

export default DealerProfileManagement;