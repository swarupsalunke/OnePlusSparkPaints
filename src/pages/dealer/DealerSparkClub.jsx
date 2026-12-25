import { createElement, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Coins,
  FileText,
  Gift,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { API_BASE_URL } from "../../config/api";
import "../../css/dealer/DealerSparkClub.css";

const CRM_API = `${API_BASE_URL}/api/painter-crm`;
const DEALER_API = `${API_BASE_URL}/api/dealer`;
const SPARK_API = `${DEALER_API}/spark-club`;
const SECTIONS = [
  ["dashboard", "Painter Dashboard", Sparkles],
  ["painters", "Registered Painters", Users],
  ["register", "New Registration", Users],
  ["follow-ups", "Painter Follow-ups", CalendarDays],
  ["pending-kyc", "Pending KYC", ShieldCheck],
  ["scans", "Scan Activity", Activity],
  ["rewards", "Painter Rewards", Gift],
  ["painter-generated-points", "Painter Generated Dealer Points", Coins],
  ["reports", "Daily Activity Reports", FileText],
];

const number = (value) => Number(value || 0).toLocaleString("en-IN");
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const dateLabel = (value) => value
  ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  : "Never";
const readCurrentUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "{}");
  } catch (error) {
    console.error("Could not read Dealer account details:", error);
    return {};
  }
};
const daysSince = (value) => value
  ? Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86400000))
  : null;
const kycStatus = (painter) => {
  const registrationStatus = String(painter.registration?.status || "").toUpperCase();
  const userStatus = String(painter.kycStatus || painter.registration?.painterUser?.kycStatus || "").toUpperCase();
  if (["VERIFIED", "APPROVED", "KYC_VERIFIED"].includes(userStatus) || registrationStatus === "APPROVED") return "Verified";
  if (registrationStatus === "REJECTED" || userStatus === "REJECTED") return "Rejected";
  return "Pending";
};

