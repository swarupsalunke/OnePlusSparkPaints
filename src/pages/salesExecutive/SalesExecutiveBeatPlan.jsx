import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  CalendarDays,
  MapPin,
  Navigation,
  Clock,
  User,
  Route,
  X,
  Camera,
  LocateFixed,
  Play,
  Save,
  CheckCircle2,
  Plus,
  Pencil,
} from "lucide-react";
import { API_BASE_URL as configuredApiBaseUrl } from "../../config/api.js";
import "../../css/salesExecutive/SalesExecutiveBeatPlan.css";

const API_BASE_URL = configuredApiBaseUrl.replace(/\/+$/, "");
const BEAT_API_URL = `${API_BASE_URL}/api/sales-executive/beat`;
const VISIT_GPS_MAX_ACCURACY_METERS = Math.max(
  50,
  Number(import.meta.env.VITE_VISIT_GPS_MAX_ACCURACY_METERS) || 200
);

const getAuthHeaders = () => {
  const token = localStorage.getItem("token") || localStorage.getItem("authToken") || localStorage.getItem("accessToken");
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const localDateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const formatDateForInput = (date) => {
  if (!date) return "";
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return "";
  return parsedDate.toISOString().split("T")[0];
};

const toLocalDateTimeInput = (value) => {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const createEmptyMeeting = () => ({
  customerName: "",
  customerMobile: "",
  meetingAt: toLocalDateTimeInput(),
  meetingNotes: "",
  productDiscussion: "",
  customerRequirements: "",
  meetingOutcome: "",
  followUpRequired: false,
  followUpDate: "",
  remarks: "",
});

const getPhotoUrl = (path) =>
  /^(https?:\/\/|data:|blob:)/i.test(path) ? path : `${API_BASE_URL}/${path.replace(/^\/+/, "")}`;

const SalesExecutiveBeatPlan = () => {
  const [visits, setVisits] = useState([]);
  const [assignedRoutes, setAssignedRoutes] = useState([]);
  const [activeTab, setActiveTab] = useState("today");
  const [historyFilters, setHistoryFilters] = useState({ from: "", to: "", type: "", status: "", search: "" });
  const [historyPage, setHistoryPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [saving, setSaving] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [photoPreview, setPhotoPreview] = useState("");
  const [gpsCaptured, setGpsCaptured] = useState(false);
  const [meetingForm, setMeetingForm] = useState(createEmptyMeeting);
  const [editingMeetingId, setEditingMeetingId] = useState("");
  const photoInputRef = useRef(null);

  const [visitForm, setVisitForm] = useState({
    visitStatus: "PLANNED",
    meetingNotes: "",
    followUpDate: "",
    productDiscussion: "",
    orderBooking: "",
    collectionEntry: "",
    complaintRegistration: "",
    remarks: "",
    latitude: null,
    longitude: null,
  });

  const fetchTodayBeatPlan = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      setWarning("");
      const response = await axios.get(`${BEAT_API_URL}/my-visits`, { headers: getAuthHeaders() });
      if (!response.data?.success || !Array.isArray(response.data.data)) {
        throw new Error(response.data?.message || "Invalid beat plan response.");
      }
      const assignedVisits = response.data.data
        .sort((a, b) => (a.visitTime || "").localeCompare(b.visitTime || ""));
      setVisits(assignedVisits);
      setAssignedRoutes(response.data.routes || []);
      setWarning(response.data.warning || "");
    } catch (error) {
      console.error("Today's Beat Plan error:", error);
      setError(error.response?.data?.message || error.message || "Unable to load beat plan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTodayBeatPlan();
  }, [fetchTodayBeatPlan]);

  const todayVisits = useMemo(
    () => visits.filter((visit) => formatDateForInput(visit.visitDate) === localDateKey(new Date())),
    [visits]
  );
  const historyVisits = useMemo(() => {
    const search = historyFilters.search.trim().toLowerCase();
    return visits.filter((visit) => {
      const date = formatDateForInput(visit.visitDate);
      if (historyFilters.from && date < historyFilters.from) return false;
      if (historyFilters.to && date > historyFilters.to) return false;
      if (historyFilters.type && visit.visitType !== historyFilters.type) return false;
      if (historyFilters.status && visit.visitStatus !== historyFilters.status) return false;
      if (search && ![visit.customerName, visit.customerMobile, visit.customerId]
        .some((value) => String(value || "").toLowerCase().includes(search))) return false;
      return true;
    }).sort((a, b) => new Date(b.visitDate) - new Date(a.visitDate));
  }, [historyFilters, visits]);
  const historyPageSize = 10;
  const historyPages = Math.max(1, Math.ceil(historyVisits.length / historyPageSize));
  const paginatedHistoryVisits = historyVisits.slice(
    (historyPage - 1) * historyPageSize,
    historyPage * historyPageSize
  );

  useEffect(() => () => {
    if (photoPreview.startsWith("blob:")) URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  const getStatusLabel = (status) => {
    const statusMap = {
      PLANNED: "Planned",
      IN_PROGRESS: "In Progress",
      COMPLETED: "Completed",
      CANCELLED: "Cancelled",
      MISSED: "Missed",
      RESCHEDULED: "Rescheduled",
    };
    return statusMap[status] || status;
  };

  const handleNavigation = (visit) => {
    const rawLatitude = visit.location?.latitude;
    const rawLongitude = visit.location?.longitude;
    const latitude = Number(rawLatitude);
    const longitude = Number(rawLongitude);

    if (
      rawLatitude == null || rawLongitude == null ||
      rawLatitude === "" || rawLongitude === "" ||
      !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180
    ) {
      alert("Visit location is not available.");
      return;
    }

    window.open(
      `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const openVisitDetails = (visit) => {
    setSelectedVisit(visit);
    setPhotoPreview(visit.visitPhoto ? getPhotoUrl(visit.visitPhoto) : "");
    setGpsCaptured(false);
    setMeetingForm(createEmptyMeeting());
    setEditingMeetingId("");

    setVisitForm({
      visitStatus: visit.visitStatus || "PLANNED",
      meetingNotes: visit.meetingNotes || "",
      followUpDate: formatDateForInput(visit.followUpDate),
      productDiscussion: visit.productDiscussion || "",
      orderBooking: visit.orderBooking || "",
      collectionEntry: visit.collectionEntry || "",
      complaintRegistration: visit.complaintRegistration || "",
      remarks: visit.remarks || "",
      latitude:
        visit.gpsTracking?.lastLatitude ?? null,
      longitude:
        visit.gpsTracking?.lastLongitude ?? null,
    });
  };

  const closeVisitDetails = () => {
    if (saving || gpsLoading) return;
    setSelectedVisit(null);
    setPhotoPreview("");
    setGpsCaptured(false);
    setMeetingForm(createEmptyMeeting());
    setEditingMeetingId("");
    setVisitForm({
      visitStatus: "PLANNED",
      meetingNotes: "",
      followUpDate: "",
      productDiscussion: "",
      orderBooking: "",
      collectionEntry: "",
      complaintRegistration: "",
      remarks: "",
      latitude: null,
      longitude: null,
    });
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setVisitForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const captureGPS = () => {
    if (!navigator.geolocation) {
      alert("GPS is not supported by this browser.");
      return;
    }

    setGpsLoading(true);
    getVisitGps()
      .then((location) => {
        setVisitForm((previous) => ({ ...previous, ...location }));
        setGpsCaptured(true);
      })
      .catch((error) => {
        console.error("GPS error:", error);
        alert(error.message || "Unable to capture GPS location. Please allow location access.");
      })
      .finally(() => setGpsLoading(false));
  };

  const getVisitGps = () => new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("GPS is not supported by this browser."));
      return;
    }

    let bestPosition = null;
    let watchId = null;
    let settled = false;
    let timeoutId;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      if (watchId != null) navigator.geolocation.clearWatch(watchId);
      if (error) {
        reject(error);
      } else if (!bestPosition) {
        reject(new Error("Location unavailable. Enable precise location and retry."));
      } else if (bestPosition.coords.accuracy > VISIT_GPS_MAX_ACCURACY_METERS) {
        reject(new Error(`GPS accuracy is ±${Math.round(bestPosition.coords.accuracy)} m. Improve location accuracy and retry (maximum ±${VISIT_GPS_MAX_ACCURACY_METERS} m).`));
      } else {
        resolve({
          latitude: bestPosition.coords.latitude,
          longitude: bestPosition.coords.longitude,
          accuracy: bestPosition.coords.accuracy,
        });
      }
    };

    timeoutId = window.setTimeout(() => finish(), 20000);
    try {
      watchId = navigator.geolocation.watchPosition(
        (position) => {
          if (!Number.isFinite(position.coords.accuracy) || position.coords.accuracy < 0) return;
          if (!bestPosition || position.coords.accuracy < bestPosition.coords.accuracy) {
            bestPosition = position;
          }
          if (position.coords.accuracy <= 50) finish();
        },
        (error) => {
          if (error.code === error.PERMISSION_DENIED) finish(new Error("Location permission is required for customer visits."));
          else if (error.code === error.POSITION_UNAVAILABLE) finish(new Error("GPS location is unavailable."));
          else if (error.code === error.TIMEOUT && !bestPosition) finish(new Error("GPS request timed out. Retry with precise location enabled."));
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 25000 }
      );
    } catch (error) {
      finish(error);
    }
  });

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      alert("Please select a JPG, PNG or WEBP image up to 5 MB.");
      event.target.value = "";
      return;
    }

    setPhotoPreview(URL.createObjectURL(file));
  };

  const startVisit = async () => {
    if (!selectedVisit) return;

    try {
      setSaving(true);
      setGpsLoading(true);
      const location = await getVisitGps();
      setGpsLoading(false);

      const response = await axios.post(
        `${BEAT_API_URL}/${selectedVisit._id}/check-in`,
        location,
        { headers: getAuthHeaders() }
      );
      if (!response.data?.success || !response.data.visit) {
        throw new Error(response.data?.message || "Unable to start visit.");
      }

      setVisitForm((previous) => ({
        ...previous,
        ...location,
        visitStatus: "IN_PROGRESS",
      }));

      setSelectedVisit(response.data.visit);

      setVisits((previous) =>
        previous.map((visit) =>
          visit._id === response.data.visit._id
            ? response.data.visit
            : visit
        )
      );
    } catch (error) {
      console.error("Start visit error:", error);
      alert(error.response?.data?.message || error.message || "Unable to start visit.");
    } finally {
      setGpsLoading(false);
      setSaving(false);
    }
  };

  const checkOutVisit = async () => {
    if (!selectedVisit) return;
    try {
      setSaving(true);
      setGpsLoading(true);
      const location = await getVisitGps();
      setGpsLoading(false);
      const response = await axios.post(
        `${BEAT_API_URL}/${selectedVisit._id}/check-out`,
        location,
        { headers: getAuthHeaders() }
      );
      if (!response.data?.success || !response.data.visit) {
        throw new Error(response.data?.message || "Unable to check out of visit.");
      }
      setSelectedVisit(response.data.visit);
      setVisits((previous) => previous.map((visit) =>
        visit._id === response.data.visit._id ? response.data.visit : visit
      ));
      alert("Customer visit checked out successfully.");
    } catch (error) {
      console.error("Visit check-out error:", error);
      alert(error.response?.data?.message || error.message || "Unable to check out.");
    } finally {
      setGpsLoading(false);
      setSaving(false);
    }
  };

  const saveMeeting = async () => {
    if (!selectedVisit) return;
    try {
      setSaving(true);
      const url = `${BEAT_API_URL}/${selectedVisit._id}/meetings${editingMeetingId ? `/${editingMeetingId}` : ""}`;
      const response = await axios({
        method: editingMeetingId ? "put" : "post",
        url,
        data: meetingForm,
        headers: { ...getAuthHeaders(), "Content-Type": "application/json" },
      });
      const updatedVisit = response.data?.visit;
      if (!response.data?.success || !updatedVisit) {
        throw new Error(response.data?.message || "Unable to save meeting.");
      }
      setSelectedVisit(updatedVisit);
      setVisits((previous) => previous.map((visit) =>
        visit._id === updatedVisit._id ? updatedVisit : visit
      ));
      setMeetingForm(createEmptyMeeting());
      setEditingMeetingId("");
    } catch (error) {
      console.error("Save customer meeting error:", error);
      alert(error.response?.data?.message || error.message || "Unable to save meeting.");
    } finally {
      setSaving(false);
    }
  };

  const editMeeting = (meeting) => {
    setEditingMeetingId(meeting._id);
    setMeetingForm({
      customerName: meeting.customerName || "",
      customerMobile: meeting.customerMobile || "",
      meetingAt: toLocalDateTimeInput(meeting.meetingAt),
      meetingNotes: meeting.meetingNotes || "",
      productDiscussion: meeting.productDiscussion || "",
      customerRequirements: meeting.customerRequirements || "",
      meetingOutcome: meeting.meetingOutcome || "",
      followUpRequired: Boolean(meeting.followUpRequired),
      followUpDate: formatDateForInput(meeting.followUpDate),
      remarks: meeting.remarks || "",
    });
  };

  const saveVisitDetails = async () => {
    if (!selectedVisit) return;
    if (!["IN_PROGRESS", "COMPLETED"].includes(selectedVisit.visitStatus)) {
      alert("Check in to the customer visit before saving visit activity.");
      return;
    }

    try {
      setSaving(true);

      const formData = new FormData();

      formData.append("meetingNotes", visitForm.meetingNotes);
      formData.append("followUpDate", visitForm.followUpDate);
      formData.append("productDiscussion", visitForm.productDiscussion);
      formData.append("orderBooking", visitForm.orderBooking);
      formData.append("collectionEntry", visitForm.collectionEntry);
      formData.append(
        "complaintRegistration",
        visitForm.complaintRegistration
      );
      formData.append("remarks", visitForm.remarks);

      if (
        gpsCaptured &&
        visitForm.latitude !== null &&
        visitForm.longitude !== null
      ) {
        formData.append("latitude", visitForm.latitude);
        formData.append("longitude", visitForm.longitude);
      }

      const photoFile = photoInputRef.current?.files?.[0];
      if (photoFile) {
        formData.append("visitPhoto", photoFile);
      }

      const response = await axios.patch(
        `${BEAT_API_URL}/${selectedVisit._id}/details`,
        formData,
        {
          headers: getAuthHeaders(),
        }
      );

      if (response.data?.success && response.data.visit) {
        const updatedVisit = response.data.visit;

        setSelectedVisit(updatedVisit);

        setVisits((previous) =>
          previous.map((visit) =>
            visit._id === updatedVisit._id ? updatedVisit : visit
          )
        );

        setPhotoPreview(updatedVisit.visitPhoto ? getPhotoUrl(updatedVisit.visitPhoto) : "");
        setGpsCaptured(false);
        if (photoInputRef.current) photoInputRef.current.value = "";

        alert("Visit details saved successfully.");
      } else {
        throw new Error(response.data?.message || "Unable to save visit details.");
      }
    } catch (error) {
      console.error("Save visit details error:", error);
      alert(
        error.response?.data?.message || error.message || "Unable to save visit details."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="sales-executive-beat-plan">
      <div className="sales-executive-beat-plan-header">
        <div>
          <h1>Today's Beat Plan</h1>
          <p>View your today's assigned dealer and painter visits.</p>
        </div>

        <div className="sales-executive-beat-plan-date">
          <CalendarDays size={18} />
          <span>
            {new Date().toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </span>
        </div>
      </div>

      {warning && <p className="sales-executive-beat-plan-warning" role="status">{warning}</p>}
      <nav className="beat-plan-tabs" aria-label="Beat plan">
        <button type="button" className={activeTab === "today" ? "active" : ""} onClick={() => setActiveTab("today")}>Today's Plan</button>
        <button type="button" className={activeTab === "history" ? "active" : ""} onClick={() => setActiveTab("history")}>Visit History</button>
      </nav>
      {activeTab === "today" && assignedRoutes.length > 0 && (
        <section className="beat-assigned-routes">
          <h2>Assigned Routes</h2>
          <div>{assignedRoutes.map((route) => (
            <article key={route._id}>
              <strong>{route.routeName}</strong>
              <span>{route.territory} · {route.beat || "No beat linked"}</span>
              {route.routeDetails && <small>{route.routeDetails}</small>}
            </article>
          ))}</div>
        </section>
      )}
      {activeTab === "history" ? (
        <section className="beat-history">
          <div className="beat-history-filters">
            <label>From<input type="date" value={historyFilters.from} onChange={(event) => { setHistoryPage(1); setHistoryFilters({ ...historyFilters, from: event.target.value }); }} /></label>
            <label>To<input type="date" value={historyFilters.to} onChange={(event) => { setHistoryPage(1); setHistoryFilters({ ...historyFilters, to: event.target.value }); }} /></label>
            <label>Visit Type<select value={historyFilters.type} onChange={(event) => { setHistoryPage(1); setHistoryFilters({ ...historyFilters, type: event.target.value }); }}><option value="">All types</option><option value="DEALER">Dealer</option><option value="PAINTER">Painter</option><option value="RETAILER">Retailer</option></select></label>
            <label>Status<select value={historyFilters.status} onChange={(event) => { setHistoryPage(1); setHistoryFilters({ ...historyFilters, status: event.target.value }); }}><option value="">All statuses</option>{["PLANNED", "IN_PROGRESS", "COMPLETED", "MISSED", "CANCELLED", "RESCHEDULED"].map((status) => <option key={status}>{status}</option>)}</select></label>
            <label>Search<input type="search" placeholder="Customer name, ID, mobile" value={historyFilters.search} onChange={(event) => { setHistoryPage(1); setHistoryFilters({ ...historyFilters, search: event.target.value }); }} /></label>
          </div>
          {loading ? <div className="sales-executive-beat-plan-empty">Loading visit history...</div> : paginatedHistoryVisits.length ? (
            <div className="beat-history-table-wrap">
              <table className="beat-history-table">
                <thead><tr><th>Date</th><th>Customer</th><th>Type</th><th>Start</th><th>End</th><th>Duration</th><th>Status</th><th>Meetings</th><th>Location</th><th>Details</th></tr></thead>
                <tbody>{paginatedHistoryVisits.map((visit) => (
                  <tr key={visit._id}>
                    <td>{formatDateForInput(visit.visitDate)}<small>{visit.visitTime || "-"}</small></td>
                    <td>{visit.customerName}<small>{visit.customerMobile || visit.customerId || "-"}</small></td>
                    <td>{visit.visitType}</td>
                    <td>{visit.actualCheckIn?.timestamp ? new Date(visit.actualCheckIn.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "-"}</td>
                    <td>{visit.actualCheckOut?.timestamp ? new Date(visit.actualCheckOut.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "-"}</td>
                    <td>{visit.visitDurationSeconds ? `${Math.floor(visit.visitDurationSeconds / 3600)}h ${Math.floor((visit.visitDurationSeconds % 3600) / 60)}m` : "-"}</td>
                    <td>{getStatusLabel(visit.visitStatus)}</td>
                    <td>{visit.meetings?.length || 0}</td>
                    <td><button type="button" onClick={() => handleNavigation({ ...visit, location: visit.actualCheckIn?.latitude != null ? visit.actualCheckIn : visit.location })}>Map</button></td>
                    <td><button type="button" onClick={() => openVisitDetails(visit)}>View</button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <div className="sales-executive-beat-plan-empty">No assigned visits match these filters.</div>}
          <div className="beat-history-pagination"><span>{historyVisits.length} visit(s) · Page {historyPage} of {historyPages}</span><div><button type="button" disabled={historyPage <= 1} onClick={() => setHistoryPage((value) => value - 1)}>Previous</button><button type="button" disabled={historyPage >= historyPages} onClick={() => setHistoryPage((value) => value + 1)}>Next</button></div></div>
        </section>
      ) : loading ? (
        <div className="sales-executive-beat-plan-empty">
          Loading today's beat plan...
        </div>
      ) : error ? (
        <div className="sales-executive-beat-plan-empty" role="alert">
          <p>{error}</p>
          <button type="button" className="sales-executive-beat-plan-details-button" onClick={fetchTodayBeatPlan}>
            Retry
          </button>
        </div>
      ) : todayVisits.length === 0 ? (
        <div className="sales-executive-beat-plan-empty">
          <CalendarDays size={40} />
          <h3>No visits planned for today</h3>
          <p>No visits are currently assigned to you.</p>
        </div>
      ) : (
        <div className="sales-executive-beat-plan-list">
          {todayVisits.map((visit, index) => (
            <div
              className="sales-executive-beat-plan-card"
              key={visit._id}
            >
              <div className="sales-executive-beat-plan-sequence">
                {index + 1}
              </div>

              <div className="sales-executive-beat-plan-info">
                <div className="sales-executive-beat-plan-top">
                  <span
                    className={`sales-executive-beat-plan-type ${
                      visit.visitType === "PAINTER" ? "painter" : "dealer"
                    }`}
                  >
                    {visit.visitType === "PAINTER"
                      ? "Painter"
                      : visit.visitType === "RETAILER"
                      ? "Retailer"
                      : "Dealer"}
                  </span>

                  <span
                    className={`sales-executive-beat-plan-status ${visit.visitStatus?.toLowerCase()}`}
                  >
                    {getStatusLabel(visit.visitStatus)}
                  </span>
                </div>

                <h3>{visit.customerName}</h3>

                <div className="sales-executive-beat-plan-details">
                  <span>
                    <Clock size={15} />
                    {visit.visitTime || "-"}
                  </span>

                  <span>
                    <MapPin size={15} />
                    {visit.territory || "-"}
                  </span>

                  <span>
                    <Route size={15} />
                    {visit.beat || "-"}
                  </span>

                  <span>
                    <User size={15} />
                    {visit.assignedTo || "-"}
                  </span>
                </div>

                <div className="sales-executive-beat-plan-route">
                  <strong>Route:</strong> {visit.route || "Not assigned"}
                  <span>{visit.meetings?.length || 0} customer meeting(s)</span>
                </div>
              </div>

              <div className="sales-executive-beat-plan-actions">
                <button
                  type="button"
                  className="sales-executive-beat-plan-details-button"
                  onClick={() => openVisitDetails(visit)}
                >
                  View Details
                </button>

                <button
                  type="button"
                  className="sales-executive-beat-plan-navigation"
                  onClick={() => handleNavigation(visit)}
                >
                  <Navigation size={17} />
                  Navigate
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedVisit && (
        <div
          className="sales-executive-beat-plan-modal-overlay"
          onClick={closeVisitDetails}
        >
          <div
            className="sales-executive-beat-plan-modal sales-executive-beat-plan-visit-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="beat-visit-details-title"
          >
            <div className="sales-executive-beat-plan-modal-header">
              <div>
                <h2 id="beat-visit-details-title">Visit Details</h2>
                <p>{selectedVisit.customerName}</p>
              </div>

              <button
                type="button"
                className="sales-executive-beat-plan-modal-close"
                onClick={closeVisitDetails}
                aria-label="Close visit details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="sales-executive-beat-plan-modal-content">
              <div className="sales-executive-beat-plan-detail-row">
                <span>Visit Type</span>
                <strong>
                  {selectedVisit.visitType === "PAINTER"
                    ? "Painter"
                    : selectedVisit.visitType === "RETAILER"
                    ? "Retailer"
                    : "Dealer"}
                </strong>
              </div>

              <div className="sales-executive-beat-plan-detail-row">
                <span>Customer Name</span>
                <strong>{selectedVisit.customerName || "-"}</strong>
              </div>

              <div className="sales-executive-beat-plan-detail-row">
                <span>Customer ID</span>
                <strong>{selectedVisit.customerId || "-"}</strong>
              </div>

              <div className="sales-executive-beat-plan-detail-row">
                <span>Customer Mobile</span>
                <strong>{selectedVisit.customerMobile || "-"}</strong>
              </div>

              <div className="sales-executive-beat-plan-detail-row">
                <span>Territory</span>
                <strong>{selectedVisit.territory || "-"}</strong>
              </div>

              <div className="sales-executive-beat-plan-detail-row">
                <span>Beat</span>
                <strong>{selectedVisit.beat || "-"}</strong>
              </div>

              <div className="sales-executive-beat-plan-detail-row">
                <span>Route</span>
                <strong>{selectedVisit.route || "-"}</strong>
              </div>

              <div className="sales-executive-beat-plan-detail-row">
                <span>Visit Date</span>
                <strong>
                  {selectedVisit.visitDate
                    ? new Date(selectedVisit.visitDate).toLocaleDateString(
                        "en-IN",
                        {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          timeZone: "UTC",
                        }
                      )
                    : "-"}
                </strong>
              </div>

              <div className="sales-executive-beat-plan-detail-row">
                <span>Visit Time</span>
                <strong>{selectedVisit.visitTime || "-"}</strong>
              </div>

              <div className="sales-executive-beat-plan-detail-row">
                <span>Assigned To</span>
                <strong>{selectedVisit.assignedTo || "-"}</strong>
              </div>

              <div className="sales-executive-beat-plan-detail-row">
                <span>Status</span>
                <strong>{getStatusLabel(selectedVisit.visitStatus)}</strong>
              </div>

              <div className="sales-executive-beat-plan-detail-row">
                <span>Visit Check-In</span>
                <strong>
                  {selectedVisit.actualCheckIn?.timestamp
                    ? new Date(selectedVisit.actualCheckIn.timestamp).toLocaleString("en-IN")
                    : "-"}
                </strong>
              </div>

              <div className="sales-executive-beat-plan-detail-row">
                <span>Visit Check-Out</span>
                <strong>
                  {selectedVisit.actualCheckOut?.timestamp
                    ? new Date(selectedVisit.actualCheckOut.timestamp).toLocaleString("en-IN")
                    : "-"}
                </strong>
              </div>

              <div className="sales-executive-beat-plan-during-visit">
                <div className="sales-executive-beat-plan-section-title">
                  <h3>During Visit</h3>
                  <p>Update visit activity and customer meeting details.</p>
                </div>

                {visitForm.visitStatus === "PLANNED" && (
                  <button
                    type="button"
                    className="sales-executive-beat-plan-start-button"
                    onClick={startVisit}
                    disabled={saving}
                  >
                    <Play size={17} />
                    {saving ? "Starting..." : "Start Visit"}
                  </button>
                )}

                {visitForm.visitStatus === "IN_PROGRESS" && (
                  <button
                    type="button"
                    className="sales-executive-beat-plan-start-button"
                    onClick={checkOutVisit}
                    disabled={saving || gpsLoading}
                  >
                    <CheckCircle2 size={17} />
                    {gpsLoading ? "Getting GPS..." : saving ? "Checking out..." : "Check Out of Visit"}
                  </button>
                )}

                <section className="beat-customer-meetings">
                  <div className="sales-executive-beat-plan-section-title">
                    <h3>Customer Meetings ({selectedVisit.meetings?.length || 0})</h3>
                    <p>Add separate meeting records; previous meetings stay saved.</p>
                  </div>
                  {(selectedVisit.meetings || []).map((meeting) => (
                    <article className="beat-customer-meeting-card" key={meeting._id}>
                      <div>
                        <strong>{meeting.customerName}</strong>
                        <span>{meeting.customerMobile || "-"} · {meeting.meetingAt ? new Date(meeting.meetingAt).toLocaleString("en-IN") : "-"}</span>
                        {meeting.meetingNotes && <p>{meeting.meetingNotes}</p>}
                        {meeting.meetingOutcome && <small>Outcome: {meeting.meetingOutcome}</small>}
                        {meeting.followUpRequired && <small>Follow-up: {meeting.followUpDate ? new Date(meeting.followUpDate).toLocaleDateString("en-IN") : "Required"}</small>}
                      </div>
                      {["IN_PROGRESS", "COMPLETED"].includes(visitForm.visitStatus) && (
                        <button type="button" onClick={() => editMeeting(meeting)} aria-label={`Edit meeting with ${meeting.customerName}`}>
                          <Pencil size={15} />
                        </button>
                      )}
                    </article>
                  ))}
                  {(visitForm.visitStatus === "IN_PROGRESS" || editingMeetingId) && (
                    <div className="beat-meeting-form">
                      <h4>{editingMeetingId ? "Edit meeting" : "Add customer meeting"}</h4>
                      <label>Customer Name *<input value={meetingForm.customerName} onChange={(event) => setMeetingForm((value) => ({ ...value, customerName: event.target.value }))} /></label>
                      <label>Mobile Number<input value={meetingForm.customerMobile} onChange={(event) => setMeetingForm((value) => ({ ...value, customerMobile: event.target.value }))} /></label>
                      <label>Meeting Date & Time *<input type="datetime-local" value={meetingForm.meetingAt} onChange={(event) => setMeetingForm((value) => ({ ...value, meetingAt: event.target.value }))} /></label>
                      <label>Meeting Notes<textarea value={meetingForm.meetingNotes} onChange={(event) => setMeetingForm((value) => ({ ...value, meetingNotes: event.target.value }))} /></label>
                      <label>Product Discussion<textarea value={meetingForm.productDiscussion} onChange={(event) => setMeetingForm((value) => ({ ...value, productDiscussion: event.target.value }))} /></label>
                      <label>Customer Requirements<textarea value={meetingForm.customerRequirements} onChange={(event) => setMeetingForm((value) => ({ ...value, customerRequirements: event.target.value }))} /></label>
                      <label>Meeting Outcome<textarea value={meetingForm.meetingOutcome} onChange={(event) => setMeetingForm((value) => ({ ...value, meetingOutcome: event.target.value }))} /></label>
                      <label className="beat-meeting-follow-up">
                        <input type="checkbox" checked={meetingForm.followUpRequired} onChange={(event) => setMeetingForm((value) => ({ ...value, followUpRequired: event.target.checked }))} />
                        Follow-up required
                      </label>
                      {meetingForm.followUpRequired && (
                        <label>Follow-up Date<input type="date" value={meetingForm.followUpDate} onChange={(event) => setMeetingForm((value) => ({ ...value, followUpDate: event.target.value }))} /></label>
                      )}
                      <label>Remarks<textarea value={meetingForm.remarks} onChange={(event) => setMeetingForm((value) => ({ ...value, remarks: event.target.value }))} /></label>
                      <div className="beat-meeting-actions">
                        {editingMeetingId && (
                          <button type="button" onClick={() => { setEditingMeetingId(""); setMeetingForm(createEmptyMeeting()); }}>Cancel edit</button>
                        )}
                        <button type="button" onClick={saveMeeting} disabled={saving || !meetingForm.customerName.trim() || !meetingForm.meetingAt}>
                          <Plus size={15} /> {saving ? "Saving..." : editingMeetingId ? "Update Meeting" : "Add Meeting"}
                        </button>
                      </div>
                    </div>
                  )}
                  {visitForm.visitStatus !== "IN_PROGRESS" && !selectedVisit.meetings?.length && <p>No customer meetings recorded.</p>}
                </section>

                <div className="sales-executive-beat-plan-form-grid">
                  <div className="sales-executive-beat-plan-form-group">
                    <label htmlFor="beat-follow-up-date">Follow-up Date</label>
                    <input
                      id="beat-follow-up-date"
                      type="date"
                      name="followUpDate"
                      value={visitForm.followUpDate}
                      onChange={handleFormChange}
                    />
                  </div>

                  <div className="sales-executive-beat-plan-form-group full-width">
                    <label htmlFor="beat-meeting-notes">Meeting Notes</label>
                    <textarea
                      id="beat-meeting-notes"
                      name="meetingNotes"
                      value={visitForm.meetingNotes}
                      onChange={handleFormChange}
                      placeholder="Enter meeting notes"
                      rows="3"
                    />
                  </div>

                  <div className="sales-executive-beat-plan-form-group full-width">
                    <label htmlFor="beat-product-discussion">Product Discussion</label>
                    <textarea
                      id="beat-product-discussion"
                      name="productDiscussion"
                      value={visitForm.productDiscussion}
                      onChange={handleFormChange}
                      placeholder="Enter products discussed"
                      rows="3"
                    />
                  </div>

                  <div className="sales-executive-beat-plan-form-group full-width">
                    <label htmlFor="beat-order-booking">Order Booking</label>
                    <textarea
                      id="beat-order-booking"
                      name="orderBooking"
                      value={visitForm.orderBooking}
                      onChange={handleFormChange}
                      placeholder="Enter order booking details"
                      rows="3"
                    />
                  </div>

                  <div className="sales-executive-beat-plan-form-group full-width">
                    <label htmlFor="beat-collection-entry">Collection Entry</label>
                    <textarea
                      id="beat-collection-entry"
                      name="collectionEntry"
                      value={visitForm.collectionEntry}
                      onChange={handleFormChange}
                      placeholder="Enter collection details"
                      rows="3"
                    />
                  </div>

                  <div className="sales-executive-beat-plan-form-group full-width">
                    <label htmlFor="beat-complaint-registration">Complaint Registration</label>
                    <textarea
                      id="beat-complaint-registration"
                      name="complaintRegistration"
                      value={visitForm.complaintRegistration}
                      onChange={handleFormChange}
                      placeholder="Enter complaint details"
                      rows="3"
                    />
                  </div>

                  <div className="sales-executive-beat-plan-form-group full-width">
                    <label htmlFor="beat-remarks">Remarks</label>
                    <textarea
                      id="beat-remarks"
                      name="remarks"
                      value={visitForm.remarks}
                      onChange={handleFormChange}
                      placeholder="Enter visit remarks"
                      rows="3"
                    />
                  </div>
                </div>

                <div className="sales-executive-beat-plan-gps-section">
                  <div className="sales-executive-beat-plan-gps-header">
                    <div>
                      <h4>GPS Capture</h4>
                      <p>
                        {visitForm.latitude !== null &&
                        visitForm.longitude !== null
                          ? `${visitForm.latitude}, ${visitForm.longitude}`
                          : "Location not captured"}
                      </p>
                    </div>

                    <button
                      type="button"
                      className="sales-executive-beat-plan-gps-button"
                      onClick={captureGPS}
                      disabled={gpsLoading || saving}
                    >
                      <LocateFixed size={17} />
                      {gpsLoading ? "Capturing..." : "Capture GPS"}
                    </button>
                  </div>
                </div>

                <div className="sales-executive-beat-plan-photo-section">
                  <div className="sales-executive-beat-plan-photo-header">
                    <div>
                      <h4>Photo Capture</h4>
                      <p>Capture or upload visit photo.</p>
                    </div>

                    <button
                      type="button"
                      className="sales-executive-beat-plan-photo-button"
                      onClick={() => photoInputRef.current?.click()}
                      disabled={saving}
                    >
                      <Camera size={17} />
                      Capture Photo
                    </button>

                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handlePhotoChange}
                      hidden
                    />
                  </div>

                  {photoPreview && (
                    <div className="sales-executive-beat-plan-photo-preview">
                      <img src={photoPreview} alt="Visit" />
                    </div>
                  )}
                </div>

                <div className="sales-executive-beat-plan-modal-actions">
                  <button
                    type="button"
                    className="sales-executive-beat-plan-navigation"
                    onClick={() => handleNavigation(selectedVisit)}
                  >
                    <Navigation size={17} />
                    Navigate
                  </button>

                  {["IN_PROGRESS", "COMPLETED"].includes(selectedVisit.visitStatus) && (
                    <button
                      type="button"
                      className="sales-executive-beat-plan-save-button"
                      onClick={saveVisitDetails}
                      disabled={saving || gpsLoading}
                    >
                      <Save size={17} />
                      {saving ? "Saving..." : "Save Visit Details"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SalesExecutiveBeatPlan;
