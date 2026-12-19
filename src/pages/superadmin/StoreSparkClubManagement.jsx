import { createElement, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  Activity,
  Award,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Coins,
  ClipboardList,
  Gift,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  FileBarChart,
} from "lucide-react";
import { API_BASE_URL } from "../../config/api";
import "../../css/superadmin/storeSparkClub.css";

const API_URL = `${API_BASE_URL}/api/painter-crm`;
const KYC_OPTIONS = ["ALL", "VERIFIED", "PENDING", "REJECTED"];
const FOLLOW_UP_OPTIONS = ["ALL", "PENDING", "COMPLETED", "OVERDUE"];
const SCAN_FILTERS = [
  ["ALL", "All Painters"],
  ["15", "15 Days or More"],
  ["30", "30 Days or More"],
  ["60", "60 Days or More"],
  ["NEVER", "Never Scanned"],
  ["CUSTOM", "Custom Days Range"],
];

const getToken = () => localStorage.getItem("token") || localStorage.getItem("authToken") || "";
const headers = () => ({ Authorization: `Bearer ${getToken()}` });
const formatNumber = (value) => Number(value || 0).toLocaleString("en-IN");
const formatMoney = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const displayDate = (value) => value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";
const todayDate = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
const humanize = (value) => String(value || "").replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
const isSameDay = (value) => Boolean(value) && new Date(value).toDateString() === new Date().toDateString();
const daysSince = (value) => value ? Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86400000)) : null;

const SECTION_TITLES = {
  dashboard: "Spark Club Dashboard",
  painters: "Registered Painters",
  register: "New Painter Registration",
  "follow-ups": "Painter Follow-up Management",
  "pending-kyc": "Pending KYC Management",
  loyalty: "Loyalty & Rewards Overview",
  feedback: "Voice of Painter / Feedback",
  activity: "Daily Activity Report",
  "today-follow-ups": "Today's Follow-ups",
  "upcoming-overdue": "Upcoming & Overdue Follow-ups",
  inactive: "Inactive Painters",
  tokens: "Token & Cashback Activity",
  rewards: "Rewards Status",
  tasks: "Assigned Tasks",
  "daily-report": "Daily Spark Club Report",
  performance: "Performance Report",
};

const SPARK_CLUB_MENU = [
  ["dashboard", "Spark Club Dashboard"],
  ["painters", "Registered Painters"],
  ["inactive", "Inactive Painters"],
  ["register", "New Painter Registration"],
  ["follow-ups", "Painter Follow-up Management"],
  ["today-follow-ups", "Today's Follow-ups"],
  ["upcoming-overdue", "Upcoming & Overdue Follow-ups"],
  ["pending-kyc", "Pending KYC"],
  ["tokens", "Token & Cashback Activity"],
  ["loyalty", "Loyalty Points & Tier Status"],
  ["rewards", "Rewards Status"],
  ["feedback", "Voice of Painter"],
  ["tasks", "Assigned Tasks"],
  ["daily-report", "Daily Spark Club Report"],
  ["performance", "Performance Report"],
];

