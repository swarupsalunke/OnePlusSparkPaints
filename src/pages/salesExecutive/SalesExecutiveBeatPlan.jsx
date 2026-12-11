import React, { useCallback, useEffect, useRef, useState } from "react";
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
} from "lucide-react";
import { API_BASE_URL as configuredApiBaseUrl } from "../../config/api.js";
import "../../css/salesExecutive/SalesExecutiveBeatPlan.css";

const API_BASE_URL = configuredApiBaseUrl.replace(/\/+$/, "");
const BEAT_API_URL = `${API_BASE_URL}/api/sales-executive/beat`;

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

const getPhotoUrl = (path) =>
  /^(https?:\/\/|data:|blob:)/i.test(path) ? path : `${API_BASE_URL}/${path.replace(/^\/+/, "")}`;

const SalesExecutiveBeatPlan = () => {
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [saving, setSaving] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [photoPreview, setPhotoPreview] = useState("");
  const [gpsCaptured, setGpsCaptured] = useState(false);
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
      const today = localDateKey(new Date());
      const todayVisits = response.data.data
        .filter((visit) => formatDateForInput(visit.visitDate) === today)
        .sort((a, b) => (a.visitTime || "").localeCompare(b.visitTime || ""));
      setVisits(todayVisits);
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

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setVisitForm((previous) => ({
          ...previous,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }));
        setGpsCaptured(true);
        setGpsLoading(false);
      },
      (error) => {
        console.error("GPS error:", error);
        setGpsLoading(false);
        alert("Unable to capture GPS location. Please allow location access.");
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  };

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

      const response = await axios.patch(
        `${BEAT_API_URL}/${selectedVisit._id}/start`,
        {},
        { headers: getAuthHeaders() }
      );
      if (!response.data?.success || !response.data.visit) {
        throw new Error(response.data?.message || "Unable to start visit.");
      }

      setVisitForm((previous) => ({
        ...previous,
        visitStatus: "IN_PROGRESS",
      }));

      setSelectedVisit((previous) => ({
        ...previous,
        visitStatus: "IN_PROGRESS",
      }));

      setVisits((previous) =>
        previous.map((visit) =>
          visit._id === selectedVisit._id
            ? { ...visit, visitStatus: "IN_PROGRESS" }
            : visit
        )
      );
    } catch (error) {
      console.error("Start visit error:", error);
      alert(error.response?.data?.message || error.message || "Unable to start visit.");
    } finally {
      setSaving(false);
    }
  };

  const saveVisitDetails = async () => {
    if (!selectedVisit) return;

    try {
      setSaving(true);

      const formData = new FormData();

      formData.append("visitStatus", visitForm.visitStatus);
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
      {loading ? (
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
      ) : visits.length === 0 ? (
        <div className="sales-executive-beat-plan-empty">
          <CalendarDays size={40} />
          <h3>No visits planned for today</h3>
          <p>No visits are currently assigned to you.</p>
        </div>
      ) : (
        <div className="sales-executive-beat-plan-list">
          {visits.map((visit, index) => (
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
                <strong>{getStatusLabel(visitForm.visitStatus)}</strong>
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

                <div className="sales-executive-beat-plan-form-grid">
                  <div className="sales-executive-beat-plan-form-group">
                    <label htmlFor="beat-visit-status">Visit Status</label>
                    <select
                      id="beat-visit-status"
                      name="visitStatus"
                      value={visitForm.visitStatus}
                      onChange={handleFormChange}
                    >
                      <option value="PLANNED">Planned</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="CANCELLED">Cancelled</option>
                      <option value="MISSED">Missed</option>
                      <option value="RESCHEDULED">Rescheduled</option>
                    </select>
                  </div>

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

                  <button
                    type="button"
                    className="sales-executive-beat-plan-save-button"
                    onClick={saveVisitDetails}
                    disabled={saving || gpsLoading}
                  >
                    <Save size={17} />
                    {saving ? "Saving..." : "Save Visit Details"}
                  </button>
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