const DealerSparkClub = () => {
  const { section = "dashboard", painterId } = useParams();
  const navigate = useNavigate();
  const [currentUser] = useState(readCurrentUser);
  const isDealerPointsDetail = section === "painter-generated-points" && Boolean(painterId);
  const activeSection = painterId && !isDealerPointsDetail
    ? "follow-ups"
    : SECTIONS.some(([key]) => key === section) ? section : "dashboard";
  const [painters, setPainters] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [kycFilter, setKycFilter] = useState("ALL");
  const [followUps, setFollowUps] = useState([]);
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [selectedRewardPainter, setSelectedRewardPainter] = useState("");
  const [painterLedger, setPainterLedger] = useState(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [dealerPointsData, setDealerPointsData] = useState(null);
  const [dealerPointsLoading, setDealerPointsLoading] = useState(false);
  const [followUpForm, setFollowUpForm] = useState({
    purpose: "",
    contactMethod: "PHONE",
    contactStatus: "CONTACTED",
    note: "",
    response: "",
    nextAction: "",
    status: "PENDING",
    nextFollowUpDate: "",
  });
  const [registrationForm, setRegistrationForm] = useState({
    name: "",
    mobile: "",
    email: "",
    address: "",
    city: "",
    serviceableArea: "",
    experience: "",
    specialization: "",
    bankAccountNumber: "",
    ifscCode: "",
  });
  const [documents, setDocuments] = useState({});

  const request = useCallback(async (url, options = {}) => {
    const isFormData = options.body instanceof FormData;
    const response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${localStorage.getItem("token") || localStorage.getItem("authToken") || ""}`,
        ...(options.body && !isFormData ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
    });
    const result = await response.json();
    if (!response.ok || result.success === false) {
      throw new Error(result.message || "Request failed");
    }
    return result;
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [crm, registrationResult, reportResult] = await Promise.all([
        request(CRM_API),
        request(`${SPARK_API}/registrations`),
        request(`${SPARK_API}/daily-reports`),
      ]);
      setPainters(crm.painters || []);
      setRegistrations(registrationResult.registrations || []);
      setReports(reportResult.reports || []);
    } catch (error) {
      toast.error(error.message || "Could not load Dealer Spark Club.");
    } finally {
      setLoading(false);
    }
  }, [request]);

  const loadDealerPoints = useCallback(async (selectedPainterId = "") => {
    setDealerPointsLoading(true);
    setDealerPointsData(null);
    try {
      const path = selectedPainterId
        ? `/painter-generated-points/${encodeURIComponent(selectedPainterId)}`
        : "/painter-generated-points";
      const result = await request(`${SPARK_API}${path}`);
      setDealerPointsData(result);
    } catch (error) {
      toast.error(error.message || "Could not load Painter-generated Dealer points.");
    } finally {
      setDealerPointsLoading(false);
    }
  }, [request]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (section === "painter-generated-points") {
      loadDealerPoints(isDealerPointsDetail ? painterId : "");
    }
  }, [isDealerPointsDetail, loadDealerPoints, painterId, section]);

  const registeredPainters = useMemo(() => {
    const registrationsByPainter = new Map(
      registrations
        .filter((registration) => registration.painterUser?._id)
        .map((registration) => [String(registration.painterUser._id), registration])
    );
    const accountPainters = painters.map((painter) => ({
      ...painter,
      registration: registrationsByPainter.get(String(painter._id)) || null,
    }));
    const accountIds = new Set(accountPainters.map((painter) => String(painter._id)));
    const pendingRegistrations = registrations
      .filter((registration) => !registration.painterUser?._id || !accountIds.has(String(registration.painterUser._id)))
      .map((registration) => ({
        _id: `registration-${registration._id}`,
        name: registration.name,
        mobile: registration.mobile,
        kycStatus: "PENDING",
        status: "PENDING",
        createdAt: registration.createdAt,
        registration,
        metrics: {},
      }));
    return [...accountPainters, ...pendingRegistrations];
  }, [painters, registrations]);

  const filteredPainters = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return registeredPainters.filter((painter) => {
      const matchesSearch = !needle || [
        painter.name,
        painter.mobile,
        painter.userId,
        painter.registration?.registrationId,
      ].some((value) => String(value || "").toLowerCase().includes(needle));
      const status = kycStatus(painter).toUpperCase();
      return matchesSearch && (kycFilter === "ALL" || status === kycFilter);
    });
  }, [registeredPainters, search, kycFilter]);

  const stats = useMemo(() => ({
    registered: registeredPainters.length,
    active: painters.filter((painter) => String(painter.status).toUpperCase() === "ACTIVE").length,
    pendingKyc: registeredPainters.filter((painter) => kycStatus(painter) === "Pending").length,
    dueFollowUps: painters.reduce((total, painter) =>
      total + Number(painter.metrics?.dueTodayFollowUps || 0) + Number(painter.metrics?.overdueFollowUps || 0), 0),
    painterPoints: painters.reduce((total, painter) => total + Number(painter.metrics?.points || 0), 0),
    painterCashback: painters.reduce((total, painter) => total + Number(painter.metrics?.cashback || 0), 0),
  }), [painters, registeredPainters]);

  const goToSection = (nextSection) => navigate(`/dealer/spark-club/${nextSection}`);
  const selectPainter = (painterOrId) => {
    const id = typeof painterOrId === "object" ? painterOrId?._id : painterOrId;
    if (String(id || "").startsWith("registration-")) {
      toast.info("Follow-ups are available after the Painter account is approved.");
      return;
    }
    if (id) navigate(`/painter-crm?painterId=${encodeURIComponent(id)}`);
  };
  const selectedPainter = painters.find((painter) => String(painter._id) === String(painterId));
  const selectedReward = painters.find((painter) => String(painter._id) === selectedRewardPainter);

  const loadFollowUps = useCallback(async (id) => {
    if (!id) return;
    setFollowUpLoading(true);
    try {
      const result = await request(`${CRM_API}/${id}/follow-ups`);
      setFollowUps(result.followUps || []);
    } catch (error) {
      toast.error(error.message || "Could not load Painter follow-ups.");
    } finally {
      setFollowUpLoading(false);
    }
  }, [request]);

  useEffect(() => {
    if (painterId && !isDealerPointsDetail && !String(painterId).startsWith("registration-")) {
      loadFollowUps(painterId);
    }
  }, [isDealerPointsDetail, loadFollowUps, painterId]);

  const loadPainterLedger = async (id) => {
    if (!id) return;
    setSelectedRewardPainter(id);
    setLedgerLoading(true);
    setPainterLedger(null);
    try {
      const result = await request(`${SPARK_API}/painters/${id}/rewards`);
      if (result.ledgerType !== "PAINTER_SPARK_CLUB") {
        throw new Error("The returned ledger is not a Painter Spark Club ledger.");
      }
      setPainterLedger(result);
    } catch (error) {
      toast.error(error.message || "Could not load Painter rewards.");
    } finally {
      setLedgerLoading(false);
    }
  };

  const saveFollowUp = async (event) => {
    event.preventDefault();
    if (!selectedPainter || !followUpForm.note.trim()) return;
    setSaving(true);
    try {
      await request(`${CRM_API}/${selectedPainter._id}/follow-ups`, {
        method: "POST",
        body: JSON.stringify(followUpForm),
      });
      setFollowUpForm({
        purpose: "",
        contactMethod: "PHONE",
        contactStatus: "CONTACTED",
        note: "",
        response: "",
        nextAction: "",
        status: "PENDING",
        nextFollowUpDate: "",
      });
      toast.success("Follow-up saved in Painter history.");
      await Promise.all([loadFollowUps(selectedPainter._id), loadData()]);
    } catch (error) {
      toast.error(error.message || "Could not save Painter follow-up.");
    } finally {
      setSaving(false);
    }
  };

  const updateFollowUp = async (followUp, status) => {
    if (!selectedPainter) return;
    try {
      await request(`${CRM_API}/${selectedPainter._id}/follow-ups/${followUp._id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await Promise.all([loadFollowUps(selectedPainter._id), loadData()]);
      toast.success("Follow-up status updated.");
    } catch (error) {
      toast.error(error.message || "Could not update follow-up.");
    }
  };

  const submitRegistration = async (event) => {
    event.preventDefault();
    if (!documents.aadhaar || !documents.profilePhoto || !documents.passbook) {
      toast.error("Aadhaar, Profile Photo and Bank Passbook are required.");
      return;
    }
    const body = new FormData();
    Object.entries(registrationForm).forEach(([key, value]) => body.append(key, value));
    Object.entries(documents).forEach(([key, file]) => body.append(key, file));
    setSaving(true);
    try {
      await request(`${SPARK_API}/registrations`, { method: "POST", body });
      toast.success("Painter registration submitted for KYC review.");
      setRegistrationForm({
        name: "", mobile: "", email: "", address: "", city: "",
        serviceableArea: "", experience: "", specialization: "",
        bankAccountNumber: "", ifscCode: "",
      });
      setDocuments({});
      await loadData();
      goToSection("pending-kyc");
    } catch (error) {
      toast.error(error.message || "Could not submit Painter registration.");
    } finally {
      setSaving(false);
    }
  };

  const title = isDealerPointsDetail
    ? `${dealerPointsData?.painter?.name || "Painter"} · Dealer Points`
    : painterId
    ? `${selectedPainter?.name || "Painter"} · Follow-ups`
    : SECTIONS.find(([key]) => key === activeSection)?.[1] || "Painter Dashboard";

  return (
    <div className="dealer-spark-page">
      <header className="dealer-spark-header">
        <div>
          <div className="dealer-spark-eyebrow"><Sparkles size={16} /> SPARK CLUB – MY PAINTERS</div>
          <h1>{title}</h1>
          <p>Dealer-wise Painter management, follow-ups and Spark Club rewards.</p>
        </div>
        <button
          type="button"
          className="dealer-spark-refresh"
          onClick={() => activeSection === "painter-generated-points"
            ? loadDealerPoints(isDealerPointsDetail ? painterId : "")
            : loadData()}
          disabled={activeSection === "painter-generated-points" ? dealerPointsLoading : loading}
        >
          <RefreshCw size={16} className={(activeSection === "painter-generated-points" ? dealerPointsLoading : loading) ? "dealer-spark-spin" : ""} /> Refresh
        </button>
      </header>

      <nav className="dealer-spark-tabs" aria-label="Spark Club sections">
        {SECTIONS.map(([key, label]) => (
          <button
            type="button"
            key={key}
            className={(activeSection === key && (!painterId || isDealerPointsDetail)) || (painterId && !isDealerPointsDetail && key === "follow-ups") ? "active" : ""}
            onClick={() => goToSection(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      {loading ? (
        <div className="dealer-spark-state"><RefreshCw className="dealer-spark-spin" /><span>Loading My Painters…</span></div>
      ) : (
        <>
          {activeSection === "dashboard" && !painterId && (
            <>
              <section className="dealer-spark-stat-grid">
                {[
                  ["Registered Painters", stats.registered, Users],
                  ["Active Painters", stats.active, CheckCircle2],
                  ["Pending KYC", stats.pendingKyc, ShieldCheck],
                  ["Follow-ups Due", stats.dueFollowUps, Clock3],
                ].map(([label, value, Icon]) => (
                  <article className="dealer-spark-stat" key={label}>
                    <span>{createElement(Icon, { size: 20 })}</span><strong>{number(value)}</strong><small>{label}</small>
                  </article>
                ))}
              </section>

              <section className="dealer-spark-dealer-card">
                <h2>Registered Dealer Details</h2>
                <p>Dealer ID: {currentUser.userId || "—"}</p>
                <p>Registration Mobile: {currentUser.mobile || "—"}</p>
              </section>

              <section className="dealer-spark-ledger-separation">
                <article>
                  <div><Coins size={20} /><span>Painter Spark Club Program</span></div>
                  <p>Painters’ points and cashback are read from their individual Painter wallets.</p>
                  <strong>{number(stats.painterPoints)} Painter points · {money(stats.painterCashback)} cashback</strong>
                </article>
              </section>

              <section className="dealer-spark-section">
                <div className="dealer-spark-section-title"><h2>My Painter Activity</h2><button type="button" onClick={() => goToSection("painters")}>View all Painters</button></div>
                <PainterTable painters={registeredPainters.slice(0, 6)} onSelect={selectPainter} compact />
              </section>
            </>
          )}

          {activeSection === "painters" && !painterId && (
            <section className="dealer-spark-section">
              <div className="dealer-spark-filters">
                <label><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, mobile or Painter ID" /></label>
                <select value={kycFilter} onChange={(event) => setKycFilter(event.target.value)}>
                  <option value="ALL">All KYC statuses</option>
                  <option value="VERIFIED">Verified</option>
                  <option value="PENDING">Pending</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>
              <PainterTable painters={filteredPainters} onSelect={selectPainter} />
            </section>
          )}

          {activeSection === "register" && !painterId && (
            <form className="dealer-spark-form" onSubmit={submitRegistration}>
              <div><h2>New Painter Registration</h2><p>Registration stays Pending until Company Admin completes KYC review.</p></div>
              <div className="dealer-spark-form-grid">
                {[
                  ["name", "Painter Name", "text"],
                  ["mobile", "Mobile Number", "tel"],
                  ["email", "Email (optional)", "email"],
                  ["city", "City", "text"],
                  ["serviceableArea", "Serviceable Area", "text"],
                  ["experience", "Experience (years)", "number"],
                  ["specialization", "Specialization", "text"],
                  ["ifscCode", "IFSC Code", "text"],
                  ["bankAccountNumber", "Bank Account Number", "text"],
                ].map(([key, label, type]) => (
                  <label key={key}>{label}<input type={type} min={type === "number" ? 0 : undefined} value={registrationForm[key]} onChange={(event) => setRegistrationForm((old) => ({ ...old, [key]: event.target.value }))} required={key !== "email"} /></label>
                ))}
                <label className="dealer-spark-wide">Address<textarea value={registrationForm.address} onChange={(event) => setRegistrationForm((old) => ({ ...old, address: event.target.value }))} required /></label>
              </div>
              <div className="dealer-spark-documents">
                {[
                  ["aadhaar", "Aadhaar Document", true],
                  ["panCard", "PAN Card", false],
                  ["profilePhoto", "Profile Photo", true],
                  ["passbook", "Bank Passbook", true],
                ].map(([key, label, required]) => (
                  <label key={key}>{label}{required ? " *" : ""}
                    <input type="file" accept={key === "profilePhoto" ? "image/jpeg,image/png,image/webp" : ".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"} onChange={(event) => setDocuments((old) => ({ ...old, [key]: event.target.files?.[0] }))} />
                    {documents[key] && <small>{documents[key].name}</small>}
                  </label>
                ))}
              </div>
              <button type="submit" disabled={saving}>{saving ? "Submitting…" : "Submit for KYC Review"}</button>
            </form>
          )}

          {activeSection === "pending-kyc" && !painterId && (
            <section className="dealer-spark-section">
              <h2>Pending KYC Management</h2>
              <PainterTable painters={registeredPainters.filter((painter) => kycStatus(painter) === "Pending")} onSelect={selectPainter} />
              <p className="dealer-spark-note">KYC review and approval are handled by Company Admin. This Dealer view is read-only.</p>
            </section>
          )}

          {activeSection === "scans" && !painterId && (
            <section className="dealer-spark-section">
              <h2>Scan Activity</h2>
              <PainterTable painters={[...registeredPainters].sort((a, b) => (daysSince(b.metrics?.lastTokenScanAt) ?? Infinity) - (daysSince(a.metrics?.lastTokenScanAt) ?? Infinity))} onSelect={selectPainter} showScan />
            </section>
          )}

          {activeSection === "follow-ups" && (
            painterId ? (
              <FollowUpPanel
                painter={selectedPainter}
                followUps={followUps}
                loading={followUpLoading}
                form={followUpForm}
                setForm={setFollowUpForm}
                saving={saving}
                onSubmit={saveFollowUp}
                onUpdate={updateFollowUp}
                onBack={() => goToSection("painters")}
              />
            ) : (
              <section className="dealer-spark-section">
                <h2>Painters Requiring Follow-up</h2>
                <PainterTable
                  painters={registeredPainters.filter((painter) => Number(painter.metrics?.pendingFollowUps || 0) > 0 || Number(painter.metrics?.overdueFollowUps || 0) > 0 || Number(painter.metrics?.dueTodayFollowUps || 0) > 0)}
                  onSelect={selectPainter}
                />
              </section>
            )
          )}

          {activeSection === "rewards" && !painterId && (
            <section className="dealer-spark-section">
              <div className="dealer-spark-ledger-heading">
                <div><h2>Painter Spark Club Ledger</h2><p>These balances and transactions belong to the selected Painter account only.</p></div>
                <strong>Independent from Dealer Loyalty</strong>
              </div>
              <PainterTable painters={painters} onSelect={(painter) => loadPainterLedger(String(painter._id))} compact />
              {selectedReward && (
                <div className="dealer-spark-painter-ledger">
                  <h3>{selectedReward.name} · Painter Spark Club Ledger</h3>
                  {ledgerLoading ? <p>Loading Painter ledger…</p> : painterLedger && (
                    <>
                      <div className="dealer-spark-ledger-balances">
                        <span><small>Painter Points</small><strong>{number(painterLedger.wallet.currentPoints)}</strong></span>
                        <span><small>Painter Cashback</small><strong>{money(painterLedger.wallet.currentCashBalance)}</strong></span>
                      </div>
                      <TransactionTable transactions={painterLedger.transactions} />
                    </>
                  )}
                </div>
              )}
            </section>
          )}

          {activeSection === "painter-generated-points" && (
            isDealerPointsDetail ? (
              <DealerGeneratedPointsDetails
                data={dealerPointsData}
                loading={dealerPointsLoading}
                onBack={() => goToSection("painter-generated-points")}
              />
            ) : (
              <DealerGeneratedPointsTable
                data={dealerPointsData}
                loading={dealerPointsLoading}
                onSelect={(id) => navigate(`/dealer/spark-club/painter-generated-points/${encodeURIComponent(id)}`)}
              />
            )
          )}

          {activeSection === "reports" && !painterId && (
            <section className="dealer-spark-section">
              <h2>Daily Activity Reports</h2>
              <p className="dealer-spark-note">Daily totals are derived from saved Dealer Painter registrations and follow-up history.</p>
              <div className="dealer-spark-table-wrap">
                <table><thead><tr><th>Date</th><th>New Registrations</th><th>Follow-ups</th><th>Completed Follow-ups</th></tr></thead>
                  <tbody>{reports.map((report) => <tr key={report.reportDate}>
                    <td>{dateLabel(report.reportDate)}</td><td>{number(report.registrations)}</td><td>{number(report.followUps)}</td><td>{number(report.completedFollowUps)}</td>
                  </tr>)}
                  {!reports.length && <tr><td colSpan="4" className="dealer-spark-empty">No activity recorded yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};

const PainterTable = ({ painters, onSelect, compact = false, showScan = false }) => (
  <div className="dealer-spark-table-wrap">
    <table>
      <thead><tr>
        <th>Painter Name</th><th>Mobile No.</th><th>KYC</th>
        {!compact && <><th>Point Scans</th><th>Loyalty Points</th><th>Total Follow-ups</th><th>Last Follow-up</th><th>Cashback Till Date</th></>}
        {showScan && <th>Days Since Last Token Scan</th>}
      </tr></thead>
      <tbody>
        {painters.map((painter) => (
          <tr key={painter._id}>
            <td><button className="dealer-spark-name" type="button" onClick={() => onSelect(painter)}>{painter.name || "Painter"}</button></td>
            <td>{painter.mobile || "—"}</td>
            <td><span className={`dealer-spark-status ${kycStatus(painter).toLowerCase()}`}>{kycStatus(painter)}</span></td>
            {!compact && <>
              <td>{number(painter.metrics?.pointTokenScans)}</td>
              <td>{number(painter.metrics?.points)}</td>
              <td>{number(painter.metrics?.followUpCount)}</td>
              <td>{painter.metrics?.lastFollowUpAt ? dateLabel(painter.metrics.lastFollowUpAt) : "—"}</td>
              <td>{money(painter.metrics?.cashback)}</td>
            </>}
            {showScan && <td>{daysSince(painter.metrics?.lastTokenScanAt) == null ? "Never scanned" : `${daysSince(painter.metrics.lastTokenScanAt)} days`}</td>}
          </tr>
        ))}
        {!painters.length && <tr><td colSpan={compact ? 3 : showScan ? 9 : 8} className="dealer-spark-empty">No Painters found for this view.</td></tr>}
      </tbody>
    </table>
  </div>
);

const DealerGeneratedPointsTable = ({ data, loading, onSelect }) => {
  if (loading) {
    return <div className="dealer-spark-state"><RefreshCw className="dealer-spark-spin" /><span>Loading Dealer points…</span></div>;
  }
  if (!data) {
    return <section className="dealer-spark-section"><p className="dealer-spark-empty">Dealer points could not be loaded. Use Refresh to try again.</p></section>;
  }

  const summary = data.summary || {};
  return (
    <>
      <section className="dealer-spark-stat-grid">
        {[
          ["Total Painters", summary.totalPainters, Users],
          ["Total Tokens Scanned by Painters", summary.totalTokensScanned, Activity],
          ["Total Dealer Points Generated", summary.totalDealerPointsGenerated, Coins],
          ["Total Dealer Points Earned This Month", summary.totalDealerPointsThisMonth, CalendarDays],
        ].map(([label, value, Icon]) => (
          <article className="dealer-spark-stat" key={label}>
            <span>{createElement(Icon, { size: 20 })}</span>
            <strong>{number(value)}</strong>
            <small>{label}</small>
          </article>
        ))}
      </section>

      <section className="dealer-spark-section">
        <div className="dealer-spark-section-title">
          <h2>Painter-wise Dealer Points</h2>
        </div>
        <p className="dealer-spark-note">Only Dealer points generated through token scans by your mapped Painters are shown.</p>
        <div className="dealer-spark-table-wrap">
          <table>
            <thead><tr>
              <th>Sr. No.</th><th>Painter Name</th><th>Mobile Number</th>
              <th>Total Tokens Scanned</th><th>Total Dealer Points Generated</th>
              <th>Last Token Scan Date</th><th>Action</th>
            </tr></thead>
            <tbody>
              {(data.painters || []).map((painter, index) => (
                <tr key={painter._id}>
                  <td>{index + 1}</td>
                  <td><button type="button" className="dealer-spark-name" onClick={() => onSelect(painter._id)}>{painter.name || "Painter"}</button></td>
                  <td>{painter.mobile || "—"}</td>
                  <td>{number(painter.totalTokensScanned)}</td>
                  <td>{number(painter.totalDealerPointsGenerated)}</td>
                  <td>{dateLabel(painter.lastTokenScanAt)}</td>
                  <td><button type="button" className="dealer-points-view-button" onClick={() => onSelect(painter._id)}>View Details</button></td>
                </tr>
              ))}
              {!data.painters?.length && <tr><td colSpan="7" className="dealer-spark-empty">No mapped Painters found.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
};

const DealerGeneratedPointsDetails = ({ data, loading, onBack }) => {
  if (loading) {
    return <div className="dealer-spark-state"><RefreshCw className="dealer-spark-spin" /><span>Loading Painter point history…</span></div>;
  }
  if (!data) {
    return <section className="dealer-spark-section"><button type="button" className="dealer-spark-back" onClick={onBack}>← Painter Generated Dealer Points</button><p className="dealer-spark-empty">Painter details could not be loaded. Use Refresh to try again.</p></section>;
  }

  return (
    <>
      <section className="dealer-spark-section">
        <button type="button" className="dealer-spark-back" onClick={onBack}>← Painter Generated Dealer Points</button>
        <h2>Painter Information</h2>
        <div className="dealer-points-painter-info">
          <p><strong>Name:</strong> {data.painter?.name || "—"}</p>
          <p><strong>Mobile Number:</strong> {data.painter?.mobile || "—"}</p>
          <p><strong>Painter ID:</strong> {data.painter?.userId || "—"}</p>
          <p><strong>Account Status:</strong> {data.painter?.status || "—"}</p>
        </div>
      </section>

      <section className="dealer-spark-stat-grid dealer-points-detail-summary">
        {[
          ["Total Tokens Scanned", data.summary?.totalTokensScanned, Activity],
          ["Total Dealer Points Earned", data.summary?.totalDealerPointsEarned, Coins],
        ].map(([label, value, Icon]) => (
          <article className="dealer-spark-stat" key={label}>
            <span>{createElement(Icon, { size: 20 })}</span>
            <strong>{number(value)}</strong>
            <small>{label}</small>
          </article>
        ))}
      </section>

      <section className="dealer-spark-section">
        <h2>Product-wise Dealer Points Breakdown</h2>
        <div className="dealer-spark-table-wrap">
          <table><thead><tr><th>Product</th><th>Packing Size</th><th>Tokens Scanned</th><th>Dealer Points Generated</th></tr></thead>
            <tbody>
              {(data.productBreakdown || []).map((item) => (
                <tr key={`${item.productName}-${item.bucketSize}`}>
                  <td>{item.productName}</td><td>{item.bucketSize}</td>
                  <td>{number(item.totalTokensScanned)}</td><td>{number(item.dealerPointsGenerated)}</td>
                </tr>
              ))}
              {!data.productBreakdown?.length && <tr><td colSpan="4" className="dealer-spark-empty">No token points recorded.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="dealer-spark-section">
        <h2>Token-wise Scan History</h2>
        <div className="dealer-spark-table-wrap">
          <table><thead><tr><th>Token ID</th><th>Product</th><th>Packing Size</th><th>Dealer Points</th><th>Scan Date</th></tr></thead>
            <tbody>
              {(data.scanHistory || []).map((scan) => (
                <tr key={scan.tokenId}>
                  <td>{scan.tokenId}</td><td>{scan.productName}</td><td>{scan.bucketSize}</td>
                  <td>{number(scan.dealerPoints)}</td><td>{dateLabel(scan.scannedAt)}</td>
                </tr>
              ))}
              {!data.scanHistory?.length && <tr><td colSpan="5" className="dealer-spark-empty">No token scans recorded.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="dealer-spark-section">
        <h2>Date-wise Points History</h2>
        <div className="dealer-spark-table-wrap">
          <table><thead><tr><th>Date</th><th>Tokens Scanned</th><th>Dealer Points Earned</th></tr></thead>
            <tbody>
              {(data.dateWisePoints || []).map((item) => (
                <tr key={item.date}>
                  <td>{dateLabel(item.date)}</td><td>{number(item.totalTokensScanned)}</td><td>{number(item.dealerPointsEarned)}</td>
                </tr>
              ))}
              {!data.dateWisePoints?.length && <tr><td colSpan="3" className="dealer-spark-empty">No date-wise points recorded.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
};

const FollowUpPanel = ({ painter, followUps, loading, form, setForm, saving, onSubmit, onUpdate, onBack }) => {
  if (!painter) {
    return <section className="dealer-spark-section"><p>Painter account was not found or is not accessible.</p><button type="button" onClick={onBack}>Back to Painters</button></section>;
  }
  return (
    <section className="dealer-spark-followup-layout">
      <div className="dealer-spark-section">
        <button type="button" className="dealer-spark-back" onClick={onBack}>← Registered Painters</button>
        <h2>{painter.name} · Follow-up History</h2>
        <form className="dealer-spark-followup-form" onSubmit={onSubmit}>
          <label>Follow-up purpose<input value={form.purpose} onChange={(event) => setForm((old) => ({ ...old, purpose: event.target.value }))} maxLength={120} required /></label>
          <label>Contact method<select value={form.contactMethod} onChange={(event) => setForm((old) => ({ ...old, contactMethod: event.target.value }))} required><option value="PHONE">Phone</option><option value="WHATSAPP">WhatsApp</option><option value="IN_PERSON">In person</option><option value="VIDEO">Video call</option><option value="OTHER">Other</option></select></label>
          <label>Contact status<select value={form.contactStatus} onChange={(event) => setForm((old) => ({ ...old, contactStatus: event.target.value }))} required><option value="CONTACTED">Contacted</option><option value="NO_ANSWER">No answer</option><option value="UNREACHABLE">Unreachable</option><option value="RESCHEDULED">Rescheduled</option></select></label>
          <label className="dealer-spark-wide">Painter response / feedback<textarea value={form.response} onChange={(event) => setForm((old) => ({ ...old, response: event.target.value }))} maxLength={1000} required /></label>
          <label className="dealer-spark-wide">Comment / follow-up notes<textarea value={form.note} onChange={(event) => setForm((old) => ({ ...old, note: event.target.value }))} maxLength={2000} required /></label>
          <label className="dealer-spark-wide">Next action<textarea value={form.nextAction} onChange={(event) => setForm((old) => ({ ...old, nextAction: event.target.value }))} maxLength={1000} required /></label>
          <label>Follow-up date & time<input type="text" value="Set automatically when saved" readOnly /></label>
          <label>Next Follow-up Date<input type="date" value={form.nextFollowUpDate} onChange={(event) => setForm((old) => ({ ...old, nextFollowUpDate: event.target.value }))} required={form.status === "PENDING"} /></label>
          <label>Task completion status<select value={form.status} onChange={(event) => setForm((old) => ({ ...old, status: event.target.value }))} required><option value="PENDING">Pending</option><option value="COMPLETED">Completed</option></select></label>
          <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save Follow-up"}</button>
        </form>
      </div>
      <div className="dealer-spark-section">
        <h2>Saved History</h2>
        {loading ? <p>Loading follow-up history…</p> : followUps.length ? followUps.map((followUp) => (
          <article className="dealer-spark-followup-item" key={followUp._id}>
            <div><strong>{dateLabel(followUp.followUpDate)}</strong><span className={`dealer-spark-status ${String(followUp.status).toLowerCase()}`}>{followUp.status}</span></div>
            <strong>{followUp.purpose} · {followUp.contactMethod} · {followUp.contactStatus}</strong>
            {followUp.response && <p>Painter response: {followUp.response}</p>}
            <p>{followUp.note}</p>
            {followUp.nextAction && <p>Next action: {followUp.nextAction}</p>}
            <small>By {followUp.actor?.name || "Dealer"} · Next: {dateLabel(followUp.nextFollowUpDate)}</small>
            {followUp.status === "PENDING" && <button type="button" onClick={() => onUpdate(followUp, "COMPLETED")}>Mark completed</button>}
          </article>
        )) : <p className="dealer-spark-empty">No follow-ups have been saved.</p>}
      </div>
    </section>
  );
};

const TransactionTable = ({ transactions }) => (
  <div className="dealer-spark-table-wrap">
    <table><thead><tr><th>Date</th><th>Type</th><th>Activity</th><th>Points</th><th>Cashback</th><th>Status</th></tr></thead>
      <tbody>{transactions.map((transaction) => <tr key={transaction._id}>
        <td>{dateLabel(transaction.createdAt)}</td>
        <td>{transaction.rewardType}</td>
        <td>{transaction.description || transaction.transactionType}</td>
        <td>{number(transaction.points)}</td>
        <td>{money(transaction.cashAmount)}</td>
        <td>{transaction.status}</td>
      </tr>)}
      {!transactions.length && <tr><td colSpan="6" className="dealer-spark-empty">No Painter rewards recorded yet.</td></tr>}
      </tbody>
    </table>
  </div>
);

export default DealerSparkClub;
