import { createElement, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Activity, ArrowLeft, CalendarClock, ClipboardList, Coins, Gift, Plus, RefreshCw, RotateCcw, Search, UserPlus, Users, X } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { API_BASE_URL } from "../../config/api";
import "../../css/superadmin/painterCRM.css";

const API_URL = `${API_BASE_URL}/api/painter-crm`;
const SOURCE_TYPES = [
  ["UNKNOWN", "Unassigned"],
  ["COMPANY_ADMIN", "Company Admin"],
  ["STORE", "Store"],
  ["DEALER", "Dealer"],
  ["FRANCHISE", "Franchise"],
  ["SALES_EXECUTIVE", "Sales Executive"],
  ["CAPTAIN", "Captain"],
];
const PRIMARY_CHANNEL_TYPES = [
  ["STORE", "Store"],
  ["DEALER", "Dealer"],
  ["FRANCHISE", "Franchise"],
  ["SALES_EXECUTIVE", "Sales Executive"],
];

const getToken = () => localStorage.getItem("token") || localStorage.getItem("authToken") || "";
const authHeaders = () => ({ Authorization: `Bearer ${getToken()}` });
const displayDate = (date) => date ? new Date(date).toLocaleString("en-IN") : "-";
const formatNumber = (value) => Number(value || 0).toLocaleString("en-IN");
const formatMoney = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const sourceLabel = (type) => SOURCE_TYPES.find(([value]) => value === type)?.[1] || type || "Unassigned";
const channelKey = (source = {}) => source.referenceId
  ? `${source.type || "UNKNOWN"}:${source.referenceId}`
  : source.name
    ? `${source.type || "UNKNOWN"}:${source.name}`
    : source.type || "UNKNOWN";
const localDate = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const daysSinceDate = (date, asOfDate) => {
  if (!date) return null;
  const scanned = new Date(date);
  const asOf = new Date(`${asOfDate}T00:00:00`);
  if (Number.isNaN(scanned.getTime()) || Number.isNaN(asOf.getTime()) || scanned > new Date(`${asOfDate}T23:59:59`)) return null;
  scanned.setHours(0, 0, 0, 0);
  return Math.floor((asOf.getTime() - scanned.getTime()) / 86400000);
};
const KYC_LABELS = {
  VERIFIED: "Verified",
  PENDING: "Pending",
  REJECTED: "Rejected",
  CORRECTION_REQUIRED: "Correction Required",
};
const DETAIL_TABS = [
  ["overview", "Overview"],
  ["add-follow-up", "Add Follow-up"],
  ["follow-ups", "Follow-up History"],
  ["cash-tokens", "Cash Token History"],
  ["loyalty", "Loyalty Point History"],
  ["cashback", "Cashback History"],
  ["tier", "Tier & Rewards"],
  ["kyc", "KYC Status"],
  ["tasks", "Assigned Tasks"],
  ["feedback", "Voice of Painter"],
];

