import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Eye,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Route,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { API_BASE_URL } from "../../config/api";
import "../../css/superadmin/salesVisitMonitoring.css";

const API = `${API_BASE_URL}/api/sales-visits`;
const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token") || ""}` } });
const today = () => new Date().toLocaleDateString("en-CA");
const emptyVisit = () => ({
  visitType: "DEALER",
  customerName: "",
  customerId: "",
  customerMobile: "",
  territory: "",
  beat: "",
  route: "",
  visitDate: today(),
  visitTime: "",
  assignedTo: "",
  latitude: "",
  longitude: "",
  remarks: "",
});
const formatDate = (date) => date ? new Date(date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";
const formatTime = (date) => date ? new Date(date).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "-";
const formatDuration = (seconds) => {
  const mins = Math.floor(Number(seconds || 0) / 60);
  return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
};
const openMap = (point) => {
  if (point?.latitude == null || point?.longitude == null) return;
  const { latitude, longitude } = point;
  window.open(`https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`, "_blank", "noopener,noreferrer");
};

const resourceDefaults = {
  beats: { beatName: "", territory: "", assignedTo: "", customers: "", status: "ACTIVE" },
  territories: { territoryName: "", area: "", assignedTo: "", status: "ACTIVE" },
  routes: { routeName: "", territory: "", beat: "", assignedTo: "", routeDetails: "", status: "ACTIVE" },
};

export default function SalesVisitMonitoring() {
  const [section, setSection] = useState("visits");
  const [visits, setVisits] = useState([]);
  const [report, setReport] = useState({ summary: {}, byDate: [], byExecutive: [] });
  const [resources, setResources] = useState({ beats: [], territories: [], routes: [] });
  const [executives, setExecutives] = useState([]);
  const [filters, setFilters] = useState({
    from: "",
    to: "",
    assignedTo: "",
    visitType: "",
    visitStatus: "",
    territory: "",
    beat: "",
    route: "",
    search: "",
  });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [visitForm, setVisitForm] = useState(emptyVisit);
  const [editingVisitId, setEditingVisitId] = useState("");
  const [showVisitForm, setShowVisitForm] = useState(false);
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [resourceType, setResourceType] = useState("beats");
  const [resourceForm, setResourceForm] = useState(resourceDefaults.beats);
  const [editingResourceId, setEditingResourceId] = useState("");

  const visitParams = useMemo(() => Object.fromEntries(
    Object.entries({ ...filters, page, limit: 20 }).filter(([, value]) => value !== "")
  ), [filters, page]);

  const loadVisits = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const reportParams = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => value !== "")
      );
      const [visitResponse, reportResponse] = await Promise.all([
        axios.get(API, { ...auth(), params: visitParams }),
        axios.get(`${API}/report`, { ...auth(), params: reportParams }),
      ]);
      setVisits(visitResponse.data.visits || []);
      setTotalPages(Math.max(1, visitResponse.data.totalPages || 1));
      setReport({
        summary: reportResponse.data.summary || {},
        byDate: reportResponse.data.byDate || [],
        byExecutive: reportResponse.data.byExecutive || [],
      });
    } catch (loadError) {
      setError(loadError.response?.data?.message || loadError.message || "Unable to load visit records.");
    } finally {
      setLoading(false);
    }
  }, [filters, visitParams]);

  const loadResources = useCallback(async () => {
    try {
      const [beats, territories, routes, users] = await Promise.all([
        axios.get(`${API}/beats`, auth()),
        axios.get(`${API}/territories`, auth()),
        axios.get(`${API}/routes`, auth()),
        axios.get(`${API_BASE_URL}/api/users`, auth()),
      ]);
      setResources({
        beats: beats.data.beats || [],
        territories: territories.data.territories || [],
        routes: routes.data.routes || [],
      });
      setExecutives((users.data.users || []).filter((user) =>
        user.role === "SALES_EXECUTIVE" && user.status !== "INACTIVE"
      ));
    } catch (loadError) {
      setError(loadError.response?.data?.message || loadError.message || "Unable to load route resources.");
    }
  }, []);

  useEffect(() => { void loadVisits(); }, [loadVisits]);
  useEffect(() => { void loadResources(); }, [loadResources]);
  useEffect(() => { setPage(1); }, [filters]);

  const refresh = async () => {
    await Promise.all([loadVisits(), loadResources()]);
  };

  const openNewVisit = () => {
    setEditingVisitId("");
    setVisitForm(emptyVisit());
    setShowVisitForm(true);
  };

  const openEditVisit = (visit) => {
    setEditingVisitId(visit._id);
    setVisitForm({
      visitType: visit.visitType || "DEALER",
      customerName: visit.customerName || "",
      customerId: visit.customerId || "",
      customerMobile: visit.customerMobile || "",
      territory: visit.territory || "",
      beat: visit.beat || "",
      route: visit.route || "",
      visitDate: visit.visitDate ? new Date(visit.visitDate).toISOString().slice(0, 10) : today(),
      visitTime: visit.visitTime || "",
      assignedTo: visit.assignedTo || "",
      latitude: visit.location?.latitude ?? "",
      longitude: visit.location?.longitude ?? "",
      remarks: visit.remarks || "",
    });
    setShowVisitForm(true);
  };

  const saveVisit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const body = {
        visitType: visitForm.visitType,
        customerName: visitForm.customerName.trim(),
        customerId: visitForm.customerId.trim(),
        customerMobile: visitForm.customerMobile.trim(),
        territory: visitForm.territory,
        beat: visitForm.beat,
        route: visitForm.route,
        visitDate: visitForm.visitDate,
        visitTime: visitForm.visitTime,
        assignedTo: visitForm.assignedTo,
        remarks: visitForm.remarks,
        location: {
          latitude: visitForm.latitude === "" ? null : Number(visitForm.latitude),
          longitude: visitForm.longitude === "" ? null : Number(visitForm.longitude),
        },
        ...(editingVisitId ? {} : { visitStatus: "PLANNED" }),
      };
      const response = await axios({
        method: editingVisitId ? "put" : "post",
        url: editingVisitId ? `${API}/${editingVisitId}` : API,
        data: body,
        headers: { ...auth().headers, "Content-Type": "application/json" },
      });
      if (!response.data?.success) throw new Error(response.data?.message || "Unable to save visit.");
      setShowVisitForm(false);
      await loadVisits();
    } catch (saveError) {
      setError(saveError.response?.data?.message || saveError.message || "Unable to save visit.");
    } finally {
      setSaving(false);
    }
  };

  const changeVisitStatus = async (visit, visitStatus) => {
    try {
      const response = await axios.patch(`${API}/${visit._id}/status`, { visitStatus }, auth());
      if (!response.data?.success) throw new Error(response.data?.message || "Unable to update status.");
      await loadVisits();
    } catch (statusError) {
      setError(statusError.response?.data?.message || statusError.message || "Unable to update visit status.");
    }
  };

  const deleteVisit = async (visit) => {
    if (!window.confirm(`Delete the planned visit for ${visit.customerName}?`)) return;
    try {
      await axios.delete(`${API}/${visit._id}`, auth());
      await loadVisits();
    } catch (deleteError) {
      setError(deleteError.response?.data?.message || deleteError.message || "Unable to delete visit.");
    }
  };

  const saveResource = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = resourceType === "beats"
        ? {
          beatName: resourceForm.beatName,
          territory: resourceForm.territory,
          assignedTo: resourceForm.assignedTo,
          customers: resourceForm.customers,
          status: resourceForm.status,
        }
        : resourceType === "territories"
          ? {
            territoryName: resourceForm.territoryName,
            area: resourceForm.area,
            assignedTo: resourceForm.assignedTo,
            status: resourceForm.status,
          }
          : {
            routeName: resourceForm.routeName,
            territory: resourceForm.territory,
            beat: resourceForm.beat,
            assignedTo: resourceForm.assignedTo,
            routeDetails: resourceForm.routeDetails,
            status: resourceForm.status,
          };
      if (resourceType === "beats") {
        payload.customers = String(payload.customers || "").split(",").map((value) => value.trim()).filter(Boolean);
      }
      const response = await axios({
        method: editingResourceId ? "put" : "post",
        url: `${API}/${resourceType}${editingResourceId ? `/${editingResourceId}` : ""}`,
        data: payload,
        headers: { ...auth().headers, "Content-Type": "application/json" },
      });
      if (!response.data?.success) throw new Error(response.data?.message || "Unable to save resource.");
      setEditingResourceId("");
      setResourceForm(resourceDefaults[resourceType]);
      await loadResources();
    } catch (saveError) {
      setError(saveError.response?.data?.message || saveError.message || "Unable to save route resource.");
    } finally {
      setSaving(false);
    }
  };

  const editResource = (type, resource) => {
    setResourceType(type);
    setEditingResourceId(resource._id);
    setResourceForm({
      ...resourceDefaults[type],
      ...resource,
      customers: Array.isArray(resource.customers) ? resource.customers.join(", ") : resource.customers || "",
    });
  };

  const deleteResource = async (type, resource) => {
    const label = resource.beatName || resource.territoryName || resource.routeName;
    if (!window.confirm(`Delete ${label}?`)) return;
    try {
      await axios.delete(`${API}/${type}/${resource._id}`, auth());
      await loadResources();
    } catch (deleteError) {
      setError(deleteError.response?.data?.message || deleteError.message || "Unable to delete route resource.");
    }
  };

  const deleteMeeting = async (visit, meeting) => {
    if (!window.confirm(`Delete meeting with ${meeting.customerName}?`)) return;
    try {
      await axios.delete(`${API}/${visit._id}/meetings/${meeting._id}`, auth());
      const detail = await axios.get(`${API}/${visit._id}`, auth());
      setSelectedVisit(detail.data.visit);
      await loadVisits();
    } catch (deleteError) {
      setError(deleteError.response?.data?.message || deleteError.message || "Unable to delete meeting.");
    }
  };

  const summary = report.summary || {};
  const resourceList = resources[resourceType] || [];
  const resourceTitle = resourceType === "beats" ? "Beat" : resourceType === "territories" ? "Territory" : "Route";

  return (
    <section className="visit-monitoring">
      <header className="visit-monitoring-header">
        <div>
          <span>Sales Visit Planning / Monitoring</span>
          <h1>Beat Plan vs Actual Visits</h1>
          <p>Monitor assignments, actual visit activity, customer meetings and completion.</p>
        </div>
        <div>
          <button type="button" className="visit-monitoring-secondary" onClick={() => void refresh()} disabled={loading}>
            <RefreshCw size={16} /> Refresh
          </button>
          {section === "visits" && <button type="button" className="visit-monitoring-primary" onClick={openNewVisit}><Plus size={16} /> Assign Visit</button>}
        </div>
      </header>

      <nav className="visit-monitoring-tabs" aria-label="Sales visit management">
        <button type="button" className={section === "visits" ? "active" : ""} onClick={() => setSection("visits")}>Visit Monitoring & Reports</button>
        <button type="button" className={section === "routes" ? "active" : ""} onClick={() => setSection("routes")}>Beat, Territory & Routes</button>
      </nav>

      {error && <div className="visit-monitoring-error" role="alert">{error}<button type="button" onClick={() => setError("")}><X size={15} /></button></div>}

      {section === "visits" ? (
        <>
          <div className="visit-monitoring-stats">
            <article><CalendarDays /><span>Total Planned Visits</span><strong>{summary.totalPlanned || 0}</strong></article>
            <article><CheckCircle2 /><span>Completed Visits</span><strong>{summary.completed || 0}</strong></article>
            <article><Clock3 /><span>Pending Visits</span><strong>{summary.pending || 0}</strong></article>
            <article><X /><span>Missed Visits</span><strong>{summary.missed || 0}</strong></article>
            <article><Users /><span>Customer Meetings</span><strong>{summary.meetings || 0}</strong></article>
            <article><Route /><span>Completion</span><strong>{summary.completionPercentage || 0}%</strong></article>
          </div>
          <div className="visit-monitoring-type-totals">
            <span>Dealer: <b>{summary.dealer || 0}</b></span>
            <span>Painter: <b>{summary.painter || 0}</b></span>
            <span>Retailer: <b>{summary.retailer || 0}</b></span>
          </div>

          <div className="visit-monitoring-filters">
            <label>From<input type="date" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} /></label>
            <label>To<input type="date" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} /></label>
            <label>Executive<select value={filters.assignedTo} onChange={(event) => setFilters({ ...filters, assignedTo: event.target.value })}><option value="">All executives</option>{executives.map((user) => <option key={user._id} value={user.userId}>{user.name} · {user.userId}</option>)}{executives.filter((user) => user.name && user.name !== user.userId).map((user) => <option key={`${user._id}-legacy`} value={user.name}>{user.name} · legacy assignment</option>)}</select></label>
            <label>Visit Type<select value={filters.visitType} onChange={(event) => setFilters({ ...filters, visitType: event.target.value })}><option value="">All types</option><option>DEALER</option><option>PAINTER</option><option>RETAILER</option></select></label>
            <label>Status<select value={filters.visitStatus} onChange={(event) => setFilters({ ...filters, visitStatus: event.target.value })}><option value="">All statuses</option>{["PLANNED", "IN_PROGRESS", "COMPLETED", "MISSED", "CANCELLED", "RESCHEDULED"].map((status) => <option key={status}>{status}</option>)}</select></label>
            <label>Territory<select value={filters.territory} onChange={(event) => setFilters({ ...filters, territory: event.target.value })}><option value="">All territories</option>{resources.territories.map((item) => <option key={item._id} value={item.territoryName}>{item.territoryName}</option>)}</select></label>
            <label>Beat<select value={filters.beat} onChange={(event) => setFilters({ ...filters, beat: event.target.value })}><option value="">All beats</option>{resources.beats.map((item) => <option key={item._id} value={item.beatName}>{item.beatName}</option>)}</select></label>
            <label>Route<select value={filters.route} onChange={(event) => setFilters({ ...filters, route: event.target.value })}><option value="">All routes</option>{resources.routes.map((item) => <option key={item._id} value={item.routeName}>{item.routeName}</option>)}</select></label>
            <label className="visit-monitoring-search"><Search size={15} /><input placeholder="Customer, mobile or executive" value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} /></label>
            <button type="button" onClick={() => setFilters({ from: "", to: "", assignedTo: "", visitType: "", visitStatus: "", territory: "", beat: "", route: "", search: "" })}>Reset</button>
          </div>

          <div className="visit-monitoring-table-wrap">
            <table>
              <thead><tr><th>Plan Date</th><th>Executive</th><th>Customer / Type</th><th>Territory / Beat / Route</th><th>Actual Check-In</th><th>Actual Check-Out</th><th>Duration</th><th>Status</th><th>Meetings</th><th>GPS</th><th>Actions</th></tr></thead>
              <tbody>
                {loading ? <tr><td colSpan="11" className="visit-monitoring-empty">Loading visit records...</td></tr> : visits.length ? visits.map((visit) => (
                  <tr key={visit._id}>
                    <td>{formatDate(visit.visitDate)}<small>{visit.visitTime || "-"}</small></td>
                    <td>{visit.assignedTo || "-"}</td>
                    <td><strong>{visit.customerName}</strong><small>{visit.visitType}</small></td>
                    <td>{[visit.territory, visit.beat, visit.route].filter(Boolean).join(" / ") || "-"}</td>
                    <td>{formatTime(visit.actualCheckIn?.timestamp)}</td>
                    <td>{formatTime(visit.actualCheckOut?.timestamp)}</td>
                    <td>{visit.visitDurationSeconds ? formatDuration(visit.visitDurationSeconds) : "-"}</td>
                    <td>{["PLANNED", "RESCHEDULED"].includes(visit.visitStatus) ? <select aria-label={`Set status for ${visit.customerName}`} value={visit.visitStatus} onChange={(event) => void changeVisitStatus(visit, event.target.value)}>{["PLANNED", "MISSED", "CANCELLED", "RESCHEDULED"].map((status) => <option key={status}>{status}</option>)}</select> : <span>{visit.visitStatus}</span>}</td>
                    <td>{visit.meetings?.length || 0}</td>
                    <td><button type="button" className="visit-map-button" disabled={visit.actualCheckIn?.latitude == null && visit.location?.latitude == null} onClick={() => openMap(visit.actualCheckIn?.latitude != null ? visit.actualCheckIn : visit.location)}><MapPin size={14} /> Map</button></td>
                    <td className="visit-row-actions"><button type="button" title="View details" onClick={() => setSelectedVisit(visit)}><Eye size={15} /></button>{["PLANNED", "RESCHEDULED"].includes(visit.visitStatus) && <><button type="button" title="Edit visit" onClick={() => openEditVisit(visit)}><Pencil size={15} /></button><button type="button" title="Delete visit" onClick={() => void deleteVisit(visit)}><Trash2 size={15} /></button></>}</td>
                  </tr>
                )) : <tr><td colSpan="11" className="visit-monitoring-empty">No visits match the selected filters.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="visit-monitoring-pagination">
            <span>Page {page} of {totalPages}</span>
            <div><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Next</button></div>
          </div>

          <section className="visit-report-tables">
            <div><h3>Date-wise / Executive-wise Report</h3>{report.byDate.map((row, index) => <p key={`${row._id.date}-${row._id.executive}-${index}`}>{formatDate(row._id.date)} · {row._id.executive || "Unassigned"} — {row.completed}/{row.total} completed, {row.pending} pending, {row.missed} missed, {row.meetings} meetings</p>)}</div>
            <div><h3>Executive Totals</h3>{report.byExecutive.map((row) => <p key={row._id}>{row._id || "Unassigned"} — {row.completed}/{row.total} completed, {row.pending} pending, {row.missed} missed, {row.meetings} meetings</p>)}</div>
          </section>
        </>
      ) : (
        <section className="visit-resource-manager">
          <div className="visit-resource-type-tabs">{["beats", "territories", "routes"].map((type) => <button key={type} type="button" className={resourceType === type ? "active" : ""} onClick={() => { setResourceType(type); setEditingResourceId(""); setResourceForm(resourceDefaults[type]); }}>{type}</button>)}</div>
          <form onSubmit={saveResource} className="visit-resource-form">
            <h2>{editingResourceId ? `Edit ${resourceTitle}` : `Create ${resourceTitle}`}</h2>
            {resourceType === "beats" && <><label>Beat Name *<input required value={resourceForm.beatName} onChange={(event) => setResourceForm({ ...resourceForm, beatName: event.target.value })} /></label><label>Territory *<select required value={resourceForm.territory} onChange={(event) => setResourceForm({ ...resourceForm, territory: event.target.value })}><option value="">Select territory</option>{resources.territories.map((territory) => <option key={territory._id} value={territory.territoryName}>{territory.territoryName}</option>)}</select></label><label>Customers (IDs/names, comma separated)<input value={resourceForm.customers} onChange={(event) => setResourceForm({ ...resourceForm, customers: event.target.value })} /></label></>}
            {resourceType === "territories" && <><label>Territory Name *<input required value={resourceForm.territoryName} onChange={(event) => setResourceForm({ ...resourceForm, territoryName: event.target.value })} /></label><label>Area<input value={resourceForm.area} onChange={(event) => setResourceForm({ ...resourceForm, area: event.target.value })} /></label></>}
            {resourceType === "routes" && <><label>Route Name *<input required value={resourceForm.routeName} onChange={(event) => setResourceForm({ ...resourceForm, routeName: event.target.value })} /></label><label>Territory *<select required value={resourceForm.territory} onChange={(event) => setResourceForm({ ...resourceForm, territory: event.target.value })}><option value="">Select territory</option>{resources.territories.map((territory) => <option key={territory._id} value={territory.territoryName}>{territory.territoryName}</option>)}</select></label><label>Beat<select value={resourceForm.beat} onChange={(event) => setResourceForm({ ...resourceForm, beat: event.target.value })}><option value="">Select beat</option>{resources.beats.map((beat) => <option key={beat._id} value={beat.beatName}>{beat.beatName}</option>)}</select></label><label>Route Details / Stop Order<input value={resourceForm.routeDetails} onChange={(event) => setResourceForm({ ...resourceForm, routeDetails: event.target.value })} /></label></>}
            <label>Assign Sales Executive<select value={resourceForm.assignedTo} onChange={(event) => setResourceForm({ ...resourceForm, assignedTo: event.target.value })}><option value="">Unassigned</option>{executives.map((user) => <option key={user._id} value={user.userId}>{user.name} · {user.userId}</option>)}</select></label>
            <label>Status<select value={resourceForm.status} onChange={(event) => setResourceForm({ ...resourceForm, status: event.target.value })}><option>ACTIVE</option><option>INACTIVE</option></select></label>
            <div><button type="submit" className="visit-monitoring-primary" disabled={saving}>{saving ? "Saving..." : editingResourceId ? "Update" : "Create"}</button>{editingResourceId && <button type="button" onClick={() => { setEditingResourceId(""); setResourceForm(resourceDefaults[resourceType]); }}>Cancel</button>}</div>
          </form>
          <div className="visit-resource-list"><h2>{resourceTitle} Records</h2>{resourceList.map((item) => {
            const label = item.beatName || item.territoryName || item.routeName;
            return <article key={item._id}><div><strong>{label}</strong><span>{item.territory || item.area || item.routeDetails || "-"} · {item.assignedTo || "Unassigned"} · {item.status}</span></div><div><button type="button" onClick={() => editResource(resourceType, item)}><Pencil size={15} /></button><button type="button" onClick={() => void deleteResource(resourceType, item)}><Trash2 size={15} /></button></div></article>;
          })}{!resourceList.length && <p>No {resourceTitle.toLowerCase()} records.</p>}</div>
        </section>
      )}

      {showVisitForm && (
        <div className="visit-modal-backdrop" role="presentation" onClick={() => setShowVisitForm(false)}>
          <form className="visit-modal" onSubmit={saveVisit} onClick={(event) => event.stopPropagation()}>
            <header><div><h2>{editingVisitId ? "Edit Assigned Visit" : "Assign Customer Visit"}</h2><p>Customer visit attendance is separate from employee attendance.</p></div><button type="button" onClick={() => setShowVisitForm(false)} aria-label="Close"><X /></button></header>
            <div className="visit-modal-grid">
              <label>Visit Type<select value={visitForm.visitType} onChange={(event) => setVisitForm({ ...visitForm, visitType: event.target.value })}><option>DEALER</option><option>PAINTER</option><option>RETAILER</option></select></label>
              <label>Customer Name *<input required value={visitForm.customerName} onChange={(event) => setVisitForm({ ...visitForm, customerName: event.target.value })} /></label>
              <label>Customer ID<input value={visitForm.customerId} onChange={(event) => setVisitForm({ ...visitForm, customerId: event.target.value })} /></label>
              <label>Customer Mobile<input value={visitForm.customerMobile} onChange={(event) => setVisitForm({ ...visitForm, customerMobile: event.target.value })} /></label>
              <label>Visit Date *<input required type="date" value={visitForm.visitDate} onChange={(event) => setVisitForm({ ...visitForm, visitDate: event.target.value })} /></label>
              <label>Visit Time<input type="time" value={visitForm.visitTime} onChange={(event) => setVisitForm({ ...visitForm, visitTime: event.target.value })} /></label>
              <label>Sales Executive *<select required value={visitForm.assignedTo} onChange={(event) => setVisitForm({ ...visitForm, assignedTo: event.target.value })}><option value="">Choose executive</option>{executives.map((user) => <option key={user._id} value={user.userId}>{user.name} · {user.userId}</option>)}</select></label>
              <label>Territory<select value={visitForm.territory} onChange={(event) => setVisitForm({ ...visitForm, territory: event.target.value })}><option value="">Select territory</option>{resources.territories.map((territory) => <option key={territory._id} value={territory.territoryName}>{territory.territoryName}</option>)}</select></label>
              <label>Beat<select value={visitForm.beat} onChange={(event) => setVisitForm({ ...visitForm, beat: event.target.value })}><option value="">Select beat</option>{resources.beats.map((beat) => <option key={beat._id} value={beat.beatName}>{beat.beatName}</option>)}</select></label>
              <label>Route<select value={visitForm.route} onChange={(event) => setVisitForm({ ...visitForm, route: event.target.value })}><option value="">Select route</option>{resources.routes.map((route) => <option key={route._id} value={route.routeName}>{route.routeName}</option>)}</select></label>
              <label>Customer Latitude<input type="number" step="any" min="-90" max="90" value={visitForm.latitude} onChange={(event) => setVisitForm({ ...visitForm, latitude: event.target.value })} /></label>
              <label>Customer Longitude<input type="number" step="any" min="-180" max="180" value={visitForm.longitude} onChange={(event) => setVisitForm({ ...visitForm, longitude: event.target.value })} /></label>
              <label className="full">Remarks<textarea value={visitForm.remarks} onChange={(event) => setVisitForm({ ...visitForm, remarks: event.target.value })} /></label>
            </div>
            <footer><button type="button" onClick={() => setShowVisitForm(false)}>Cancel</button><button type="submit" className="visit-monitoring-primary" disabled={saving}>{saving ? "Saving..." : editingVisitId ? "Save Changes" : "Assign Visit"}</button></footer>
          </form>
        </div>
      )}

      {selectedVisit && (
        <div className="visit-modal-backdrop" role="presentation" onClick={() => setSelectedVisit(null)}>
          <section className="visit-modal visit-detail-modal" role="dialog" aria-modal="true" aria-label="Visit details" onClick={(event) => event.stopPropagation()}>
            <header><div><h2>{selectedVisit.customerName}</h2><p>{selectedVisit.visitType} · {selectedVisit.assignedTo || "-"}</p></div><button type="button" onClick={() => setSelectedVisit(null)} aria-label="Close"><X /></button></header>
            <div className="visit-detail-grid"><span>Planned date/time</span><strong>{formatDate(selectedVisit.visitDate)} {selectedVisit.visitTime}</strong><span>Status</span><strong>{selectedVisit.visitStatus}</strong><span>Check-in</span><strong>{formatTime(selectedVisit.actualCheckIn?.timestamp)}</strong><span>Check-out</span><strong>{formatTime(selectedVisit.actualCheckOut?.timestamp)}</strong><span>Duration</span><strong>{selectedVisit.visitDurationSeconds ? formatDuration(selectedVisit.visitDurationSeconds) : "-"}</strong><span>Territory / Beat / Route</span><strong>{[selectedVisit.territory, selectedVisit.beat, selectedVisit.route].filter(Boolean).join(" / ") || "-"}</strong></div>
            <div className="visit-detail-locations"><button type="button" onClick={() => openMap(selectedVisit.actualCheckIn?.latitude != null ? selectedVisit.actualCheckIn : selectedVisit.location)}><MapPin size={14} /> Check-in / customer map</button>{selectedVisit.actualCheckOut?.latitude != null && <button type="button" onClick={() => openMap(selectedVisit.actualCheckOut)}><MapPin size={14} /> Check-out map</button>}</div>
            <h3>Customer Meetings ({selectedVisit.meetings?.length || 0})</h3>
            {(selectedVisit.meetings || []).map((meeting) => <article className="visit-detail-meeting" key={meeting._id}><div><strong>{meeting.customerName} · {meeting.customerMobile || "-"}</strong><small>{formatDate(meeting.meetingAt)} {formatTime(meeting.meetingAt)}</small><p>{meeting.meetingNotes || "No notes"}</p><small>Product: {meeting.productDiscussion || "-"} · Requirements: {meeting.customerRequirements || "-"}</small><small>Outcome: {meeting.meetingOutcome || "-"} · Follow-up: {meeting.followUpRequired ? formatDate(meeting.followUpDate) : "No"}</small></div><button type="button" title="Delete meeting (admin)" onClick={() => void deleteMeeting(selectedVisit, meeting)}><Trash2 size={15} /></button></article>)}
            {!selectedVisit.meetings?.length && <p>No meetings recorded for this visit.</p>}
          </section>
        </div>
      )}
    </section>
  );
}
