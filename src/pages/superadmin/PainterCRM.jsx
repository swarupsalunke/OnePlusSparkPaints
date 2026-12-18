import { createElement, useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Activity, CalendarClock, Coins, Gift, MessageSquare, RefreshCw, Search, Users, X } from "lucide-react";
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
];

const getToken = () => localStorage.getItem("token") || localStorage.getItem("authToken") || "";
const authHeaders = () => ({ Authorization: `Bearer ${getToken()}` });
const displayDate = (date) => date ? new Date(date).toLocaleString("en-IN") : "-";
const formatNumber = (value) => Number(value || 0).toLocaleString("en-IN");
const formatMoney = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const sourceLabel = (type) => SOURCE_TYPES.find(([value]) => value === type)?.[1] || type || "Unassigned";

const PainterCRM = () => {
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
  const [painters, setPainters] = useState([]);
  const [summary, setSummary] = useState({ painters: 0, validScans: 0, points: 0, cashback: 0, followUps: 0, bySource: {} });
  const [sourceOptions, setSourceOptions] = useState({ stores: [], franchiseStores: [], dealers: [], salesExecutives: [] });
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [selected, setSelected] = useState(null);
  const [followUps, setFollowUps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sourceForm, setSourceForm] = useState({ type: "UNKNOWN", referenceId: "", name: "" });
  const [followUpForm, setFollowUpForm] = useState({ note: "", followUpDate: new Date().toISOString().slice(0, 10), nextFollowUpDate: "" });

  const request = useCallback(async (url, options = {}) => {
    const response = await fetch(url, {
      ...options,
      headers: { ...authHeaders(), ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers },
    });
    const result = await response.json();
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

  useEffect(() => {
    loadPainters();
    if (canAssignSources) {
      request(`${API_URL}/sources`)
        .then((result) => setSourceOptions({
          stores: result.stores || [],
          franchiseStores: result.franchiseStores || [],
          dealers: result.dealers || [],
          salesExecutives: result.salesExecutives || [],
        }))
        .catch((error) => toast.error(error.message || "Could not load source options."));
    }
  }, [canAssignSources, loadPainters, request]);

  const visiblePainters = useMemo(() => {
    const query = search.trim().toLowerCase();
    return painters.filter((painter) => {
      const matchesSource = sourceFilter === "ALL" || painter.registrationSource?.type === sourceFilter;
      const matchesSearch = !query || [
        painter.userId,
        painter.name,
        painter.mobile,
        painter.email,
        painter.city,
        painter.registrationSource?.name,
      ].some((value) => String(value || "").toLowerCase().includes(query));
      return matchesSource && matchesSearch;
    });
  }, [painters, search, sourceFilter]);

  const loadFollowUps = async (painterId) => {
    try {
      const result = await request(`${API_URL}/${painterId}/follow-ups`);
      setFollowUps(result.followUps || []);
    } catch (error) {
      setFollowUps([]);
      toast.error(error.message || "Could not load follow-up history.");
    }
  };

  const openPainter = (painter) => {
    setSelected(painter);
    setSourceForm({
      type: painter.registrationSource?.type || "UNKNOWN",
      referenceId: painter.registrationSource?.referenceId || "",
      name: painter.registrationSource?.name || "",
    });
    setFollowUpForm({ note: "", followUpDate: new Date().toISOString().slice(0, 10), nextFollowUpDate: "" });
    loadFollowUps(painter._id);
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
      await loadPainters();
    } catch (error) {
      toast.error(error.message || "Could not update Painter source.");
    } finally {
      setSaving(false);
    }
  };

  const addFollowUp = async (event) => {
    event.preventDefault();
    if (!selected || !followUpForm.note.trim()) return;
    setSaving(true);
    try {
      await request(`${API_URL}/${selected._id}/follow-ups`, {
        method: "POST",
        body: JSON.stringify(followUpForm),
      });
      toast.success("Follow-up saved to permanent history.");
      setFollowUpForm((previous) => ({ ...previous, note: "", nextFollowUpDate: "" }));
      await Promise.all([loadFollowUps(selected._id), loadPainters()]);
    } catch (error) {
      toast.error(error.message || "Could not save follow-up.");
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

  return (
    <main className="painter-crm-page">
      <header className="painter-crm-header">
        <div>
          <p className="painter-crm-eyebrow">CENTRALIZED PAINTER MANAGEMENT</p>
          <h1>Painter CRM</h1>
          <p>One Painter ID across registration channels, rewards, feedback and follow-ups.</p>
        </div>
        <button type="button" className="painter-crm-refresh" onClick={loadPainters} disabled={loading}>
          <RefreshCw size={17} className={loading ? "painter-crm-spinning" : ""} /> Refresh
        </button>
      </header>

      <section className="painter-crm-summary" aria-label="Painter CRM summary">
        <SummaryCard icon={Users} label="Painters" value={formatNumber(summary.painters)} />
        <SummaryCard icon={Activity} label="Valid token scans" value={formatNumber(summary.validScans)} />
        <SummaryCard icon={Coins} label="Loyalty points" value={formatNumber(summary.points)} />
        <SummaryCard icon={Gift} label="Cashback balance" value={formatMoney(summary.cashback)} />
        <SummaryCard icon={CalendarClock} label="Follow-ups" value={formatNumber(summary.followUps)} />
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
        <div className="painter-crm-toolbar">
          <label className="painter-crm-search">
            <Search size={18} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search painter, ID, mobile or source" />
          </label>
          <select value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value)} aria-label="Filter by registration source">
            <option value="ALL">All registration sources</option>
            {SOURCE_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>

        <div className="painter-crm-table-wrap">
          <table className="painter-crm-table">
            <thead>
              <tr>
                <th>Painter</th>
                <th>Registered under</th>
                <th>Point scans</th>
                <th>Cash token scans</th>
                <th>Points / Tier</th>
                <th>Cashback</th>
                <th>Feedback</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="8" className="painter-crm-empty">Loading Painter records…</td></tr>
              ) : visiblePainters.length ? visiblePainters.map((painter) => (
                <tr key={painter._id}>
                  <td>
                    <strong>{painter.name}</strong>
                    <span>{painter.userId} · {painter.mobile}</span>
                  </td>
                  <td>
                    <strong>{sourceLabel(painter.registrationSource?.type)}</strong>
                    <span>{painter.registrationSource?.name || "Source not assigned"}</span>
                  </td>
                  <td>{formatNumber(painter.metrics.pointTokenScans)}</td>
                  <td>{formatNumber(painter.metrics.cashTokenScans)}</td>
                  <td>{formatNumber(painter.metrics.points)}<span>{painter.metrics.tierStatus}</span></td>
                  <td>{formatMoney(painter.metrics.cashback)}</td>
                  <td>{formatNumber(painter.metrics.feedbackCount)}</td>
                  <td><button type="button" className="painter-crm-open" onClick={() => openPainter(painter)}>View / Follow up</button></td>
                </tr>
              )) : (
                <tr><td colSpan="8" className="painter-crm-empty">No painters match this search or source.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selected && (
        <div className="painter-crm-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setSelected(null)}>
          <section className="painter-crm-modal" role="dialog" aria-modal="true" aria-labelledby="painter-crm-modal-title">
            <header className="painter-crm-modal-header">
              <div>
                <span>Painter Account · {selected.userId}</span>
                <h2 id="painter-crm-modal-title">{selected.name}</h2>
                <p>{selected.mobile}{selected.city ? ` · ${selected.city}` : ""}</p>
              </div>
              <button type="button" className="painter-crm-icon-button" onClick={() => setSelected(null)} aria-label="Close Painter details"><X size={20} /></button>
            </header>

            <div className="painter-crm-detail-metrics">
              <div><span>Valid scans</span><strong>{formatNumber(selected.metrics.validScans)}</strong></div>
              <div><span>Points</span><strong>{formatNumber(selected.metrics.points)}</strong></div>
              <div><span>Tier</span><strong>{selected.metrics.tierStatus}</strong></div>
              <div><span>Cashback wallet</span><strong>{formatMoney(selected.metrics.cashback)}</strong></div>
            </div>

            {canAssignSources && (
              <form className="painter-crm-form" onSubmit={saveSource}>
                <h3>Registration source</h3>
                <div className="painter-crm-form-grid">
                  <label>Source type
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
                  <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save source"}</button>
                </div>
                {sourceForm.referenceId && <small className="painter-crm-source-id">Source reference: {sourceForm.referenceId}</small>}
              </form>
            )}

            <section className="painter-crm-followups">
              <div className="painter-crm-section-title"><h3><MessageSquare size={18} /> Follow-up history</h3><span>{followUps.length} saved</span></div>
              <form className="painter-crm-form painter-crm-followup-form" onSubmit={addFollowUp}>
                <label>Follow-up note
                  <textarea value={followUpForm.note} onChange={(event) => setFollowUpForm((previous) => ({ ...previous, note: event.target.value }))} required maxLength={2000} placeholder="Record the conversation and next action" />
                </label>
                <div className="painter-crm-form-grid">
                  <label>Follow-up date<input type="date" value={followUpForm.followUpDate} onChange={(event) => setFollowUpForm((previous) => ({ ...previous, followUpDate: event.target.value }))} required /></label>
                  <label>Next follow-up (optional)<input type="date" value={followUpForm.nextFollowUpDate} onChange={(event) => setFollowUpForm((previous) => ({ ...previous, nextFollowUpDate: event.target.value }))} /></label>
                  <button type="submit" disabled={saving}>{saving ? "Saving…" : "Add to history"}</button>
                </div>
              </form>
              <ol className="painter-crm-timeline">
                {followUps.map((item) => (
                  <li key={item._id}>
                    <div className="painter-crm-timeline-dot" />
                    <div className="painter-crm-timeline-content">
                      <p>{item.note}</p>
                      <span>{displayDate(item.followUpDate)} · {item.actor?.name || "Team member"} ({item.actorRole})</span>
                      {item.nextFollowUpDate && <span>Next: {displayDate(item.nextFollowUpDate)}</span>}
                    </div>
                  </li>
                ))}
                {!followUps.length && <li className="painter-crm-no-history">No follow-ups have been recorded.</li>}
              </ol>
            </section>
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

export default PainterCRM;