const PainterCRM = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const routePainterId = searchParams.get("painterId");
  const lastAutoOpenedPainter = useRef("");
  const [user] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch (error) {
      console.error("Could not read Painter CRM user:", error);
      return {};
    }
  });
  const role = String(user.role || "").toUpperCase();
  const canAssignSources = ["SUPER_ADMIN", "DIRECTOR"].includes(role);
  const pageTitle = role === "SALES_EXECUTIVE" ? "My Assigned Painters" : "Centralized Registered Painters";
  const [painters, setPainters] = useState([]);
  const [summary, setSummary] = useState({ painters: 0, validScans: 0, points: 0, cashback: 0, followUps: 0, bySource: {} });
  const [sourceOptions, setSourceOptions] = useState({ stores: [], franchiseStores: [], dealers: [], salesExecutives: [] });
  const [assignments, setAssignments] = useState([]);
  const [showAssignments, setShowAssignments] = useState(false);
  const [assignmentForm, setAssignmentForm] = useState({
    assignmentType: "PERMANENT_PAINTER",
    assignedTo: "",
    painterIds: [],
    painterId: "",
    channelType: "STORE",
    channelId: "",
    taskType: "",
    priority: "NORMAL",
    dueDate: "",
    instructions: "",
  });
  const [assignmentSaving, setAssignmentSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [channelTypeFilter, setChannelTypeFilter] = useState("ALL");
  const [channelSearch, setChannelSearch] = useState("");
  const [channelOutletFilter, setChannelOutletFilter] = useState("ALL");
  const [showMappedPainters, setShowMappedPainters] = useState(false);
  const [kycFilter, setKycFilter] = useState("ALL");
  const [tierFilter, setTierFilter] = useState("ALL");
  const [scanFilter, setScanFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("NAME_ASC");
  const [asOfDate, setAsOfDate] = useState(localDate);
  const [customScanRange, setCustomScanRange] = useState({ min: "", max: "" });
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sourceForm, setSourceForm] = useState({ type: "UNKNOWN", referenceId: "", name: "" });
  const [followUpForm, setFollowUpForm] = useState({
    purpose: "",
    contactMethod: "PHONE",
    contactStatus: "CONTACTED",
    response: "",
    note: "",
    nextAction: "",
    status: "PENDING",
    nextFollowUpDate: "",
  });

  const request = useCallback(async (url, options = {}) => {
    const response = await fetch(url, {
      ...options,
      headers: { ...authHeaders(), ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers },
    });
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.toLowerCase().includes("application/json")) {
      await response.text();
      if (response.status === 404) {
        throw new Error("Painter CRM API endpoint not found. Deploy the latest backend before using Executive Assignments.");
      }
      throw new Error(`Painter CRM server returned a non-JSON response (HTTP ${response.status}).`);
    }
    let result;
    try {
      result = await response.json();
    } catch {
      throw new Error(`Painter CRM server returned invalid JSON (HTTP ${response.status}).`);
    }
    if (!response.ok) throw new Error(result.message || "Request failed");
    return result;
  }, []);

  const loadPainters = useCallback(async () => {
    setLoading(true);
    try {
      const result = await request(API_URL);
      setPainters(result.painters || []);
      setSummary(result.summary || {});
    } catch (error) {
      toast.error(error.message || "Could not load Painter CRM.");
    } finally {
      setLoading(false);
    }
  }, [request]);

  const loadAssignments = useCallback(async () => {
    if (!canAssignSources) return;
    const result = await request(`${API_URL}/assignments`);
    setAssignments(result.assignments || []);
  }, [canAssignSources, request]);

  useEffect(() => {
    loadPainters();
    Promise.all([
      canAssignSources ? loadAssignments() : Promise.resolve(),
      request(`${API_URL}/sources`),
    ])
      .then(([, result]) => setSourceOptions({
        stores: result.stores || [],
        franchiseStores: result.franchiseStores || [],
        dealers: result.dealers || [],
        salesExecutives: result.salesExecutives || [],
      }))
      .catch((error) => toast.error(error.message || "Could not load Painter CRM channel options."));
  }, [canAssignSources, loadAssignments, loadPainters, request]);

  const visiblePainters = useMemo(() => {
    const query = search.trim().toLowerCase();
    const outletQuery = channelSearch.trim().toLowerCase();
    const filteredPainters = painters.filter((painter) => {
      const source = painter.registrationSource || {};
      const matchesChannelType = channelTypeFilter === "ALL" || source.type === channelTypeFilter;
      const matchesChannelName = !outletQuery || String(source.name || "").toLowerCase().includes(outletQuery);
      const matchesChannelOutlet = channelOutletFilter === "ALL" || channelKey(source) === channelOutletFilter;
      const isMapped = source.type && source.type !== "UNKNOWN" &&
        Boolean(source.referenceId || source.name);
      const matchesMapped = !showMappedPainters || isMapped;
      const matchesSearch = !query || [
        painter.userId,
        painter.name,
        painter.mobile,
        painter.email,
        painter.city,
        painter.registrationSource?.name,
      ].some((value) => String(value || "").toLowerCase().includes(query));
      const matchesKyc = kycFilter === "ALL" || painter.kycStatus === kycFilter;
      const painterTier = painter.metrics?.tierStatus || "-";
      const matchesTier = tierFilter === "ALL" ||
        (tierFilter === "NO_TIER" ? painterTier === "-" : painterTier === tierFilter);
      const cashDays = daysSinceDate(painter.metrics?.lastCashScanAt, asOfDate);
      const matchesScan = scanFilter === "ALL"
        ? true
        : scanFilter === "NEVER"
          ? !painter.metrics?.lastCashScanAt
          : scanFilter === "CUSTOM"
            ? Boolean(painter.metrics?.lastCashScanAt) && cashDays !== null &&
              (customScanRange.min === "" || cashDays >= Number(customScanRange.min)) &&
              (customScanRange.max === "" || cashDays <= Number(customScanRange.max))
            : Boolean(painter.metrics?.lastCashScanAt) && cashDays !== null && cashDays >= Number(scanFilter);
      return matchesChannelType && matchesChannelName && matchesChannelOutlet &&
        matchesMapped && matchesSearch && matchesKyc && matchesTier && matchesScan;
    });
    return filteredPainters.sort((left, right) => {
      if (sortBy === "NAME_DESC") return String(right.name || "").localeCompare(String(left.name || ""));
      if (sortBy === "LOYALTY_DESC") return Number(right.metrics?.points || 0) - Number(left.metrics?.points || 0);
      if (sortBy === "CASHBACK_DESC") return Number(right.metrics?.cashbackEarned || 0) - Number(left.metrics?.cashbackEarned || 0);
      if (sortBy === "CASH_SCAN_NEWEST" || sortBy === "CASH_SCAN_OLDEST") {
        const timeDifference = new Date(right.metrics?.lastCashScanAt || 0) - new Date(left.metrics?.lastCashScanAt || 0);
        return sortBy === "CASH_SCAN_NEWEST" ? timeDifference : -timeDifference;
      }
      return String(left.name || "").localeCompare(String(right.name || ""));
    });
  }, [
    painters,
    search,
    channelTypeFilter,
    channelSearch,
    channelOutletFilter,
    showMappedPainters,
    kycFilter,
    tierFilter,
    scanFilter,
    asOfDate,
    customScanRange,
    sortBy,
  ]);

  const channelOptions = useMemo(() => {
    const channels = new Map();
    const addChannel = (type, referenceId, name) => {
      if (!name) return;
      const source = { type, referenceId: referenceId || "", name };
      const key = channelKey(source);
      if (!channels.has(key)) {
        channels.set(key, {
          key,
          type,
          name,
          label: `${sourceLabel(type)} · ${name}`,
        });
      }
    };
    sourceOptions.stores
      .filter((store) => store.ownershipType !== "FRANCHISE_OWNED")
      .forEach((store) => addChannel("STORE", String(store._id), `${store.storeName}${store.storeCode ? ` · ${store.storeCode}` : ""}`));
    sourceOptions.franchiseStores.forEach((store) =>
      addChannel("FRANCHISE", String(store._id), `${store.storeName}${store.storeCode ? ` · ${store.storeCode}` : ""}`)
    );
    sourceOptions.dealers.forEach((dealer) =>
      addChannel("DEALER", String(dealer._id), `${dealer.name}${dealer.userId ? ` · ${dealer.userId}` : ""}`)
    );
    sourceOptions.salesExecutives.forEach((executive) =>
      addChannel("SALES_EXECUTIVE", String(executive._id), `${executive.name}${executive.userId ? ` · ${executive.userId}` : ""}`)
    );
    painters.forEach((painter) => {
      const source = painter.registrationSource || {};
      addChannel(source.type, source.referenceId, source.name);
    });
    return [...channels.values()].sort((left, right) => left.label.localeCompare(right.label));
  }, [painters, sourceOptions]);

  const filteredChannelOptions = useMemo(() => {
    const query = channelSearch.trim().toLowerCase();
    return channelOptions.filter((channel) =>
      (channelTypeFilter === "ALL" || channel.type === channelTypeFilter) &&
      (!query || channel.name.toLowerCase().includes(query))
    );
  }, [channelOptions, channelSearch, channelTypeFilter]);

  const tierOptions = useMemo(() => [...new Set(
    painters.map((painter) => painter.metrics?.tierStatus).filter((tier) => tier && tier !== "-")
  )].sort((left, right) => left.localeCompare(right)), [painters]);

  const listCounts = useMemo(() => ({
    pendingKyc: painters.filter((painter) => ["PENDING", "NOT_SUBMITTED", "CORRECTION_REQUIRED"].includes(painter.kycStatus)).length,
    inactiveCashScan: painters.filter((painter) => {
      const days = daysSinceDate(painter.metrics?.lastCashScanAt, asOfDate);
      return Boolean(painter.metrics?.lastCashScanAt) && days !== null && days >= 30;
    }).length,
    neverCashScanned: painters.filter((painter) => !painter.metrics?.lastCashScanAt).length,
  }), [painters, asOfDate]);

  const resetFilters = () => {
    setSearch("");
    setChannelTypeFilter("ALL");
    setChannelSearch("");
    setChannelOutletFilter("ALL");
    setShowMappedPainters(false);
    setKycFilter("ALL");
    setTierFilter("ALL");
    setScanFilter("ALL");
    setSortBy("NAME_ASC");
    setCustomScanRange({ min: "", max: "" });
    setAsOfDate(localDate());
  };

  const loadPainter360 = useCallback(async (painterId) => {
    setDetailLoading(true);
    try {
      const result = await request(`${API_URL}/${painterId}/360`);
      setDetail(result);
    } catch (error) {
      setDetail(null);
      toast.error(error.message || "Could not load Painter profile.");
    } finally {
      setDetailLoading(false);
    }
  }, [request]);

  const openPainter = useCallback((painter) => {
    lastAutoOpenedPainter.current = String(painter._id);
    setSelected(painter);
    setDetail(null);
    setActiveTab("overview");
    if (routePainterId !== String(painter._id)) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set("painterId", painter._id);
      setSearchParams(nextParams);
    }
    setSourceForm({
      type: painter.registrationSource?.type || "UNKNOWN",
      referenceId: painter.registrationSource?.referenceId || "",
      name: painter.registrationSource?.name || "",
    });
    setFollowUpForm({
      purpose: "",
      contactMethod: "PHONE",
      contactStatus: "CONTACTED",
      response: "",
      note: "",
      nextAction: "",
      status: "PENDING",
      nextFollowUpDate: "",
    });
    loadPainter360(painter._id);
  }, [loadPainter360, routePainterId, searchParams, setSearchParams]);

  useEffect(() => {
    if (!routePainterId) {
      lastAutoOpenedPainter.current = "";
      return;
    }
    if (!routePainterId || routePainterId === lastAutoOpenedPainter.current) return;
    const painter = painters.find((item) => String(item._id) === routePainterId);
    if (!painter) return;
    lastAutoOpenedPainter.current = routePainterId;
    openPainter(painter);
  }, [openPainter, painters, routePainterId]);

  const closePainter = () => {
    setSelected(null);
    setDetail(null);
    setSearchParams((previous) => {
      const nextParams = new URLSearchParams(previous);
      nextParams.delete("painterId");
      return nextParams;
    });
  };

  const saveSource = async (event) => {
    event.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await request(`${API_URL}/${selected._id}/source`, {
        method: "PATCH",
        body: JSON.stringify(sourceForm),
      });
      toast.success("Painter source updated.");
      setSelected((previous) => ({
        ...previous,
        registrationSource: { ...sourceForm },
      }));
      setDetail((previous) => previous ? ({
        ...previous,
        profile: { ...previous.profile, channel: { ...sourceForm } },
      }) : previous);
      await loadPainters();
    } catch (error) {
      toast.error(error.message || "Could not update Painter source.");
    } finally {
      setSaving(false);
    }
  };

  const addFollowUp = async (event) => {
    event.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await request(`${API_URL}/${selected._id}/follow-ups`, {
        method: "POST",
        body: JSON.stringify(followUpForm),
      });
      toast.success("Follow-up saved to permanent history.");
      setFollowUpForm({
        purpose: "",
        contactMethod: "PHONE",
        contactStatus: "CONTACTED",
        response: "",
        note: "",
        nextAction: "",
        status: "PENDING",
        nextFollowUpDate: "",
      });
      await Promise.all([loadPainter360(selected._id), loadPainters()]);
    } catch (error) {
      toast.error(error.message || "Could not save follow-up.");
    } finally {
      setSaving(false);
    }
  };

  const saveAssignment = async (event) => {
    event.preventDefault();
    setAssignmentSaving(true);
    try {
      await request(`${API_URL}/assignments`, {
        method: "POST",
        body: JSON.stringify(assignmentForm),
      });
      toast.success("Painter assignment created.");
      setAssignmentForm((previous) => ({
        ...previous,
        painterIds: [],
        painterId: "",
        channelId: "",
        taskType: "",
        dueDate: "",
        instructions: "",
      }));
      await loadAssignments();
    } catch (error) {
      toast.error(error.message || "Could not create Painter assignment.");
    } finally {
      setAssignmentSaving(false);
    }
  };

  const updateTask = async (task, status, completionNote = "") => {
    if (!selected) return;
    setSaving(true);
    try {
      if (task.recordType === "ASSIGNMENT") {
        await request(`${API_URL}/assignments/${task._id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status, completionNote }),
        });
      } else {
        await request(`${API_URL}/${selected._id}/follow-ups/${task._id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        });
      }
      await Promise.all([loadPainter360(selected._id), loadPainters()]);
      toast.success(task.recordType === "ASSIGNMENT" ? "Task completion shared with the Store." : "Follow-up status updated.");
    } catch (error) {
      toast.error(error.message || "Could not update task.");
    } finally {
      setSaving(false);
    }
  };

  const sourceChoices = sourceForm.type === "STORE"
    ? sourceOptions.stores.map((item) => ({ id: item._id, label: `${item.storeName} (${item.storeCode})` }))
    : sourceForm.type === "DEALER"
      ? sourceOptions.dealers.map((item) => ({ id: item._id, label: `${item.name} (${item.userId})` }))
      : sourceForm.type === "SALES_EXECUTIVE"
        ? sourceOptions.salesExecutives.map((item) => ({ id: item._id, label: `${item.name} (${item.userId})` }))
        : sourceForm.type === "FRANCHISE"
          ? sourceOptions.franchiseStores.map((item) => ({ id: item._id, label: `${item.storeName} (${item.storeCode})` }))
        : [];

  const setSourceReference = (referenceId) => {
    const selectedOption = sourceChoices.find((item) => item.id === referenceId);
    setSourceForm((previous) => ({
      ...previous,
      referenceId,
      name: selectedOption?.label || previous.name,
    }));
  };

  const assignmentChannels = assignmentForm.channelType === "DEALER"
    ? sourceOptions.dealers.map((item) => ({ id: item._id, label: `${item.name} (${item.userId})` }))
    : assignmentForm.channelType === "FRANCHISE"
      ? sourceOptions.franchiseStores.map((item) => ({ id: item._id, label: `${item.storeName} (${item.storeCode})` }))
      : sourceOptions.stores
        .filter((item) => item.ownershipType === "COMPANY_OWNED")
        .map((item) => ({ id: item._id, label: `${item.storeName} (${item.storeCode})` }));
  const nextFollowUp = (detail?.followUps || [])
    .filter((item) => item.status === "PENDING")
    .sort((left, right) => new Date(left.nextFollowUpDate || left.followUpDate) - new Date(right.nextFollowUpDate || right.followUpDate))[0];
  const latestFollowUp = detail?.followUps?.[0] || null;
  const rewardCashEarned = (detail?.tier?.rewards || [])
    .reduce((total, transaction) => total + Number(transaction.cashAmount || 0), 0);
  const profileName = detail?.profile?.name || selected?.name || "Painter";
  const profileChannel = detail?.profile?.channel || selected?.registrationSource || {};
  const profileInitials = profileName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <main className="painter-crm-page">
      <header className="painter-crm-header">
        <div>
          <p className="painter-crm-eyebrow">CENTRALIZED PAINTER MANAGEMENT</p>
          <h1>{pageTitle}</h1>
          <p>Spark Club Management / Painter Master · Authorized Painter activity, profile and shared follow-up history.</p>
        </div>
        <div className="painter-crm-header-actions">
          {canAssignSources && (
            <button type="button" className="painter-crm-refresh" onClick={() => setShowAssignments(true)}>
              <UserPlus size={17} /> Assign Sales Executive
            </button>
          )}
          <button type="button" className="painter-crm-refresh" onClick={loadPainters} disabled={loading}>
            <RefreshCw size={17} className={loading ? "painter-crm-spinning" : ""} /> Refresh
          </button>
        </div>
      </header>

      <section className="painter-crm-summary" aria-label="Registered Painter activity summary">
        <SummaryCard icon={Users} label="Total Painters" value={formatNumber(painters.length)} />
        <SummaryCard icon={Activity} label="Pending KYC" value={formatNumber(listCounts.pendingKyc)} />
        <SummaryCard icon={CalendarClock} label="No Cash Scan for 30+ Days" value={formatNumber(listCounts.inactiveCashScan)} />
        <SummaryCard icon={Coins} label="Never Cash Scanned" value={formatNumber(listCounts.neverCashScanned)} />
      </section>
      {canAssignSources && (
        <div className="painter-crm-source-summary" aria-label="Painter count by registration source">
          <strong>Painter registrations by source</strong>
          {SOURCE_TYPES.filter(([type]) => type !== "UNKNOWN").map(([type, label]) => (
            <span key={type}>{label}: <b>{formatNumber(summary.bySource?.[type])}</b></span>
          ))}
        </div>
      )}

      <section className="painter-crm-panel">
        <div className="painter-crm-filter-heading">
          <div><Search size={17} /><strong>Smart Filters</strong></div>
          <span>{formatNumber(visiblePainters.length)} Painters found</span>
        </div>
        <section className="painter-crm-channel-filter" aria-label="Filter by channel">
          <header>
            <strong>Filter by Channel</strong>
            <button type="button" onClick={() => {
              setChannelTypeFilter("ALL");
              setChannelSearch("");
              setChannelOutletFilter("ALL");
            }}>All Channels</button>
          </header>
          <div className="painter-crm-channel-cards">
            {PRIMARY_CHANNEL_TYPES.map(([type, label]) => (
              <button
                type="button"
                key={type}
                className={channelTypeFilter === type ? "active" : ""}
                aria-pressed={channelTypeFilter === type}
                onClick={() => {
                  setChannelTypeFilter(type);
                  setChannelOutletFilter("ALL");
                  setChannelSearch("");
                }}
              >
                <strong>{label}</strong>
                <span aria-hidden="true">↓</span>
                <span><Search size={14} /> Search {label} Name</span>
                <span aria-hidden="true">↓</span>
                <span>Select Specific Outlet</span>
              </button>
            ))}
          </div>
          <div className="painter-crm-channel-selectors">
            <label className="painter-crm-channel-name-search">
              <span><Search size={15} />{channelTypeFilter === "ALL"
                ? "Search Channel Name"
                : `Search ${sourceLabel(channelTypeFilter)} Name`}</span>
              <input
                value={channelSearch}
                onChange={(event) => setChannelSearch(event.target.value)}
                placeholder="Type an outlet name"
              />
            </label>
            <label className="painter-crm-filter-label">
              <span><Search size={15} /> Select Specific Outlet</span>
              <select value={channelOutletFilter} onChange={(event) => setChannelOutletFilter(event.target.value)}>
                <option value="ALL">{channelTypeFilter === "ALL"
                  ? "All channels"
                  : `All ${sourceLabel(channelTypeFilter)} outlets`}</option>
                {filteredChannelOptions.map((channel) => (
                  <option key={channel.key} value={channel.key}>{channel.label}</option>
                ))}
              </select>
            </label>
            <label className="painter-crm-mapped-toggle">
              <input type="checkbox" checked={showMappedPainters} onChange={(event) => setShowMappedPainters(event.target.checked)} />
              <span>
                <strong>Show Only Mapped Painters</strong>
                <small>Apply remaining filters to the selected painters</small>
              </span>
            </label>
          </div>
        </section>
        <div className="painter-crm-toolbar painter-crm-smart-toolbar">
          <label className="painter-crm-filter-label">As of date
            <input type="date" value={asOfDate} onChange={(event) => setAsOfDate(event.target.value)} />
          </label>
          <label className="painter-crm-filter-label">Days Since Last Cash Token Scan
            <select value={scanFilter} onChange={(event) => setScanFilter(event.target.value)}>
              <option value="ALL">All scan activity</option>
              <option value="15">15 Days or More</option>
              <option value="30">30 Days or More</option>
              <option value="60">60 Days or More</option>
              <option value="NEVER">Never Scanned</option>
              <option value="CUSTOM">Custom Days Range</option>
            </select>
          </label>
          <label className="painter-crm-filter-label">KYC Status
            <select value={kycFilter} onChange={(event) => setKycFilter(event.target.value)}>
              <option value="ALL">All</option>
              <option value="VERIFIED">Verified</option>
              <option value="PENDING">Pending</option>
              <option value="CORRECTION_REQUIRED">Correction required</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </label>
          <label className="painter-crm-filter-label">Tier
            <select value={tierFilter} onChange={(event) => setTierFilter(event.target.value)}>
              <option value="ALL">All tiers</option>
              {tierOptions.map((tier) => <option key={tier} value={tier}>{tier}</option>)}
              {painters.some((painter) => !painter.metrics?.tierStatus || painter.metrics.tierStatus === "-") && (
                <option value="NO_TIER">No Tier</option>
              )}
            </select>
          </label>
          <label className="painter-crm-filter-label">Sort By
            <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
              <option value="NAME_ASC">Painter Name – A to Z</option>
              <option value="NAME_DESC">Painter Name – Z to A</option>
              <option value="CASH_SCAN_NEWEST">Latest Cash Scan</option>
              <option value="CASH_SCAN_OLDEST">Oldest Cash Scan</option>
              <option value="LOYALTY_DESC">Highest Loyalty Points</option>
              <option value="CASHBACK_DESC">Highest Cashback Earned</option>
            </select>
          </label>
          <label className="painter-crm-search painter-crm-filter-search">
            <Search size={18} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Painter Name / Mobile Number / ID / Channel" />
          </label>
          {scanFilter === "CUSTOM" && (
            <div className="painter-crm-custom-range">
              <label>From days<input type="number" min="0" value={customScanRange.min} onChange={(event) => setCustomScanRange((old) => ({ ...old, min: event.target.value }))} /></label>
              <label>To days<input type="number" min="0" value={customScanRange.max} onChange={(event) => setCustomScanRange((old) => ({ ...old, max: event.target.value }))} /></label>
            </div>
          )}
          <button type="button" className="painter-crm-reset" onClick={resetFilters}><RotateCcw size={15} /> Reset</button>
        </div>

        <div className="painter-crm-table-wrap">
          <table className="painter-crm-table">
            <thead>
              <tr>
                <th>Sr. No.</th>
                <th>Painter Name / Mobile / KYC</th>
                <th>Channel</th>
                <th>Total Cash Points</th>
                <th>Total Loyalty Points</th>
                <th>Till Date Cashback Amount (₹)</th>
                <th>Total Follow-ups (Till Date)</th>
                <th>Follow-up Days + Last Follow-up Date</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="8" className="painter-crm-empty">Loading Painter records…</td></tr>
              ) : visiblePainters.length ? visiblePainters.map((painter, index) => (
                <tr key={painter._id}>
                  <td data-label="Sr. No.">{index + 1}</td>
                  <td data-label="Painter">
                    <button type="button" className="painter-crm-name" onClick={() => openPainter(painter)}>{painter.name}</button>
                    <span>{painter.mobile} · {painter.userId}</span>
                    <KycBadge status={painter.kycStatus} />
                  </td>
                  <td data-label="Channel">
                    <strong>{sourceLabel(painter.registrationSource?.type)}</strong>
                    <span>{painter.registrationSource?.name || "Source not assigned"}</span>
                  </td>
                  <td data-label="Cash Points">{formatNumber(painter.metrics.cashPoints)}</td>
                  <td data-label="Loyalty Points">{formatNumber(painter.metrics.points)}</td>
                  <td data-label="Cashback">{formatMoney(painter.metrics.cashbackEarned)}</td>
                  <td data-label="Follow-ups">{formatNumber(painter.metrics.followUpCount)}</td>
                  <td data-label="Last Follow-up"><ScanAgeCell date={painter.metrics.lastFollowUpAt} asOfDate={asOfDate} /></td>
                </tr>
              )) : (
                <tr><td colSpan="8" className="painter-crm-empty">No painters match this search or source.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showAssignments && canAssignSources && (
        <div className="painter-crm-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setShowAssignments(false)}>
          <section className="painter-crm-modal painter-crm-assignment-modal" role="dialog" aria-modal="true" aria-labelledby="painter-crm-assignment-title">
            <header className="painter-crm-modal-header">
              <div>
                <span>Company Admin · Executive ownership is separate from Painter channel</span>
                <h2 id="painter-crm-assignment-title">Painter Assignment & Tasks</h2>
              </div>
              <button type="button" className="painter-crm-icon-button" onClick={() => setShowAssignments(false)} aria-label="Close assignments"><X size={20} /></button>
            </header>
            <form className="painter-crm-form" onSubmit={saveAssignment}>
              <h3><ClipboardList size={17} /> Create assignment</h3>
              <div className="painter-crm-form-grid">
                <label>Assignment type
                  <select value={assignmentForm.assignmentType} onChange={(event) => setAssignmentForm((previous) => ({
                    ...previous,
                    assignmentType: event.target.value,
                    painterIds: [],
                    painterId: "",
                    channelId: "",
                  }))}>
                    <option value="PERMANENT_PAINTER">Permanent Painter Assignment</option>
                    <option value="CHANNEL">Store / Dealer / Franchise Assignment</option>
                    <option value="SPECIFIC_TASK">Specific Painter Task</option>
                  </select>
                </label>
                <label>Sales Executive
                  <select value={assignmentForm.assignedTo} onChange={(event) => setAssignmentForm((previous) => ({ ...previous, assignedTo: event.target.value }))} required>
                    <option value="">Select Sales Executive</option>
                    {sourceOptions.salesExecutives.map((executive) => <option key={executive._id} value={executive._id}>{executive.name} ({executive.userId})</option>)}
                  </select>
                </label>
              </div>
              {assignmentForm.assignmentType === "PERMANENT_PAINTER" && (
                <label>Painters (select one or more)
                  <select multiple size="7" value={assignmentForm.painterIds} onChange={(event) => setAssignmentForm((previous) => ({
                    ...previous,
                    painterIds: Array.from(event.target.selectedOptions, (option) => option.value),
                  }))} required>
                    {painters.map((painter) => <option key={painter._id} value={painter._id}>{painter.name} · {painter.userId} · {painter.mobile}</option>)}
                  </select>
                </label>
              )}
              {assignmentForm.assignmentType === "CHANNEL" && (
                <div className="painter-crm-form-grid">
                  <label>Channel type
                    <select value={assignmentForm.channelType} onChange={(event) => setAssignmentForm((previous) => ({ ...previous, channelType: event.target.value, channelId: "" }))}>
                      <option value="STORE">Company-owned Store</option>
                      <option value="DEALER">Dealer</option>
                      <option value="FRANCHISE">Franchise</option>
                    </select>
                  </label>
                  <label>Channel
                    <select value={assignmentForm.channelId} onChange={(event) => setAssignmentForm((previous) => ({ ...previous, channelId: event.target.value }))} required>
                      <option value="">Select {assignmentForm.channelType.toLowerCase()}</option>
                      {assignmentChannels.map((channel) => <option key={channel.id} value={channel.id}>{channel.label}</option>)}
                    </select>
                  </label>
                </div>
              )}
              {assignmentForm.assignmentType === "SPECIFIC_TASK" && (
                <>
                  <div className="painter-crm-form-grid">
                    <label>Painter
                      <select value={assignmentForm.painterId} onChange={(event) => setAssignmentForm((previous) => ({ ...previous, painterId: event.target.value }))} required>
                        <option value="">Select Painter</option>
                        {painters.map((painter) => <option key={painter._id} value={painter._id}>{painter.name} · {painter.userId} · {painter.mobile}</option>)}
                      </select>
                    </label>
                    <label>Task purpose
                      <input value={assignmentForm.taskType} onChange={(event) => setAssignmentForm((previous) => ({ ...previous, taskType: event.target.value }))} required maxLength={120} placeholder="e.g. Resolve token scan issue" />
                    </label>
                    <label>Priority
                      <select value={assignmentForm.priority} onChange={(event) => setAssignmentForm((previous) => ({ ...previous, priority: event.target.value }))}>
                        <option value="NORMAL">Normal</option>
                        <option value="HIGH">High</option>
                        <option value="URGENT">Urgent</option>
                      </select>
                    </label>
                    <label>Due date
                      <input type="date" value={assignmentForm.dueDate} onChange={(event) => setAssignmentForm((previous) => ({ ...previous, dueDate: event.target.value }))} required />
                    </label>
                  </div>
                  <label>Instructions
                    <textarea value={assignmentForm.instructions} onChange={(event) => setAssignmentForm((previous) => ({ ...previous, instructions: event.target.value }))} maxLength={2000} />
                  </label>
                </>
              )}
              <button type="submit" disabled={assignmentSaving || !sourceOptions.salesExecutives.length || (assignmentForm.assignmentType !== "CHANNEL" && !painters.length)}>
                {assignmentSaving ? "Saving…" : "Create Assignment"}
              </button>
            </form>
            <section className="painter-crm-assignment-list">
              <h3>Existing assignments</h3>
              <div className="painter-crm-table-wrap">
                <table className="painter-crm-table">
                  <thead><tr><th>Type</th><th>Assigned To</th><th>Painter / Channel</th><th>Status</th><th>Due</th></tr></thead>
                  <tbody>
                    {assignments.map((assignment) => (
                      <tr key={assignment._id}>
                        <td>{assignment.assignmentType.replace(/_/g, " ")}</td>
                        <td>{assignment.assignedTo?.name || "—"}</td>
                        <td>{assignment.assignmentType === "CHANNEL"
                          ? assignment.channelName
                          : assignment.painterIds?.map((painter) => painter.name || painter.userId).join(", ")}</td>
                        <td>{assignment.status}</td>
                        <td>{assignment.dueDate ? displayDate(assignment.dueDate) : "—"}</td>
                      </tr>
                    ))}
                    {!assignments.length && <tr><td colSpan="5" className="painter-crm-empty">No assignments created yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          </section>
        </div>
      )}

      {selected && (
        <div className="painter-crm-modal-backdrop painter-crm-profile-backdrop">
          <section className="painter-crm-modal painter-crm-profile-modal" aria-label="Painter follow-up management page">
            <button type="button" className="painter-crm-profile-breadcrumb" onClick={closePainter}>
              <ArrowLeft size={16} /> Spark Club / Registered Painters / {detail?.profile?.userId || selected.userId}
            </button>

            <header className="painter-crm-profile-banner">
              <div className="painter-crm-profile-avatar" aria-hidden="true">{profileInitials || "PJ"}</div>
              <div>
                <p className="painter-crm-profile-eyebrow">PAINTER FOLLOW-UP MANAGEMENT</p>
                <h2 id="painter-crm-modal-title">{profileName}</h2>
                <p>{detail?.profile?.userId || selected.userId} · {detail?.profile?.mobile || selected.mobile}</p>
                <div className="painter-crm-profile-badges">
                  <KycBadge status={detail?.profile?.kycStatus || selected.kycStatus} />
                  <span className="painter-crm-tier-badge">{detail?.tier?.current || "Spark Club"}</span>
                </div>
              </div>
              <div className="painter-crm-registered-channel">
                <span>Registered Channel</span>
                <strong>{profileChannel.name || "Unassigned"}</strong>
                <small>
                  {sourceLabel(profileChannel.type)}
                  {profileChannel.referenceId ? ` · Channel ID: ${profileChannel.referenceId}` : ""}
                  {detail?.profile?.city ? ` · ${detail.profile.city}` : ""}
                </small>
              </div>
            </header>

            <section className="painter-crm-summary painter-crm-profile-stats" aria-label="Painter rewards summary">
              <SummaryCard icon={Coins} label="Total Cash Points" value={formatNumber(detail?.cashToken?.cashPoints ?? selected.metrics?.cashPoints)} />
              <SummaryCard icon={Gift} label="Total Loyalty Points" value={formatNumber(detail?.loyalty?.totalPoints ?? selected.metrics?.points)} />
              <SummaryCard icon={Coins} label="Cashback Earned" value={formatMoney(detail?.cashback?.earned ?? selected.metrics?.cashbackEarned)} />
              <SummaryCard icon={Gift} label="Loyalty Cash Rewards Earned" value={formatMoney(rewardCashEarned)} />
            </section>

            <section className="painter-crm-profile-scan-days" aria-label="Painter activity days">
              <article>
                <span>Cash Scan Days</span>
                <ScanAgeCell date={detail?.cashToken?.latestScanDate || selected.metrics?.lastCashScanAt} asOfDate={asOfDate} />
              </article>
              <article>
                <span>Point Scan Days</span>
                <ScanAgeCell date={detail?.loyalty?.latestPointScanDate || selected.metrics?.lastPointScanAt} asOfDate={asOfDate} />
              </article>
              <article>
                <span>Follow-up Days</span>
                <ScanAgeCell date={latestFollowUp?.followUpDate || selected.metrics?.lastFollowUpAt} asOfDate={asOfDate} />
              </article>
            </section>

            <section className="painter-crm-profile-next-followup">
              <header>
                <strong><CalendarClock size={17} /> Next Follow-up Date</strong>
                <b>{displayDate(nextFollowUp?.nextFollowUpDate || nextFollowUp?.followUpDate || selected.metrics?.nextFollowUpAt)}</b>
              </header>
              <div>
                <span>Last Follow-up By <strong>{latestFollowUp?.actorName || latestFollowUp?.actor?.name || "—"}</strong></span>
                <span>Latest Painter Response</span>
                <p>{latestFollowUp?.response || "No Painter response recorded yet."}</p>
              </div>
              <button type="button" className="painter-crm-open" onClick={() => setActiveTab("add-follow-up")}>
                <Plus size={16} /> Add New Follow-up
              </button>
            </section>

            <nav className="painter-crm-tabs" aria-label="Painter 360 profile sections">
              {DETAIL_TABS.map(([value, label]) => (
                <button key={value} type="button" className={activeTab === value ? "active" : ""} onClick={() => setActiveTab(value)}>
                  {label}
                </button>
              ))}
            </nav>

            {detailLoading ? <p className="painter-crm-empty">Loading Painter 360° profile…</p> : detail && (
              <div className="painter-crm-tab-panel">
                {activeTab === "overview" && (
                  <>
                    <DetailGrid items={[
                      ["Painter Name", detail.profile.name],
                      ["Mobile", detail.profile.mobile],
                      ["Email", detail.profile.email],
                      ["Registration Date", displayDate(detail.profile.registrationDate)],
                      ["KYC Status", KYC_LABELS[detail.profile.kycStatus] || detail.profile.kycStatus],
                      ["Store / Dealer / Franchise", `${sourceLabel(detail.profile.channel?.type)} · ${detail.profile.channel?.name || "Unassigned"}`],
                      ["Cash Points", formatNumber(detail.cashToken.cashPoints)],
                      ["Loyalty Points", formatNumber(detail.loyalty.totalPoints)],
                      ["Cashback Earned", formatMoney(detail.cashback.earned)],
                      ["Total Follow-ups", formatNumber(detail.followUps.length)],
                      ["Next Follow-up Date", displayDate(nextFollowUp?.nextFollowUpDate || nextFollowUp?.followUpDate)],
                    ]} />
                    {detail.salesExecutiveAssignments?.length > 0 && (
                      <section className="painter-crm-detail-section">
                        <h3>Separate Sales Executive assignments</h3>
                        {detail.salesExecutiveAssignments.map((assignment) => (
                          <article className="painter-crm-list-item" key={assignment._id}>
                            <div>
                              <strong>{assignment.assignedTo?.name || "Sales Executive"} · {assignment.assignmentType.replace(/_/g, " ")}</strong>
                              <small>{assignment.channelName || "Permanent Painter relationship"} · {assignment.status}</small>
                            </div>
                          </article>
                        ))}
                      </section>
                    )}
                    {canAssignSources && (
                      <form className="painter-crm-form" onSubmit={saveSource}>
                        <h3>Registration channel</h3>
                        <div className="painter-crm-form-grid">
                          <label>Channel type
                            <select value={sourceForm.type} onChange={(event) => setSourceForm({ type: event.target.value, referenceId: "", name: event.target.value === "COMPANY_ADMIN" ? "Company Admin" : "" })}>
                              {SOURCE_TYPES.filter(([value]) => value !== "UNKNOWN").map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                            </select>
                          </label>
                          {sourceChoices.length > 0 && (
                            <label>Registered under
                              <select value={sourceForm.referenceId} onChange={(event) => setSourceReference(event.target.value)} required>
                                <option value="">Select {sourceLabel(sourceForm.type).toLowerCase()}</option>
                                {sourceChoices.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                              </select>
                            </label>
                          )}
                          {(!sourceChoices.length || sourceForm.type === "FRANCHISE") && (
                            <label>Organization name
                              <input value={sourceForm.name} onChange={(event) => setSourceForm((previous) => ({ ...previous, name: event.target.value }))} required maxLength={120} />
                            </label>
                          )}
                          <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save channel"}</button>
                        </div>
                      </form>
                    )}
                  </>
                )}
                {activeTab === "kyc" && (
                  <div className="painter-crm-detail-section">
                    <h3>Verification Status &amp; Pending Requirements</h3>
                    <KycBadge status={detail.profile.kycStatus} />
                    <p>{detail.profile.kycRemarks || (
                      detail.profile.kycStatus === "VERIFIED"
                        ? "No pending KYC requirements."
                        : "Verification is pending; no reviewer requirements have been recorded yet."
                    )}</p>
                    <DetailGrid items={[
                      ["Aadhaar Number", detail.profile.kycDetails?.aadhaarNumber],
                      ["PAN Number", detail.profile.kycDetails?.panNumber],
                    ]} />
                    <div className="painter-crm-kyc-documents">
                      <strong>Submitted documents</strong>
                      {detail.profile.kycDetails?.documents?.map((document) => (
                        <a key={document.label} href={document.url} target="_blank" rel="noreferrer">{document.label} · View</a>
                      ))}
                      {!detail.profile.kycDetails?.documents?.length && <span>No KYC documents uploaded.</span>}
                    </div>
                  </div>
                )}
                {activeTab === "cash-tokens" && (
                  <>
                    <DetailGrid items={[
                      ["Total Cash Tokens", formatNumber(detail.cashToken.total)],
                      ["Total Cash Points", formatNumber(detail.cashToken.cashPoints)],
                      ["Latest Scan Date", displayDate(detail.cashToken.latestScanDate)],
                    ]} />
                    <CashTokenHistory transactions={detail.cashToken.history} />
                  </>
                )}
                {activeTab === "cashback" && (
                  <>
                    <DetailGrid items={[
                      ["Earned", formatMoney(detail.cashback.earned)],
                      ["Paid", formatMoney(detail.cashback.paid)],
                      ["Pending", formatMoney(detail.cashback.pending)],
                    ]} />
                    <TransactionTable transactions={detail.cashback.history} />
                  </>
                )}
                {activeTab === "loyalty" && (
                  <>
                    <DetailGrid items={[
                      ["Current Points", formatNumber(detail.loyalty.totalPoints)],
                      ["Points Earned", formatNumber(detail.loyalty.pointsEarned)],
                      ["Latest Point Scan", displayDate(detail.loyalty.latestPointScanDate)],
                      ["Days Since Scan", detail.loyalty.scanDays == null ? "Never scanned" : `${detail.loyalty.scanDays} days`],
                    ]} />
                    <LoyaltyPointHistory transactions={detail.loyalty.history} />
                  </>
                )}
                {activeTab === "tier" && (
                  <>
                    <DetailGrid items={[
                      ["Current Tier", detail.tier.current],
                      ["Next Target", formatNumber(detail.tier.nextTarget)],
                      ["Points to Next Tier", formatNumber(detail.tier.pointsNeeded)],
                    ]} />
                    <TransactionTable transactions={detail.tier.rewards} />
                  </>
                )}
                {activeTab === "follow-ups" && <FollowUpTimeline followUps={detail.followUps} />}
                {activeTab === "add-follow-up" && (
                  <form className="painter-crm-form" onSubmit={addFollowUp}>
                    <div className="painter-crm-follow-up-meta">
                      <div>
                        <span>Follow-up Date &amp; Time · Auto</span>
                        <strong>{new Date().toLocaleString("en-IN")}</strong>
                      </div>
                      <div>
                        <span>Follow-up By · Auto</span>
                        <strong>{user.name || role.replace(/_/g, " ")}</strong>
                      </div>
                    </div>
                    <div className="painter-crm-form-grid">
                      <label>Follow-up purpose
                        <input value={followUpForm.purpose} onChange={(event) => setFollowUpForm((previous) => ({ ...previous, purpose: event.target.value }))} required maxLength={120} />
                      </label>
                      <label>Contact method
                        <select value={followUpForm.contactMethod} onChange={(event) => setFollowUpForm((previous) => ({ ...previous, contactMethod: event.target.value }))} required>
                          <option value="PHONE">Phone</option>
                          <option value="WHATSAPP">WhatsApp</option>
                          <option value="IN_PERSON">In person</option>
                          <option value="VIDEO">Video call</option>
                          <option value="OTHER">Other</option>
                        </select>
                      </label>
                      <label>Contact status
                        <select value={followUpForm.contactStatus} onChange={(event) => setFollowUpForm((previous) => ({ ...previous, contactStatus: event.target.value }))} required>
                          <option value="CONTACTED">Contacted</option>
                          <option value="NO_ANSWER">No answer</option>
                          <option value="UNREACHABLE">Unreachable</option>
                          <option value="RESCHEDULED">Rescheduled</option>
                        </select>
                      </label>
                    </div>
                    <label>Painter response
                      <textarea value={followUpForm.response} onChange={(event) => setFollowUpForm((previous) => ({ ...previous, response: event.target.value }))} required maxLength={1000} placeholder="Record the Painter's response or feedback" />
                    </label>
                    <label>Comment / follow-up notes
                      <textarea value={followUpForm.note} onChange={(event) => setFollowUpForm((previous) => ({ ...previous, note: event.target.value }))} required maxLength={2000} placeholder="Add internal follow-up comment" />
                    </label>
                    <label>Next action
                      <textarea value={followUpForm.nextAction} onChange={(event) => setFollowUpForm((previous) => ({ ...previous, nextAction: event.target.value }))} required maxLength={1000} placeholder="What should happen next?" />
                    </label>
                    <div className="painter-crm-form-grid">
                      <label>Next follow-up date<input type="date" value={followUpForm.nextFollowUpDate} onChange={(event) => setFollowUpForm((previous) => ({ ...previous, nextFollowUpDate: event.target.value }))} required={followUpForm.status === "PENDING"} /></label>
                      <label>Status
                        <select value={followUpForm.status} onChange={(event) => setFollowUpForm((previous) => ({ ...previous, status: event.target.value }))}>
                          <option value="PENDING">Pending</option>
                          <option value="COMPLETED">Completed</option>
                        </select>
                      </label>
                      <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save Follow-up"}</button>
                    </div>
                  </form>
                )}
                {activeTab === "tasks" && <TaskList tasks={detail.tasks} onUpdate={updateTask} saving={saving} role={role} actorId={user._id || user.userId} />}
                {activeTab === "feedback" && (
                  <>
                    <FeedbackList entries={detail.feedback} />
                    <section className="painter-crm-detail-section">
                      <h3>Complaints &amp; Resolution</h3>
                      <ComplaintList complaints={detail.complaints} />
                    </section>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
};

const SummaryCard = ({ icon, label, value }) => (
  <article className="painter-crm-summary-card">
    <span>{createElement(icon, { size: 18 })}</span>
    <div><small>{label}</small><strong>{value}</strong></div>
  </article>
);

const ScanAgeCell = ({ date, asOfDate }) => {
  if (!date) return <span>Never</span>;
  const days = daysSinceDate(date, asOfDate);
  return (
    <div className="painter-crm-scan-age">
      <strong>{days == null ? "After date" : `${days}d`}</strong>
      <span>{new Date(date).toLocaleDateString("en-IN")}</span>
    </div>
  );
};

const KycBadge = ({ status }) => {
  const normalized = String(status || "PENDING").toUpperCase();
  return <span className={`painter-crm-kyc painter-crm-kyc-${normalized.toLowerCase()}`}>{KYC_LABELS[normalized] || normalized}</span>;
};

const DetailGrid = ({ items }) => (
  <div className="painter-crm-detail-grid">
    {items.map(([label, value]) => (
      <div key={label}><span>{label}</span><strong>{value || "—"}</strong></div>
    ))}
  </div>
);

const CashTokenHistory = ({ transactions }) => (
  <div className="painter-crm-table-wrap painter-crm-history-table">
    <table className="painter-crm-table">
      <thead><tr><th>Token ID</th><th>Scan Date</th><th>Cash Points</th><th>Product</th></tr></thead>
      <tbody>
        {transactions
          .filter((item) => item.reference && item.transactionType === "ADD")
          .map((item) => (
            <tr key={item._id}>
              <td>{item.reference}</td>
              <td>{displayDate(item.createdAt)}</td>
              <td>{formatNumber(item.cashAmount)}</td>
              <td>{item.description || "—"}</td>
            </tr>
          ))}
        {!transactions.filter((item) => item.reference && item.transactionType === "ADD").length &&
          <tr><td colSpan="4" className="painter-crm-empty">No cash token history recorded.</td></tr>}
      </tbody>
    </table>
  </div>
);

const LoyaltyPointHistory = ({ transactions }) => (
  <div className="painter-crm-table-wrap painter-crm-history-table">
    <table className="painter-crm-table">
      <thead><tr><th>Point Token</th><th>Scan Date</th><th>Earned Points</th></tr></thead>
      <tbody>
        {transactions
          .filter((item) => item.reference && item.transactionType === "ADD")
          .map((item) => (
            <tr key={item._id}>
              <td>{item.reference}</td>
              <td>{displayDate(item.createdAt)}</td>
              <td>{formatNumber(item.points)}</td>
            </tr>
          ))}
        {!transactions.filter((item) => item.reference && item.transactionType === "ADD").length &&
          <tr><td colSpan="3" className="painter-crm-empty">No loyalty point history recorded.</td></tr>}
      </tbody>
    </table>
  </div>
);

const TransactionTable = ({ transactions }) => (
  <div className="painter-crm-table-wrap painter-crm-history-table">
    <table className="painter-crm-table">
      <thead><tr><th>Date</th><th>Type</th><th>Activity</th><th>Points</th><th>Cash</th><th>Status</th></tr></thead>
      <tbody>
        {transactions.map((item) => (
          <tr key={item._id}>
            <td>{displayDate(item.createdAt)}</td>
            <td>{item.rewardType}</td>
            <td>{item.description || item.transactionType}</td>
            <td>{formatNumber(item.points)}</td>
            <td>{formatMoney(item.cashAmount)}</td>
            <td>{item.status}</td>
          </tr>
        ))}
        {!transactions.length && <tr><td colSpan="6" className="painter-crm-empty">No activity recorded.</td></tr>}
      </tbody>
    </table>
  </div>
);

const FollowUpTimeline = ({ followUps }) => (
  <ol className="painter-crm-timeline">
    {followUps.map((item) => (
      <li key={item._id}>
        <div className="painter-crm-timeline-dot" />
        <div className="painter-crm-timeline-content">
          <strong>{item.purpose || "Follow-up"} · {item.actorName || item.actor?.name || "Team member"} · {item.actorRole || item.sourceType}</strong>
          <span>{item.painterName || ""}{item.painterUserId ? ` · ${item.painterUserId}` : ""}{item.painterMobile ? ` · ${item.painterMobile}` : ""}</span>
          {item.channelName && <span>Channel: {item.channelName}</span>}
          <span>{item.contactMethod || "OTHER"} · {item.contactStatus || "CONTACTED"}</span>
          {item.response && <p><b>Painter response:</b> {item.response}</p>}
          <p>{item.note}</p>
          {item.nextAction && <p><b>Next action:</b> {item.nextAction}</p>}
          <span>{displayDate(item.followUpDate)} · {item.status}</span>
          {item.nextFollowUpDate && <span>Next: {displayDate(item.nextFollowUpDate)}</span>}
        </div>
      </li>
    ))}
    {!followUps.length && <li className="painter-crm-no-history">No follow-ups have been recorded.</li>}
  </ol>
);

const TaskList = ({ tasks, onUpdate, saving, role, actorId }) => {
  const [completionNotes, setCompletionNotes] = useState({});
  const counts = tasks.reduce((total, task) => {
    const status = task.taskStatus;
    total[status] = (total[status] || 0) + 1;
    return total;
  }, {});
  return (
    <section className="painter-crm-detail-section">
      <div className="painter-crm-detail-metrics">
        <div><span>Pending</span><strong>{formatNumber(counts.PENDING)}</strong></div>
        <div><span>In progress</span><strong>{formatNumber(counts.IN_PROGRESS)}</strong></div>
        <div><span>Completed</span><strong>{formatNumber(counts.COMPLETED)}</strong></div>
        <div><span>Overdue</span><strong>{formatNumber(counts.OVERDUE)}</strong></div>
      </div>
      {tasks.map((task) => (
        <article className="painter-crm-list-item" key={task._id}>
          <div>
            <strong>{task.taskType || task.purpose || "Follow-up"} · {task.taskStatus} · {displayDate(task.dueDate || task.nextFollowUpDate || task.followUpDate)}</strong>
            <p>{task.response ? `Response: ${task.response} — ` : ""}{task.instructions || task.note}</p>
            <small>{task.recordType === "ASSIGNMENT"
              ? `Assigned to ${task.assignedTo?.name || "Sales Executive"} by ${task.assignedBy?.name || "Company Admin"}`
              : `Recorded by ${task.actor?.name || task.actorName || "Team member"} · ${task.actorRole || task.sourceType}`}</small>
            {task.recordType === "ASSIGNMENT" && task.completionNote && <p><b>Completion note:</b> {task.completionNote}</p>}
          </div>
          {task.status !== "COMPLETED" && (task.recordType !== "ASSIGNMENT" ||
            ["SUPER_ADMIN", "DIRECTOR"].includes(role) ||
            (role === "SALES_EXECUTIVE" && String(task.assignedTo?._id) === String(actorId))) && (
            <div className="painter-crm-task-actions">
              {task.recordType === "ASSIGNMENT" && (
                <textarea
                  aria-label="Task completion note"
                  placeholder="Completion note"
                  value={completionNotes[task._id] || ""}
                  onChange={(event) => setCompletionNotes((previous) => ({ ...previous, [task._id]: event.target.value }))}
                />
              )}
              <button type="button" className="painter-crm-open" disabled={saving} onClick={() => onUpdate(task, "COMPLETED", completionNotes[task._id] || "")}>Mark completed</button>
            </div>
          )}
        </article>
      ))}
      {!tasks.length && <p className="painter-crm-empty">No assigned follow-up tasks.</p>}
    </section>
  );
};

const FeedbackList = ({ entries }) => (
  <section className="painter-crm-detail-section">
    <div className="painter-crm-voice-milestones">
      {[
        [5, "500 Points"],
        [25, "Branded Guard + T-Shirt"],
        [50, "Gift / Certificate"],
        [100, "Trophy + Annual Event"],
        [250, "Lucky Gift + Night Stay"],
      ].map(([count, reward]) => (
        <article key={count} className={entries.length >= count ? "achieved" : ""}>
          <strong>{count} Feedback</strong>
          <span>{reward}</span>
          <small>{entries.length >= count ? "Achieved" : `${Math.max(0, count - entries.length)} remaining`}</small>
        </article>
      ))}
    </div>
    {entries.map((item) => (
      <article className="painter-crm-list-item" key={`${item.submissionType}-${item._id}`}>
        <div>
          <strong>{item.title || item.submissionType} · {item.status || "Submitted"}</strong>
          <p>{item.description || item.feedbackType || "Painter voice submission"}</p>
          <small>{item.submissionType} · {displayDate(item.createdAt)}</small>
        </div>
      </article>
    ))}
    {!entries.length && <p className="painter-crm-empty">No Voice of Painter submissions.</p>}
  </section>
);

const ComplaintList = ({ complaints }) => (
  <section className="painter-crm-detail-section">
    {complaints.map((item) => (
      <article className="painter-crm-list-item" key={item._id}>
        <div>
          <strong>{item.complaintId} · {item.title}</strong>
          <p>{item.description}</p>
          <small>{item.type} · {item.priority} · {item.status} · {displayDate(item.submittedAt)}</small>
          {item.resolvedAt && <small>Resolved: {displayDate(item.resolvedAt)}</small>}
        </div>
      </article>
    ))}
    {!complaints.length && <p className="painter-crm-empty">No complaints recorded.</p>}
  </section>
);

export default PainterCRM;