const StoreSparkClubManagement = ({ embedded = false }) => {
  const { section = "dashboard", painterId } = useParams();
  const navigate = useNavigate();
  const [currentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}") || {};
    } catch (error) {
      console.error("Could not read Spark Club user:", error);
      return {};
    }
  });
  const role = String(currentUser.role || "").toUpperCase();
  const isCompanyAdmin = ["SUPER_ADMIN", "DIRECTOR"].includes(role);
  const [embeddedSection, setEmbeddedSection] = useState("dashboard");
  const [embeddedPainterId, setEmbeddedPainterId] = useState("");
  const activePainterId = embedded ? embeddedPainterId : painterId;
  const activeSection = activePainterId
    ? "follow-ups"
    : embedded ? embeddedSection : section;
  const [stores, setStores] = useState([]);
  const [selectedStoreId, setSelectedStoreId] = useState("");
  const [painters, setPainters] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [selectedPainter, setSelectedPainter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [kycFilter, setKycFilter] = useState("ALL");
  const [followUpFilter, setFollowUpFilter] = useState("ALL");
  const [scanFilter, setScanFilter] = useState("ALL");
  const [customMin, setCustomMin] = useState("");
  const [customMax, setCustomMax] = useState("");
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
    storeId: "",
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
  const [tasks, setTasks] = useState([]);
  const [dailyReports, setDailyReports] = useState([]);
  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    dueDate: "",
  });
  const [dailyReportForm, setDailyReportForm] = useState({
    reportDate: todayDate(),
    registrationsContacted: "0",
    pendingKycContacted: "0",
    inactivePaintersContacted: "0",
    followUpsCompleted: "0",
    feedbackCollected: "0",
    tokenIssuesReported: "0",
    notes: "",
    nextDayPlan: "",
  });

  const request = useCallback(async (url, options = {}) => {
    const bodyIsFormData = options.body instanceof FormData;
    const response = await fetch(url, {
      ...options,
      headers: {
        ...headers(),
        ...(options.body && !bodyIsFormData ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "Request failed");
    return result;
  }, []);

  const selectSection = useCallback((nextSection) => {
    if (embedded) {
      setEmbeddedSection(nextSection);
      setEmbeddedPainterId("");
      return;
    }
    navigate(`/store-management/spark-club/${nextSection}`);
  }, [embedded, navigate]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [context, crm, registrationResult, feedbackResult, taskResult, dailyReportResult] = await Promise.all([
        request(`${API_URL}/store-context`),
        request(API_URL),
        request(`${API_URL}/registrations`),
        request(`${API_URL}/feedback`),
        request(`${API_URL}/tasks`),
        request(`${API_URL}/daily-reports`),
      ]);
      setStores(context.stores || []);
      setPainters(crm.painters || []);
      setRegistrations(registrationResult.registrations || []);
      setFeedback(feedbackResult.feedback || []);
      setTasks(taskResult.tasks || []);
      setDailyReports(dailyReportResult.reports || []);
      setSelectedStoreId((previous) => {
        if (previous && context.stores?.some((store) => String(store._id) === previous)) return previous;
        return String(context.stores?.[0]?._id || "");
      });
    } catch (error) {
      toast.error(error.message || "Could not load Store Spark Club data.");
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedStore = stores.find((store) => String(store._id) === selectedStoreId);
  const storePainters = useMemo(
    () => painters.filter((painter) =>
      String(painter.registrationSource?.referenceId || "") === selectedStoreId
    ),
    [painters, selectedStoreId]
  );
  const storeFeedback = useMemo(() => {
    const painterIds = new Set(storePainters.map((painter) => String(painter._id)));
    return feedback.filter((item) =>
      painterIds.has(String(item.painter?._id || item.painter || ""))
    );
  }, [feedback, storePainters]);
  const storeRegistrations = useMemo(
    () => registrations.filter((registration) =>
      String(registration.storeId?._id || registration.storeId || "") === selectedStoreId
    ),
    [registrations, selectedStoreId]
  );
  const storeTasks = useMemo(
    () => tasks.filter((task) => String(task.storeId?._id || task.storeId || "") === selectedStoreId),
    [tasks, selectedStoreId]
  );
  const storeDailyReports = useMemo(
    () => dailyReports.filter((report) => String(report.storeId?._id || report.storeId || "") === selectedStoreId),
    [dailyReports, selectedStoreId]
  );

  const painterRows = useMemo(() => {
    const registeredAccounts = storePainters.map((painter) => {
      const registration = storeRegistrations.find((item) =>
        String(item.painterUser?._id || item.painterUser || "") === String(painter._id)
      );
      return {
        ...painter,
        registration,
        kycStatus: ["KYC_VERIFIED", "APPROVED"].includes(registration?.status)
          ? "VERIFIED"
          : painter.kycStatus || "PENDING",
        painterIdLabel: painter.userId,
        registeredAt: painter.registeredAt || painter.createdAt,
        metrics: painter.metrics || {},
      };
    });
    const linkedIds = new Set(registeredAccounts.map((painter) => String(painter._id)));
    const pendingRegistrations = storeRegistrations
      .filter((registration) =>
        !registration.painterUser ||
        !linkedIds.has(String(registration.painterUser?._id || registration.painterUser))
      )
      .map((registration) => ({
        _id: `registration-${registration._id}`,
        registrationId: registration._id,
        name: registration.name,
        mobile: registration.mobile,
        email: registration.email,
        kycStatus: ["KYC_VERIFIED", "APPROVED"].includes(registration.status)
          ? "VERIFIED"
          : registration.status === "REJECTED" ? "REJECTED" : "PENDING",
        painterIdLabel: registration.painterUser?.userId || registration.registrationId,
        registeredAt: registration.createdAt,
        registration,
        metrics: {},
      }));
    return [...registeredAccounts, ...pendingRegistrations];
  }, [storePainters, storeRegistrations]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return painterRows.filter((painter) => {
      const matchesSearch = !query || [
        painter.name,
        painter.mobile,
        painter.painterIdLabel,
        painter.registration?.registrationId,
      ].some((value) => String(value || "").toLowerCase().includes(query));
      const matchesKyc = kycFilter === "ALL" || painter.kycStatus === kycFilter;
      const metrics = painter.metrics || {};
      const status = metrics.overdueFollowUps > 0
        ? "OVERDUE"
        : metrics.pendingFollowUps > 0
          ? "PENDING"
          : metrics.followUpCount > 0
            ? "COMPLETED"
            : "";
      const matchesFollowUp = followUpFilter === "ALL" || status === followUpFilter;
      const scanAge = daysSince(metrics.lastCashScanAt);
      let matchesScan = true;
      if (scanFilter === "NEVER") matchesScan = scanAge === null;
      else if (["15", "30", "60"].includes(scanFilter)) matchesScan = scanAge !== null && scanAge >= Number(scanFilter);
      else if (scanFilter === "CUSTOM") {
        matchesScan = scanAge !== null &&
          (!customMin || scanAge >= Number(customMin)) &&
          (!customMax || scanAge <= Number(customMax));
      }
      return matchesSearch && matchesKyc && matchesFollowUp && matchesScan;
    });
  }, [painterRows, search, kycFilter, followUpFilter, scanFilter, customMin, customMax]);

  const dashboardStats = useMemo(() => {
    const registrationsToday = storeRegistrations.filter((item) => isSameDay(item.createdAt)).length;
    const pendingKyc = painterRows.filter((painter) => painter.kycStatus === "PENDING").length;
    const verifiedKyc = painterRows.filter((painter) => painter.kycStatus === "VERIFIED").length;
    const inactivePainters = storePainters.filter((painter) => {
      const age = daysSince(painter.metrics?.lastCashScanAt);
      return age === null || age >= 30;
    }).length;
    const newFeedback = storeFeedback.filter((item) => ["OPEN", "ASSIGNED", "UNDER_REVIEW"].includes(item.status)).length;
    return [
      ["Total Registered Painters", storePainters.length, Users],
      ["New Registrations Today", registrationsToday, Sparkles],
      ["KYC Pending", pendingKyc, ShieldCheck],
      ["KYC Verified", verifiedKyc, CheckCircle2],
      ["Total Follow-ups", sum(storePainters, "followUpCount"), CalendarClock],
      ["Today's Follow-ups", sum(storePainters, "todayFollowUps"), Clock3],
      ["Follow-ups Due Today", sum(storePainters, "dueTodayFollowUps"), CalendarClock],
      ["Pending Follow-ups", sum(storePainters, "pendingFollowUps"), CalendarClock],
      ["Total Cashback", formatMoney(sum(storePainters, "cashbackEarned")), Gift],
      ["Total Loyalty Points", formatNumber(sum(storePainters, "points")), Coins],
      ["Inactive Painters (30+ days)", inactivePainters, Activity],
      ["Voice of Painter / Feedback", newFeedback, MessageSquare],
    ];
  }, [storeRegistrations, storePainters, painterRows, storeFeedback]);

  const loadPainterFollowUps = useCallback(async (id) => {
    try {
      const result = await request(`${API_URL}/${id}/follow-ups`);
      setFollowUps(result.followUps || []);
    } catch (error) {
      toast.error(error.message || "Could not load Painter follow-up history.");
    }
  }, [request]);

  useEffect(() => {
    if (!activePainterId) {
      setSelectedPainter(null);
      setFollowUps([]);
      return;
    }
    const painter = storePainters.find((item) => String(item._id) === activePainterId);
    setSelectedPainter(painter || null);
    if (painter) loadPainterFollowUps(painter._id);
  }, [activePainterId, storePainters, loadPainterFollowUps]);

  const openFollowUp = (painter) => {
    if (!painter?._id || String(painter._id).startsWith("registration-")) return;
    navigate(`/painter-crm?painterId=${encodeURIComponent(painter._id)}`);
  };

  const addFollowUp = async (event) => {
    event.preventDefault();
    if (!selectedPainter || !followUpForm.note.trim()) return;
    setSaving(true);
    try {
      await request(`${API_URL}/${selectedPainter._id}/follow-ups`, {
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
      await Promise.all([loadPainterFollowUps(selectedPainter._id), loadData()]);
    } catch (error) {
      toast.error(error.message || "Could not save follow-up.");
    } finally {
      setSaving(false);
    }
  };

  const updateFollowUpStatus = async (followUp, status) => {
    if (!selectedPainter) return;
    try {
      await request(`${API_URL}/${selectedPainter._id}/follow-ups/${followUp._id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await Promise.all([loadPainterFollowUps(selectedPainter._id), loadData()]);
      toast.success("Follow-up status updated.");
    } catch (error) {
      toast.error(error.message || "Could not update follow-up.");
    }
  };

  const submitRegistration = async (event) => {
    event.preventDefault();
    const storeId = registrationForm.storeId || selectedStoreId;
    if (!storeId) {
      toast.error("Select the Store for this Painter.");
      return;
    }
    if (!documents.aadhaar || !documents.profilePhoto || (!documents.passbook && !documents.cancelledCheque)) {
      toast.error("Aadhaar, Profile Photo and Passbook or Cancelled Cheque are required.");
      return;
    }
    const body = new FormData();
    Object.entries(registrationForm).forEach(([key, value]) => {
      if (key !== "storeId") body.append(key, value);
    });
    body.append("storeId", storeId);
    Object.entries(documents).forEach(([key, file]) => body.append(key, file));
    setSaving(true);
    try {
      await request(`${API_URL}/registrations`, { method: "POST", body });
      toast.success("Painter registration submitted for KYC review.");
      setRegistrationForm((previous) => ({
        ...previous,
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
      }));
      setDocuments({});
      await loadData();
      selectSection("pending-kyc");
    } catch (error) {
      toast.error(error.message || "Could not submit Painter registration.");
    } finally {
      setSaving(false);
    }
  };

  const createTask = async (event) => {
    event.preventDefault();
    if (!selectedStoreId || !taskForm.title.trim()) {
      toast.error("Choose a Store and enter a task title.");
      return;
    }
    setSaving(true);
    try {
      const result = await request(`${API_URL}/tasks`, {
        method: "POST",
        body: JSON.stringify({ ...taskForm, storeId: selectedStoreId }),
      });
      setTasks((previous) => [result.task, ...previous]);
      setTaskForm({ title: "", description: "", dueDate: "" });
      toast.success("Task assigned to the selected Store.");
    } catch (error) {
      toast.error(error.message || "Could not assign Store task.");
    } finally {
      setSaving(false);
    }
  };

  const completeTask = async (task) => {
    try {
      const result = await request(`${API_URL}/tasks/${task._id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "COMPLETED" }),
      });
      setTasks((previous) => previous.map((item) =>
        String(item._id) === String(task._id) ? result.task : item
      ));
      toast.success("Assigned task marked complete.");
    } catch (error) {
      toast.error(error.message || "Could not update assigned task.");
    }
  };

  const submitDailyReport = async (event) => {
    event.preventDefault();
    if (!selectedStoreId) {
      toast.error("Select an assigned Store before submitting the report.");
      return;
    }
    setSaving(true);
    try {
      const result = await request(`${API_URL}/daily-reports`, {
        method: "POST",
        body: JSON.stringify({ ...dailyReportForm, storeId: selectedStoreId }),
      });
      setDailyReports((previous) => [result.report, ...previous]);
      setDailyReportForm({
        reportDate: todayDate(),
        registrationsContacted: "0",
        pendingKycContacted: "0",
        inactivePaintersContacted: "0",
        followUpsCompleted: "0",
        feedbackCollected: "0",
        tokenIssuesReported: "0",
        notes: "",
        nextDayPlan: "",
      });
      toast.success("Daily Spark Club report submitted.");
    } catch (error) {
      toast.error(error.message || "Could not submit the daily report.");
    } finally {
      setSaving(false);
    }
  };

  const changeRegistrationField = (event) => {
    const { name, value } = event.target;
    setRegistrationForm((previous) => ({ ...previous, [name]: value }));
  };

  const changeDocument = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Each document must be smaller than 10 MB.");
      event.target.value = "";
      return;
    }
    setDocuments((previous) => ({ ...previous, [event.target.name]: file }));
  };

  const title = activePainterId ? "Painter Follow-up Management" : SECTION_TITLES[activeSection] || "Spark Club Management";

  return (
    <main className="store-spark-page">
      <header className="store-spark-header">
        <div>
          <span>STORE MANAGEMENT / SPARK CLUB MANAGEMENT</span>
          <h1>{title}</h1>
          <p>{selectedStore
            ? `${selectedStore.storeName} · ${selectedStore.storeCode} · ${humanize(selectedStore.ownershipType)}`
            : isCompanyAdmin ? "Select a Store to view its Spark Club activity" : "Your assigned Store Painter overview"}</p>
        </div>
        <div className="store-spark-header-actions">
          <button type="button" className="store-spark-refresh" onClick={() => navigate("/painter-crm")}>Common Painter CRM</button>
          {embedded && (activeSection !== "dashboard" || activePainterId) && (
            <button type="button" className="store-spark-back" onClick={() => selectSection("dashboard")}>← Spark Club Dashboard</button>
          )}
          {stores.length > 1 && (
            <select value={selectedStoreId} onChange={(event) => {
              const storeId = event.target.value;
              setSelectedStoreId(storeId);
              setRegistrationForm((previous) => ({ ...previous, storeId }));
            }} aria-label="Select assigned Store">
              {stores.map((store) => <option key={store._id} value={store._id}>{store.storeName} ({store.storeCode})</option>)}
            </select>
          )}
          <button type="button" className="store-spark-refresh" onClick={loadData} disabled={loading}>
            <RefreshCw size={17} /> Refresh
          </button>
        </div>
      </header>

      {activeSection === "dashboard" && (
        <>
          <section className={`store-spark-cards${embedded ? " store-spark-cards-embedded" : ""}`}>
            {(embedded
              ? dashboardStats.filter(([label]) => [
                "Total Registered Painters",
                "New Registrations Today",
                "KYC Pending",
                "Today's Follow-ups",
                "Inactive Painters (30+ days)",
                "Follow-ups Due Today",
              ].includes(label))
              : dashboardStats
            ).map(([label, value, Icon]) => (
              <article key={label} className="store-spark-stat-card">
                <span>{createElement(Icon, { size: 19 })}</span>
                <div><small>{label}</small><strong>{value}</strong></div>
              </article>
            ))}
          </section>
          <section className="store-spark-menus">
            <h2>Spark Club Menus</h2>
            <div>
              {SPARK_CLUB_MENU.map(([menuSection, label]) => (
                <button key={menuSection} type="button" onClick={() => selectSection(menuSection)}>
                  <ChevronRight size={16} /><span>{label}</span>
                </button>
              ))}
            </div>
          </section>
        </>
      )}

      {activeSection === "register" && (
        <form className="store-spark-form" onSubmit={submitRegistration}>
          <div className="store-spark-form-heading">
            <h2>Painter Registration</h2>
            <p>New accounts remain Pending until Company Admin completes KYC review.</p>
          </div>
          <label>Store
            <select name="storeId" value={registrationForm.storeId || selectedStoreId} onChange={(event) => setRegistrationForm((previous) => ({ ...previous, storeId: event.target.value }))} required>
              {stores.map((store) => <option key={store._id} value={store._id}>{store.storeName} ({store.storeCode})</option>)}
            </select>
          </label>
          <div className="store-spark-form-grid">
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
            ].map(([name, label, type]) => (
              <label key={name}>{label}
                <input name={name} type={type} value={registrationForm[name]} onChange={changeRegistrationField} required={!["email"].includes(name)} />
              </label>
            ))}
            <label className="store-spark-form-wide">Address
              <textarea name="address" value={registrationForm.address} onChange={changeRegistrationField} required />
            </label>
          </div>
          <div className="store-spark-document-grid">
            {[
              ["aadhaar", "Aadhaar Document", true],
              ["panCard", "PAN Card", false],
              ["profilePhoto", "Profile Photo", true],
              ["passbook", "Bank Passbook", false],
              ["cancelledCheque", "Cancelled Cheque", false],
            ].map(([name, label, required]) => (
              <label key={name}>{label}{required ? " *" : ""}
                <input name={name} type="file" accept={name === "profilePhoto" ? "image/jpeg,image/png,image/webp" : ".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"} onChange={changeDocument} />
                {documents[name] && <small>{documents[name].name}</small>}
              </label>
            ))}
          </div>
          <button type="submit" disabled={saving}>{saving ? "Submitting…" : "Submit for KYC Review"}</button>
        </form>
      )}

      {[
        "painters",
        "pending-kyc",
        "follow-ups",
        "today-follow-ups",
        "upcoming-overdue",
        "inactive",
        "loyalty",
        "tokens",
        "rewards",
        "activity",
        "performance",
      ].includes(activeSection) && !activePainterId && (
        <PainterTable
          section={activeSection}
          painters={storePainters}
          rows={painterRows}
          filteredRows={filteredRows}
          loading={loading}
          search={search}
          setSearch={setSearch}
          kycFilter={kycFilter}
          setKycFilter={setKycFilter}
          followUpFilter={followUpFilter}
          setFollowUpFilter={setFollowUpFilter}
          scanFilter={scanFilter}
          setScanFilter={setScanFilter}
          customMin={customMin}
          setCustomMin={setCustomMin}
          customMax={customMax}
          setCustomMax={setCustomMax}
          openFollowUp={openFollowUp}
        />
      )}

      {activeSection === "tasks" && (
        <TasksPanel
          tasks={storeTasks}
          isCompanyAdmin={isCompanyAdmin}
          taskForm={taskForm}
          setTaskForm={setTaskForm}
          stores={stores}
          selectedStoreId={selectedStoreId}
          saving={saving}
          onCreateTask={createTask}
          onCompleteTask={completeTask}
        />
      )}

      {activeSection === "daily-report" && (
        <DailySparkClubReportPanel
          reports={storeDailyReports}
          form={dailyReportForm}
          setForm={setDailyReportForm}
          saving={saving}
          selectedStoreId={selectedStoreId}
          onSubmit={submitDailyReport}
        />
      )}

      {activeSection === "feedback" && (
        <FeedbackList feedback={storeFeedback} loading={loading} />
      )}

      {activePainterId && selectedPainter && (
        <FollowUpDetail
          painter={selectedPainter}
          history={followUps}
          form={followUpForm}
          setForm={setFollowUpForm}
          saving={saving}
          onSubmit={addFollowUp}
          onStatusChange={updateFollowUpStatus}
          onBack={() => {
            if (embedded) {
              setEmbeddedPainterId("");
              setEmbeddedSection("follow-ups");
            } else {
              navigate("/store-management/spark-club/follow-ups");
            }
          }}
        />
      )}

      {activePainterId && !selectedPainter && !loading && (
        <div className="store-spark-empty">
          <strong>Painter not found under this Store.</strong>
          <button type="button" onClick={() => selectSection("painters")}>Back to Registered Painters</button>
        </div>
      )}
      {loading && <div className="store-spark-loading">Loading Store Spark Club data…</div>}
      {!loading && !stores.length && <div className="store-spark-empty">No Stores are assigned to this account.</div>}
    </main>
  );
};

