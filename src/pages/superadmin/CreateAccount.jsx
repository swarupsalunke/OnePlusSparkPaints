import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, Paintbrush, Store } from "lucide-react";
import {
  getRegistrationChannels,
  registerAccount,
} from "../../services/authService";
import SearchableStateSelect from "../../components/SearchableStateSelect";
import "../../css/superadmin/login.css";

const INITIAL_FORM = {
  name: "",
  mobile: "",
  channelType: "",
  channelId: "",
  businessName: "",
  ownerName: "",
  email: "",
  state: "",
  district: "",
  city: "",
  address: "",
  pinCode: "",
  password: "",
  confirmPassword: "",
};

const CHANNEL_TYPES = [
  ["STORE", "Company-owned Store"],
  ["DEALER", "Dealer"],
  ["FRANCHISE", "Franchise"],
  ["SALES_EXECUTIVE", "Sales Executive"],
];

const CreateAccount = () => {
  const [accountType, setAccountType] = useState("");
  const [form, setForm] = useState(INITIAL_FORM);
  const [channels, setChannels] = useState([]);
  const [channelsLoading, setChannelsLoading] = useState(false);
  const [channelsError, setChannelsError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    if (accountType !== "PAINTER" || !form.channelType) {
      setChannels([]);
      setChannelsError("");
      setChannelsLoading(false);
      return undefined;
    }

    let active = true;
    setChannelsLoading(true);
    setChannelsError("");
    getRegistrationChannels(form.channelType)
      .then((result) => {
        if (active) setChannels(result.channels || []);
      })
      .catch((requestError) => {
        if (active) {
          setChannels([]);
          setChannelsError(
            requestError.response?.data?.message || "Could not load channel names. Please try again."
          );
        }
      })
      .finally(() => {
        if (active) setChannelsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accountType, form.channelType]);

  const selectAccountType = (type) => {
    setAccountType(type);
    setForm(INITIAL_FORM);
    setChannels([]);
    setError("");
    setSuccess(null);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: name === "mobile" || name === "pinCode"
        ? value.replace(/\D/g, "")
        : value,
      ...(name === "channelType" ? { channelId: "" } : {}),
    }));
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (form.password !== form.confirmPassword) {
      setError("Password and confirmation do not match.");
      return;
    }
    if (accountType === "PAINTER" && !form.channelId) {
      setError("Select a channel name.");
      return;
    }
    if (["DEALER", "FRANCHISE_MANAGER"].includes(accountType) && !form.state.trim()) {
      setError("Select a state.");
      return;
    }

    try {
      setSubmitting(true);
      const result = await registerAccount({
        ...form,
        role: accountType,
      });
      setSuccess({
        role: accountType,
        message: result.message,
      });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not create your account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const renderField = (name, label, options = {}) => (
    <label className="registration-field" key={name}>
      <span>{label}</span>
      <input
        type={options.type || "text"}
        name={name}
        value={form[name]}
        onChange={handleChange}
        placeholder={options.placeholder || ""}
        required={options.required !== false}
        minLength={options.minLength}
        maxLength={options.maxLength}
        inputMode={options.inputMode}
        pattern={options.pattern}
        autoComplete={options.autoComplete}
      />
    </label>
  );

  return (
    <div className="auth-page create-account-page">
      <aside className="auth-left create-account-aside">
        <div className="brand-logo">
          <span>Oneplus</span>
          <strong>Spark</strong>
          <small>PAINTS</small>
        </div>
        <div className="welcome-content">
          <p className="welcome-small">Join the</p>
          <h1><span>Oneplus Spark</span> network</h1>
          <p className="welcome-description">
            Join the Oneplus Spark network as a Painter, Dealer or Franchise Owner.
          </p>
          <div className="registration-benefit">
            <Paintbrush size={20} />
            <span>Painters can join through an active store, dealer, franchise or sales executive.</span>
          </div>
          <div className="registration-benefit">
            <Building2 size={20} />
            <span>Dealers can submit KYC from their Profile after signing in.</span>
          </div>
        </div>
        <div className="auth-left-footer">Version 1.0.0</div>
      </aside>

      <main className="auth-right create-account-right">
        <section className="login-card create-account-card">
          <div className="login-logo">
            <span>Oneplus</span>
            <strong>Spark</strong>
            <small>PAINTS</small>
          </div>

          {success ? (
            <div className="registration-success">
              <span className="registration-success-icon">
                {success.role === "PAINTER"
                  ? <Paintbrush size={25} />
                  : success.role === "FRANCHISE_MANAGER"
                      ? <Building2 size={25} />
                      : <Store size={25} />}
              </span>
              <h2>Account created</h2>
              <p>{success.message}</p>
              {success.role === "DEALER" && (
                <p className="registration-hint">
                  Sign in with your email and password, then submit Dealer KYC from Profile.
                  Other Dealer portal features become available after Admin approval.
                </p>
              )}
              {success.role === "FRANCHISE_MANAGER" && (
                <p className="registration-hint">
                  Your Franchise Owner account is pending Admin approval. Admin will create the Franchise and link it to your account before access is enabled.
                </p>
              )}
              {success.role === "PAINTER" && (
                <p className="registration-hint">You can sign in with your email address or 10-digit mobile number and password.</p>
              )}
              <Link className="login-button registration-login-link" to="/">Go to Login</Link>
            </div>
          ) : (
            <>
              <h2>Create Account</h2>
              <p className="login-subtitles">Choose the account type you want to create.</p>

              <div className="registration-type-list" role="group" aria-label="Account type">
                <button
                  type="button"
                  className={`registration-type-card ${accountType === "PAINTER" ? "selected" : ""}`}
                  onClick={() => selectAccountType("PAINTER")}
                  aria-pressed={accountType === "PAINTER"}
                >
                  <Paintbrush size={23} />
                  <span><strong>Painter</strong><small>Join Spark Club</small></span>
                </button>
                <button
                  type="button"
                  className={`registration-type-card ${accountType === "DEALER" ? "selected" : ""}`}
                  onClick={() => selectAccountType("DEALER")}
                  aria-pressed={accountType === "DEALER"}
                >
                  <Store size={23} />
                  <span><strong>Dealer</strong><small>Register your business</small></span>
                </button>
                <button
                  type="button"
                  className={`registration-type-card ${accountType === "FRANCHISE_MANAGER" ? "selected" : ""}`}
                  onClick={() => selectAccountType("FRANCHISE_MANAGER")}
                  aria-pressed={accountType === "FRANCHISE_MANAGER"}
                >
                  <Building2 size={23} />
                  <span><strong>Franchise Owner</strong><small>Create owner account</small></span>
                </button>
              </div>

              {accountType && (
                <form className="registration-form" onSubmit={handleSubmit}>
                  <h3>{{
                    PAINTER: "Painter Registration",
                    DEALER: "Dealer Registration",
                    FRANCHISE_MANAGER: "Franchise Owner Registration",
                  }[accountType]}</h3>
                  {accountType === "PAINTER" ? (
                    <>
                      {renderField("name", "Painter Name", { autoComplete: "name" })}
                      {renderField("mobile", "Mobile Number", {
                        inputMode: "numeric",
                        maxLength: 10,
                        pattern: "[0-9]{10}",
                        placeholder: "10-digit mobile number",
                        autoComplete: "tel",
                      })}
                      {renderField("email", "Email Address", {
                        type: "email",
                        autoComplete: "email",
                      })}
                      <label className="registration-field">
                        <span>Channel Type</span>
                        <select name="channelType" value={form.channelType} onChange={handleChange} required>
                          <option value="">Select channel type</option>
                          {CHANNEL_TYPES.map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                          ))}
                        </select>
                      </label>
                      <label className="registration-field">
                        <span>Channel Name</span>
                        <select
                          name="channelId"
                          value={form.channelId}
                          onChange={handleChange}
                          required
                          disabled={!form.channelType || channelsLoading || channels.length === 0}
                        >
                          <option value="">
                            {channelsLoading ? "Loading channels..." : "Select channel name"}
                          </option>
                          {channels.map((channel) => (
                            <option value={channel.id} key={channel.id}>{channel.name}</option>
                          ))}
                        </select>
                        {channelsError && <small className="registration-field-error">{channelsError}</small>}
                        {!channelsLoading && form.channelType && !channelsError && channels.length === 0 && (
                          <small className="registration-field-hint">No active channels are available for this type.</small>
                        )}
                      </label>
                    </>
                  ) : accountType === "DEALER" ? (
                    <>
                      {renderField("businessName", "Dealer / Firm Name", { autoComplete: "organization" })}
                      {renderField("ownerName", "Dealer Full Name", { autoComplete: "name" })}
                      {renderField("mobile", "Mobile Number", {
                        inputMode: "numeric",
                        maxLength: 10,
                        pattern: "[0-9]{10}",
                        placeholder: "10-digit mobile number",
                        autoComplete: "tel",
                      })}
                      {renderField("email", "Email Address", { type: "email", autoComplete: "email" })}
                      <label className="registration-field">
                        <span>State</span>
                        <SearchableStateSelect
                          value={form.state}
                          onChange={(state) => setForm((current) => ({ ...current, state }))}
                        />
                      </label>
                      {renderField("district", "District", { autoComplete: "address-level2" })}
                      {renderField("city", "City / Taluka", { autoComplete: "address-level2" })}
                      {renderField("address", "Complete Business Address", { autoComplete: "street-address" })}
                      {renderField("pinCode", "Pincode", {
                        inputMode: "numeric",
                        maxLength: 6,
                        pattern: "[0-9]{6}",
                        autoComplete: "postal-code",
                      })}
                    </>
                  ) : (
                    <>
                      {renderField("name", "Franchise Owner Name", { autoComplete: "name" })}
                      {renderField("mobile", "Mobile Number", {
                        inputMode: "numeric",
                        maxLength: 10,
                        pattern: "[0-9]{10}",
                        placeholder: "10-digit mobile number",
                        autoComplete: "tel",
                      })}
                      {renderField("email", "Email Address", { type: "email", autoComplete: "email" })}
                      <label className="registration-field">
                        <span>State</span>
                        <SearchableStateSelect
                          value={form.state}
                          onChange={(state) => setForm((current) => ({ ...current, state }))}
                        />
                      </label>
                      {renderField("district", "District", { autoComplete: "address-level2" })}
                      {renderField("city", "City / Taluka", { autoComplete: "address-level2" })}
                      {renderField("address", "Complete Address", { autoComplete: "street-address" })}
                      {renderField("pinCode", "Pincode", {
                        inputMode: "numeric",
                        maxLength: 6,
                        pattern: "[0-9]{6}",
                        autoComplete: "postal-code",
                      })}
                    </>
                  )}

                  <div className="registration-password-grid">
                    {renderField("password", "Password", {
                      type: "password",
                      minLength: 8,
                      autoComplete: "new-password",
                    })}
                    {renderField("confirmPassword", "Confirm Password", {
                      type: "password",
                      minLength: 8,
                      autoComplete: "new-password",
                    })}
                  </div>

                  {error && <div className="login-error" role="alert">{error}</div>}
                  <button className="login-button" type="submit" disabled={submitting}>
                    {submitting ? "CREATING ACCOUNT..." : "CREATE ACCOUNT"}
                  </button>
                </form>
              )}

              <div className="registration-login-prompt">
                Already have an account? <Link to="/">Login</Link>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
};

export default CreateAccount;