const sum = (painters, metric) => painters.reduce((total, painter) => total + Number(painter.metrics?.[metric] || 0), 0);

const TasksPanel = ({
  tasks,
  isCompanyAdmin,
  taskForm,
  setTaskForm,
  stores,
  selectedStoreId,
  saving,
  onCreateTask,
  onCompleteTask,
}) => (
  <section className="store-spark-panel">
    <div className="store-spark-table-heading"><ClipboardList size={18} /><strong>Store tasks and Executive Painter task updates</strong></div>
    {isCompanyAdmin && (
      <form className="store-spark-task-form" onSubmit={onCreateTask}>
        <div className="store-spark-task-store">
          <span>Assigning task to</span>
          <strong>{stores.find((store) => String(store._id) === selectedStoreId)?.storeName || "Select a Store above"}</strong>
        </div>
        <label>Task title<input value={taskForm.title} onChange={(event) => setTaskForm((previous) => ({ ...previous, title: event.target.value }))} required maxLength={140} /></label>
        <label>Due date<input type="date" value={taskForm.dueDate} onChange={(event) => setTaskForm((previous) => ({ ...previous, dueDate: event.target.value }))} /></label>
        <label className="store-spark-task-description">Description<textarea value={taskForm.description} onChange={(event) => setTaskForm((previous) => ({ ...previous, description: event.target.value }))} maxLength={2000} /></label>
        <button type="submit" disabled={saving || !selectedStoreId}>{saving ? "Assigning…" : "Assign Task to Store"}</button>
      </form>
    )}
    <div className="store-spark-task-list">
      {tasks.length ? tasks.map((task) => {
        const overdue = task.status !== "COMPLETED" && task.dueDate &&
          new Date(task.dueDate) < new Date(new Date().setHours(0, 0, 0, 0));
        return (
          <article className="store-spark-task" key={task._id}>
            <div className="store-spark-task-title">
              <strong>{task.isPainterExecutiveTask ? `Painter task · ${task.title}` : task.title}</strong>
              <span className={`store-spark-status store-spark-status-${overdue ? "overdue" : task.status.toLowerCase()}`}>
                {overdue ? "Overdue" : humanize(task.status)}
              </span>
            </div>
            {task.description && <p>{task.description}</p>}
            <small>
              {task.storeId?.storeName || task.storeId?.storeCode || "Store"}
              {task.dueDate ? ` · Due ${displayDate(task.dueDate)}` : ""}
              {task.assignedBy?.name ? ` · Assigned by ${task.assignedBy.name}` : ""}
              {task.isPainterExecutiveTask && task.assignedTo?.name ? ` · Assigned to ${task.assignedTo.name}` : ""}
            </small>
            {task.status === "COMPLETED" && task.completedAt && (
              <small>Completed by {task.completedBy?.name || "Store team"} · {displayDate(task.completedAt)}</small>
            )}
            {task.status === "PENDING" && !task.isPainterExecutiveTask && (
              <button type="button" onClick={() => onCompleteTask(task)}>Mark complete</button>
            )}
          </article>
        );
      }) : <p className="store-spark-empty">{isCompanyAdmin ? "No tasks have been assigned to this Store." : "No tasks are currently assigned to this Store."}</p>}
    </div>
  </section>
);

const DailySparkClubReportPanel = ({ reports, form, setForm, saving, selectedStoreId, onSubmit }) => (
  <section className="store-spark-panel">
    <div className="store-spark-table-heading"><FileBarChart size={18} /><strong>Submit Daily Spark Club Activity Report</strong></div>
    <form className="store-spark-daily-report-form" onSubmit={onSubmit}>
      <label>Report date<input type="date" value={form.reportDate} onChange={(event) => setForm((previous) => ({ ...previous, reportDate: event.target.value }))} required /></label>
      {[
        ["registrationsContacted", "New registrations contacted"],
        ["pendingKycContacted", "Pending KYC Painters contacted"],
        ["inactivePaintersContacted", "Inactive Painters followed up"],
        ["followUpsCompleted", "Follow-ups completed"],
        ["feedbackCollected", "Feedback submissions collected"],
        ["tokenIssuesReported", "Token / cashback issues reported"],
      ].map(([field, label]) => (
        <label key={field}>{label}<input type="number" min="0" step="1" value={form[field]} onChange={(event) => setForm((previous) => ({ ...previous, [field]: event.target.value }))} /></label>
      ))}
      <label className="store-spark-report-wide">Comments / blockers<textarea value={form.notes} onChange={(event) => setForm((previous) => ({ ...previous, notes: event.target.value }))} maxLength={3000} /></label>
      <label className="store-spark-report-wide">Next-day plan<textarea value={form.nextDayPlan} onChange={(event) => setForm((previous) => ({ ...previous, nextDayPlan: event.target.value }))} maxLength={2000} /></label>
      <button type="submit" disabled={saving || !selectedStoreId}>{saving ? "Submitting…" : "Submit Daily Report"}</button>
    </form>
    <div className="store-spark-report-history">
      <h3>Submitted Reports</h3>
      {reports.length ? reports.map((report) => (
        <article className="store-spark-report-card" key={report._id}>
          <div><strong>{displayDate(report.reportDate)}</strong><small>{report.submittedBy?.name || "Store team"} · {displayDate(report.createdAt)}</small></div>
          <p>Registrations {report.registrationsContacted} · KYC {report.pendingKycContacted} · Inactive {report.inactivePaintersContacted} · Follow-ups {report.followUpsCompleted} · Feedback {report.feedbackCollected} · Token issues {report.tokenIssuesReported}</p>
          {report.notes && <p>{report.notes}</p>}
          {report.nextDayPlan && <small>Next day: {report.nextDayPlan}</small>}
        </article>
      )) : <p className="store-spark-empty">No daily Spark Club reports have been submitted for this Store.</p>}
    </div>
  </section>
);

const PainterTable = ({
  section,
  painters,
  rows,
  filteredRows,
  loading,
  search,
  setSearch,
  kycFilter,
  setKycFilter,
  followUpFilter,
  setFollowUpFilter,
  scanFilter,
  setScanFilter,
  customMin,
  setCustomMin,
  customMax,
  setCustomMax,
  openFollowUp,
}) => {
  const accountRows = painters.map((painter) => ({
    ...painter,
    painterIdLabel: painter.userId,
    kycStatus: painter.kycStatus,
  }));
  const displayedRows = section === "pending-kyc"
    ? rows.filter((painter) => painter.kycStatus === "PENDING" || painter.kycStatus === "REJECTED")
    : section === "follow-ups"
      ? rows.filter((painter) => painter.metrics?.followUpCount > 0)
      : section === "today-follow-ups"
        ? rows.filter((painter) => painter.metrics?.todayFollowUps > 0)
        : section === "upcoming-overdue"
          ? rows.filter((painter) => painter.metrics?.pendingFollowUps > 0)
          : section === "inactive"
            ? accountRows.filter((painter) => {
              const age = daysSince(painter.metrics?.lastCashScanAt);
              return age === null || age >= 30;
            })
            : ["loyalty", "tokens", "rewards", "performance"].includes(section)
              ? accountRows
              : section === "activity"
                ? [...painters].sort((a, b) => new Date(b.metrics?.lastCashScanAt || b.metrics?.lastFollowUpAt || b.registeredAt) - new Date(a.metrics?.lastCashScanAt || a.metrics?.lastFollowUpAt || a.registeredAt))
                : filteredRows;
  const showFilters = section === "painters";
  const activityColumns = section === "activity";
  const tokenColumns = section === "tokens";
  const rewardColumns = ["loyalty", "rewards"].includes(section);
  const followUpColumns = ["today-follow-ups", "upcoming-overdue"].includes(section);
  const performanceColumns = section === "performance";
  const columnCount = activityColumns ? 7 : tokenColumns ? 7 : rewardColumns ? 6 : followUpColumns ? 7 : performanceColumns ? 7 : 9;

  return (
    <section className="store-spark-panel">
      {showFilters && (
        <div className="store-spark-filters">
          <label className="store-spark-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search Painter name / mobile / ID" /></label>
          <select value={kycFilter} onChange={(event) => setKycFilter(event.target.value)} aria-label="KYC Status">
            {KYC_OPTIONS.map((status) => <option key={status} value={status}>{status === "ALL" ? "KYC Status: All" : `KYC: ${humanize(status)}`}</option>)}
          </select>
          <select value={followUpFilter} onChange={(event) => setFollowUpFilter(event.target.value)} aria-label="Follow-up Status">
            {FOLLOW_UP_OPTIONS.map((status) => <option key={status} value={status}>{status === "ALL" ? "Follow-up Status: All" : `Follow-up: ${humanize(status)}`}</option>)}
          </select>
          <select value={scanFilter} onChange={(event) => setScanFilter(event.target.value)} aria-label="Days since last cash scan">
            {SCAN_FILTERS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          {scanFilter === "CUSTOM" && (
            <div className="store-spark-custom-range">
              <input aria-label="Minimum days since scan" type="number" min="0" placeholder="Min days" value={customMin} onChange={(event) => setCustomMin(event.target.value)} />
              <input aria-label="Maximum days since scan" type="number" min="0" placeholder="Max days" value={customMax} onChange={(event) => setCustomMax(event.target.value)} />
            </div>
          )}
        </div>
      )}
      {section === "pending-kyc" && <div className="store-spark-table-heading"><ShieldCheck size={18} /><strong>Pending or rejected KYC applications</strong></div>}
      {section === "follow-ups" && <div className="store-spark-table-heading"><CalendarClock size={18} /><strong>Painters with follow-up history</strong></div>}
      {section === "loyalty" && <div className="store-spark-table-heading"><Award size={18} /><strong>Loyalty points, tier and cashback balance</strong></div>}
      {section === "today-follow-ups" && <div className="store-spark-table-heading"><Clock3 size={18} /><strong>Follow-ups recorded today</strong></div>}
      {section === "upcoming-overdue" && <div className="store-spark-table-heading"><CalendarClock size={18} /><strong>Upcoming and overdue Painter follow-ups</strong></div>}
      {section === "inactive" && <div className="store-spark-table-heading"><Activity size={18} /><strong>Painters with no cash-token scan in 30+ days</strong></div>}
      {section === "tokens" && <div className="store-spark-table-heading"><Coins size={18} /><strong>Cash and point token scan activity</strong></div>}
      {section === "rewards" && <div className="store-spark-table-heading"><Gift size={18} /><strong>Painter reward balances and tier status</strong></div>}
      {section === "performance" && <div className="store-spark-table-heading"><Activity size={18} /><strong>Store Spark Club Painter performance</strong></div>}
      {section === "activity" && <div className="store-spark-table-heading"><Activity size={18} /><strong>Recent scan, follow-up and registration activity</strong></div>}
      <div className="store-spark-table-wrap">
        <table className="store-spark-table">
          {activityColumns ? (
            <thead><tr><th>Painter Name</th><th>Mobile No.</th><th>Registration Date</th><th>Last Cash Scan</th><th>Cash Token Scans</th><th>Point Token Scans</th><th>Today's Follow-ups</th></tr></thead>
          ) : tokenColumns ? (
            <thead><tr><th>Painter Name</th><th>Mobile No.</th><th>Cash Token Scans</th><th>Point Token Scans</th><th>Last Cash Scan</th><th>Cashback Balance</th><th>Cashback Till Date</th></tr></thead>
          ) : rewardColumns ? (
            <thead><tr><th>Painter Name</th><th>Mobile No.</th><th>Loyalty Points</th><th>Tier Status</th><th>Cashback Balance</th><th>Reward Status</th></tr></thead>
          ) : followUpColumns ? (
            <thead><tr><th>Painter Name</th><th>Mobile No.</th><th>KYC</th><th>Follow-ups Today</th><th>Due Today</th><th>Pending</th><th>Overdue</th></tr></thead>
          ) : performanceColumns ? (
            <thead><tr><th>Painter Name</th><th>Mobile No.</th><th>Cash Token Scans</th><th>Point Token Scans</th><th>Loyalty Points</th><th>Follow-ups</th><th>Feedback</th></tr></thead>
          ) : (
            <thead>
              <tr>
                <th>Painter Name</th>
                <th>Mobile No.</th>
                <th>KYC Verified</th>
                <th>Channel</th>
                <th>Total Cash Points (₹)</th>
                <th>Total Loyalty Points</th>
                <th>Total Follow-ups</th>
                <th>Last Follow-up Date</th>
                <th>Cashback Till Date</th>
              </tr>
            </thead>
          )}
          <tbody>
            {loading ? (
              <tr><td className="store-spark-empty" colSpan={columnCount}>Loading Painter records…</td></tr>
            ) : displayedRows.length ? displayedRows.map((painter) => {
              const pendingApplication = String(painter._id || "").startsWith("registration-");
              const metrics = painter.metrics || {};
              const painterName = (
                <>
                  <button className="store-spark-painter-link" type="button" disabled={pendingApplication} onClick={() => openFollowUp(painter)}>{painter.name}</button>
                  <small>{painter.painterIdLabel || painter.registration?.registrationId || "-"}</small>
                </>
              );
              const mobile = painter.mobile
                ? <a href={`tel:${painter.mobile}`}>{painter.mobile}</a>
                : "-";
              if (activityColumns) {
                return (
                  <tr key={painter._id}>
                    <td>{painterName}</td>
                    <td>{mobile}</td>
                    <td>{displayDate(painter.registeredAt || painter.createdAt)}</td>
                    <td>{displayDate(metrics.lastCashScanAt)}</td>
                    <td>{formatNumber(metrics.cashTokenScans)}</td>
                    <td>{formatNumber(metrics.pointTokenScans)}</td>
                    <td>{formatNumber(metrics.todayFollowUps)}</td>
                  </tr>
                );
              }
              if (tokenColumns) {
                return (
                  <tr key={painter._id}>
                    <td>{painterName}</td><td>{mobile}</td>
                    <td>{formatNumber(metrics.cashTokenScans)}</td>
                    <td>{formatNumber(metrics.pointTokenScans)}</td>
                    <td>{displayDate(metrics.lastCashScanAt)}</td>
                    <td>{formatMoney(metrics.cashback)}</td>
                    <td>{formatMoney(metrics.cashbackEarned)}</td>
                  </tr>
                );
              }
              if (rewardColumns) {
                return (
                  <tr key={painter._id}>
                    <td>{painterName}</td><td>{mobile}</td>
                    <td>{formatNumber(metrics.points)}</td>
                    <td>{metrics.tierStatus || "-"}</td>
                    <td>{formatMoney(metrics.cashback)}</td>
                    <td>{Number(metrics.points || 0) > 0 ? "Points available" : "No points yet"}</td>
                  </tr>
                );
              }
              if (followUpColumns) {
                return (
                  <tr key={painter._id}>
                    <td>{painterName}</td><td>{mobile}</td>
                    <td><KycBadge status={painter.kycStatus} /></td>
                    <td>{formatNumber(metrics.todayFollowUps)}</td>
                    <td>{formatNumber(metrics.dueTodayFollowUps)}</td>
                    <td>{formatNumber(metrics.pendingFollowUps)}</td>
                    <td>{formatNumber(metrics.overdueFollowUps)}</td>
                  </tr>
                );
              }
              if (performanceColumns) {
                return (
                  <tr key={painter._id}>
                    <td>{painterName}</td><td>{mobile}</td>
                    <td>{formatNumber(metrics.cashTokenScans)}</td>
                    <td>{formatNumber(metrics.pointTokenScans)}</td>
                    <td>{formatNumber(metrics.points)}</td>
                    <td>{formatNumber(metrics.followUpCount)}</td>
                    <td>{formatNumber(metrics.feedbackCount)}</td>
                  </tr>
                );
              }
              return (
                <tr key={painter._id}>
                  <td>{painterName}</td>
                  <td>{mobile}</td>
                  <td><KycBadge status={painter.kycStatus} /></td>
                  <td>Store</td>
                  <td>{formatMoney(metrics.cashback)}</td>
                  <td>{formatNumber(metrics.points)}</td>
                  <td>{formatNumber(metrics.followUpCount)}</td>
                  <td>{displayDate(metrics.lastFollowUpAt)}</td>
                  <td>{formatMoney(metrics.cashbackEarned)}</td>
                </tr>
              );
            }) : (
              <tr><td className="store-spark-empty" colSpan={columnCount}>No Painter records found for this filter.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const KycBadge = ({ status }) => {
  const label = status === "VERIFIED" ? "Yes" : status === "REJECTED" ? "Rejected" : "Pending";
  return <span className={`store-spark-kyc store-spark-kyc-${String(status || "PENDING").toLowerCase()}`}>{label}</span>;
};

const FeedbackList = ({ feedback, loading }) => (
  <section className="store-spark-panel">
    <div className="store-spark-table-heading"><MessageSquare size={18} /><strong>Painter Voice and Feedback submissions</strong></div>
    <div className="store-spark-feedback-list">
      {loading ? <p className="store-spark-empty">Loading feedback…</p> : feedback.length ? feedback.map((item) => (
        <article className="store-spark-feedback" key={`${item.submissionType}-${item._id}`}>
          <div><strong>{item.title || item.feedbackType || item.submissionType}</strong><span>{item.painter?.name} · {item.painter?.userId} · {displayDate(item.createdAt)}</span></div>
          <span className="store-spark-status">{humanize(item.status)}</span>
          {item.description && <p>{item.description}</p>}
          {item.attachments?.map((url) => <a key={url} href={url} target="_blank" rel="noreferrer">View attachment</a>)}
          {item.images?.map((url) => <a key={url} href={url} target="_blank" rel="noreferrer">View Painter image</a>)}
          {item.video && <a href={item.video} target="_blank" rel="noreferrer">View Painter video</a>}
        </article>
      )) : <p className="store-spark-empty">No feedback submissions have been received.</p>}
    </div>
  </section>
);

const FollowUpDetail = ({ painter, history, form, setForm, saving, onSubmit, onStatusChange, onBack }) => (
  <section className="store-spark-panel store-spark-followup-detail">
    <div className="store-spark-detail-header">
      <button type="button" className="store-spark-back" onClick={onBack}>← Back to Painters</button>
      <h2>{painter.name}</h2>
      <p>{painter.userId} · {painter.mobile} · {painter.registrationSource?.name}</p>
    </div>
    <div className="store-spark-followup-layout">
      <form className="store-spark-form store-spark-followup-form" onSubmit={onSubmit}>
        <h3>Record Painter Follow-up</h3>
        <label>Follow-up purpose<input value={form.purpose} onChange={(event) => setForm((previous) => ({ ...previous, purpose: event.target.value }))} maxLength={120} required /></label>
        <label>Contact method<select value={form.contactMethod} onChange={(event) => setForm((previous) => ({ ...previous, contactMethod: event.target.value }))} required><option value="PHONE">Phone</option><option value="WHATSAPP">WhatsApp</option><option value="IN_PERSON">In person</option><option value="VIDEO">Video call</option><option value="OTHER">Other</option></select></label>
        <label>Contact status<select value={form.contactStatus} onChange={(event) => setForm((previous) => ({ ...previous, contactStatus: event.target.value }))} required><option value="CONTACTED">Contacted</option><option value="NO_ANSWER">No answer</option><option value="UNREACHABLE">Unreachable</option><option value="RESCHEDULED">Rescheduled</option></select></label>
        <label>Painter response / feedback<textarea value={form.response} onChange={(event) => setForm((previous) => ({ ...previous, response: event.target.value }))} required maxLength={1000} /></label>
        <label>Comment / follow-up notes<textarea value={form.note} onChange={(event) => setForm((previous) => ({ ...previous, note: event.target.value }))} required maxLength={2000} /></label>
        <label>Next action<textarea value={form.nextAction} onChange={(event) => setForm((previous) => ({ ...previous, nextAction: event.target.value }))} required maxLength={1000} /></label>
        <label>Follow-up date & time<input type="text" value="Set automatically when saved" readOnly /></label>
        <label>Next follow-up date<input type="date" value={form.nextFollowUpDate} onChange={(event) => setForm((previous) => ({ ...previous, nextFollowUpDate: event.target.value }))} required={form.status === "PENDING"} /></label>
        <label>Task completion status<select value={form.status} onChange={(event) => setForm((previous) => ({ ...previous, status: event.target.value }))} required><option value="PENDING">Pending</option><option value="COMPLETED">Completed</option></select></label>
        <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save Follow-up"}</button>
      </form>
      <div className="store-spark-history">
        <h3>Permanent Follow-up History <span>{history.length}</span></h3>
        {history.length ? history.map((item) => {
          const overdue = item.status === "PENDING" && new Date(item.nextFollowUpDate || item.followUpDate) < new Date(new Date().setHours(0, 0, 0, 0));
          const label = overdue ? "OVERDUE" : item.status;
          return (
            <article className="store-spark-history-item" key={item._id}>
              <div><strong>{displayDate(item.followUpDate)}</strong><span className={`store-spark-status store-spark-status-${label.toLowerCase()}`}>{humanize(label)}</span></div>
              <strong>{item.purpose} · {item.contactMethod} · {item.contactStatus}</strong>
              {item.response && <p>Painter response: {item.response}</p>}
              <p>{item.note}</p>
              {item.nextAction && <p>Next action: {item.nextAction}</p>}
              <small>{item.actor?.name || "Store Team"} · {humanize(item.actorRole)}</small>
              {item.nextFollowUpDate && <small>Next follow-up: {displayDate(item.nextFollowUpDate)}</small>}
              {item.statusHistory?.map((change, index) => (
                <small key={`${change.changedAt}-${index}`}>
                  Status changed to {humanize(change.status)} · {displayDate(change.changedAt)}
                </small>
              ))}
              {item.status === "PENDING" && <button type="button" onClick={() => onStatusChange(item, "COMPLETED")}>Mark completed</button>}
              {item.status === "COMPLETED" && <button type="button" onClick={() => onStatusChange(item, "PENDING")}>Reopen</button>}
            </article>
          );
        }) : <p className="store-spark-empty">No follow-ups recorded yet.</p>}
      </div>
    </div>
  </section>
);

export default StoreSparkClubManagement;
