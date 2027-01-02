import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Users,
  X,
  Download,
  Eye,
  Route as RouteIcon,
} from "lucide-react";
import "../../css/superadmin/salesVisitPlanning.css";
import { API_BASE_URL } from "../../config/api";
import { getMediaUrl } from "../../utils/mediaUrl";
import SalesVisitMonitoring from "./SalesVisitMonitoring";

const ATTENDANCE_API = `${API_BASE_URL}/api/hr/attendance/sales-executives`;
const USERS_API = `${API_BASE_URL}/api/users`;
const auth = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token") || ""}` },
});

const formatDate = (value) => {
  if (!value) return "-";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatDuration = (seconds) => {
  const minutes = Math.max(0, Math.floor(Number(seconds || 0) / 60));
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};

const getWorkingSeconds = (record) => {
  if (Number(record.workingTimeSeconds) > 0) return Number(record.workingTimeSeconds);
  if (!record.checkIn?.timestamp) return 0;
  const end = record.checkOut?.timestamp
    ? new Date(record.checkOut.timestamp).getTime()
    : record.status === "CHECKED_IN" ? Date.now() : 0;
  return end > 0 ? Math.max(0, (end - new Date(record.checkIn.timestamp).getTime()) / 1000) : 0;
};

const openMap = (latitude, longitude) => {
  if (latitude == null || longitude == null) {
    alert("Location is not available for this attendance record.");
    return;
  }
  window.open(
    `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`,
    "_blank",
    "noopener,noreferrer"
  );
};

export default function SalesVisitPlanning() {
  const [activeView, setActiveView] = useState("attendance");
  const [attendance, setAttendance] = useState([]);
  const [salesExecutives, setSalesExecutives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({
    from: "",
    to: "",
    salesExecutive: "",
    status: "",
    search: "",
  });
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectedSelfie, setSelectedSelfie] = useState(null);
  const pageSize = 10;

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [attendanceResponse, usersResponse] = await Promise.all([
        axios.get(ATTENDANCE_API, auth()),
        axios.get(USERS_API, auth()),
      ]);

      setAttendance(attendanceResponse.data.attendance || []);
      setSalesExecutives(
        (usersResponse.data.users || []).filter(
          (user) => user.role === "SALES_EXECUTIVE" && user.status !== "INACTIVE"
        )
      );
    } catch (loadError) {
      setError(
        loadError.response?.data?.message ||
          loadError.message ||
          "Unable to load attendance records."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [filters]);

  const filteredAttendance = useMemo(() => {
    const search = filters.search.trim().toLowerCase();
    return attendance.filter((record) => {
      const executive = record.salesExecutive || {};
      if (filters.from && record.date < filters.from) return false;
      if (filters.to && record.date > filters.to) return false;
      if (
        filters.salesExecutive &&
        String(record.salesExecutive?._id || "") !== String(filters.salesExecutive)
      ) return false;
      if (filters.status && record.status !== filters.status) return false;
      if (
        search &&
        ![executive.name, executive.userId, executive.mobile]
          .some((value) => String(value || "").toLowerCase().includes(search))
      ) return false;
      return true;
    });
  }, [attendance, filters]);

  const totalPages = Math.max(1, Math.ceil(filteredAttendance.length / pageSize));
  const paginatedAttendance = filteredAttendance.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  const today = new Date().toLocaleDateString("en-CA");
  const todayRecords = filteredAttendance.filter((record) => record.date === today);
  const checkedIn = todayRecords.filter((record) => record.status === "CHECKED_IN").length;
  const checkedOut = todayRecords.filter((record) => record.status === "CHECKED_OUT").length;

  const resetFilters = () =>
    setFilters({ from: "", to: "", salesExecutive: "", status: "", search: "" });

  const toggleSelection = (id) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : [...current, id]
    );
  };

  const toggleAllVisible = () => {
    const visibleIds = paginatedAttendance.map((record) => record._id);
    const allVisibleSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    setSelectedIds((current) =>
      allVisibleSelected
        ? current.filter((id) => !visibleIds.includes(id))
        : [...new Set([...current, ...visibleIds])]
    );
  };

  const exportExcel = () => {
    const exportRows = (selectedIds.length
      ? filteredAttendance.filter((record) => selectedIds.includes(record._id))
      : filteredAttendance
    ).map((record) => {
      const executive = record.salesExecutive || {};
      const history = record.locationHistory || [];
      return {
        "Sales Executive": executive.name || "-",
        "Executive ID": executive.userId || "-",
        "Mobile": executive.mobile || "-",
        Date: record.date || "-",
        Status: record.status === "CHECKED_OUT" ? "Checked Out" : "Checked In",
        "Check-in Time": formatTime(record.checkIn?.timestamp),
        "Check-in Latitude": record.checkIn?.latitude ?? "-",
        "Check-in Longitude": record.checkIn?.longitude ?? "-",
        "Check-out Time": formatTime(record.checkOut?.timestamp),
        "Check-out Latitude": record.checkOut?.latitude ?? "-",
        "Check-out Longitude": record.checkOut?.longitude ?? "-",
        "Live Latitude": record.liveLocation?.latitude ?? "-",
        "Live Longitude": record.liveLocation?.longitude ?? "-",
        "Location Updates": history.length,
        "Traveled Distance (KM)": Number(record.traveledDistanceKm || 0).toFixed(2),
        Remarks: record.checkIn?.remarks || "-",
        "Route History": history.map((point) =>
          `${point.latitude},${point.longitude} (${formatTime(point.updatedAt)})`
        ).join(" | "),
      };
    });

    if (!exportRows.length) {
      alert("No attendance records available to export.");
      return;
    }

    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Attendance");
    const filename = `sales-executive-attendance-${new Date().toISOString().slice(0, 10)}.xlsx`;
    XLSX.writeFile(workbook, filename);
  };

  const openRouteMap = (record) => {
    const points = (record.locationHistory || []).filter(
      (point) => point.latitude != null && point.longitude != null
    );
    const checkIn = record.checkIn?.latitude != null
      ? [record.checkIn.latitude, record.checkIn.longitude]
      : null;
    const checkOut = record.checkOut?.latitude != null
      ? [record.checkOut.latitude, record.checkOut.longitude]
      : null;

    if (!checkIn && points.length === 0) {
      alert("No location route is available for this attendance record.");
      return;
    }

    const origin = checkIn || [points[0].latitude, points[0].longitude];
    const destination = checkOut || (
      points.length ? [points[points.length - 1].latitude, points[points.length - 1].longitude] : origin
    );
    const waypoints = points
      .filter((point) => {
        const coordinate = `${point.latitude},${point.longitude}`;
        return coordinate !== origin.join(",") && coordinate !== destination.join(",");
      })
      .slice(0, 23)
      .map((point) => `${point.latitude},${point.longitude}`);

    const url = new URL("https://www.openstreetmap.org/directions");
    url.searchParams.set("engine", "fossgis_osrm_car");
    url.searchParams.set(
      "route",
      [origin.join(","), ...waypoints, destination.join(",")].join(";")
    );
    window.open(url.toString(), "_blank", "noopener,noreferrer");
  };

  const downloadSelfie = async (record) => {
    const url = getMediaUrl(record.checkIn?.selfie);
    if (!url) return;

    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `attendance-${record.salesExecutive?.name || "executive"}-${record.date || "record"}.jpg`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (downloadError) {
      console.error("Selfie download error:", downloadError);
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  if (activeView === "visits") {
    return (
      <main className="sales-visit-attendance-page">
        <nav className="sales-visit-module-tabs" aria-label="Sales visit planning modules">
          <button type="button" onClick={() => setActiveView("attendance")}>Executive Attendance</button>
          <button type="button" className="active" onClick={() => setActiveView("visits")}>Visit Monitoring & Beat Plan</button>
        </nav>
        <SalesVisitMonitoring />
      </main>
    );
  }

  return (
    <main className="sales-visit-attendance-page">
      <nav className="sales-visit-module-tabs" aria-label="Sales visit planning modules">
        <button type="button" className="active" onClick={() => setActiveView("attendance")}>Executive Attendance</button>
        <button type="button" onClick={() => setActiveView("visits")}>Visit Monitoring & Beat Plan</button>
      </nav>
      <div className="sales-visit-attendance-heading">
        <div>
          <span className="sales-visit-breadcrumb">Dashboard / Sales Visit Planning / Attendance</span>
          <h1>Sales Visit Planning</h1>
          <p>View sales executive check-in, check-out and live location records</p>
        </div>
        <div className="attendance-heading-actions">
          <button type="button" className="attendance-export-btn" onClick={exportExcel}>
            <Download size={16} />
            Export {selectedIds.length ? `selected (${selectedIds.length})` : "all"} Excel
          </button>
          <button type="button" className="attendance-refresh-btn" onClick={load} disabled={loading}>
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="sales-visit-attendance-error" role="alert">
          <X size={16} />
          {error}
          <button type="button" onClick={load}>Retry</button>
        </div>
      )}

      <div className="sales-visit-attendance-stats">
        <article>
          <Users size={20} />
          <div><span>Total Records</span><strong>{filteredAttendance.length}</strong></div>
        </article>
        <article>
          <CalendarDays size={20} />
          <div><span>Today's Records</span><strong>{todayRecords.length}</strong></div>
        </article>
        <article>
          <Clock3 size={20} />
          <div><span>Currently Checked In</span><strong>{checkedIn}</strong></div>
        </article>
        <article>
          <CheckCircle2 size={20} />
          <div><span>Checked Out</span><strong>{checkedOut}</strong></div>
        </article>
      </div>

      <section className="sales-visit-attendance-card">
        <div className="sales-visit-attendance-filters">
          <label>
            <span>From Date</span>
            <input type="date" value={filters.from} onChange={(event) => setFilters((current) => ({ ...current, from: event.target.value }))} />
          </label>
          <label>
            <span>To Date</span>
            <input type="date" value={filters.to} onChange={(event) => setFilters((current) => ({ ...current, to: event.target.value }))} />
          </label>
          <label>
            <span>Sales Executive</span>
            <select value={filters.salesExecutive} onChange={(event) => setFilters((current) => ({ ...current, salesExecutive: event.target.value }))}>
              <option value="">All executives</option>
              {salesExecutives.map((executive) => (
                <option key={executive._id} value={executive._id}>
                  {executive.name} ({executive.userId})
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Status</span>
            <select value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}>
              <option value="">All statuses</option>
              <option value="CHECKED_IN">Checked In</option>
              <option value="CHECKED_OUT">Checked Out</option>
            </select>
          </label>
          <label className="attendance-search-filter">
            <span>Search</span>
            <div>
              <Search size={15} />
              <input
                type="search"
                placeholder="Name, ID or mobile"
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
              />
            </div>
          </label>
          <button type="button" className="attendance-reset-btn" onClick={resetFilters}>Reset</button>
        </div>

        {loading ? (
          <div className="sales-visit-attendance-empty">Loading attendance records...</div>
        ) : (
          <div className="attendance-table-wrap">
            <table className="attendance-table">
              <thead>
                <tr>
                  <th className="attendance-checkbox-column">
                    <input
                      type="checkbox"
                      aria-label="Select all visible attendance rows"
                      checked={
                        paginatedAttendance.length > 0 &&
                        paginatedAttendance.every((record) => selectedIds.includes(record._id))
                      }
                      onChange={toggleAllVisible}
                    />
                  </th>
                  <th>#</th>
                  <th>Sales Executive</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Check In</th>
                  <th>Check Out</th>
                  <th>Working Hours</th>
                  <th>Remarks</th>
                  <th>Selfie</th>
                  <th>Location</th>
                </tr>
              </thead>
              <tbody>
                {paginatedAttendance.length ? paginatedAttendance.map((record, index) => {
                  const executive = record.salesExecutive || {};
                  const checkInLocation = record.checkIn?.latitude != null
                    ? [record.checkIn.latitude, record.checkIn.longitude]
                    : null;
                  const checkOutLocation = record.checkOut?.latitude != null
                    ? [record.checkOut.latitude, record.checkOut.longitude]
                    : null;
                  const liveLocation = record.liveLocation?.latitude != null
                    ? [record.liveLocation.latitude, record.liveLocation.longitude]
                    : null;

                  return (
                    <tr key={record._id}>
                      <td className="attendance-checkbox-column">
                        <input
                          type="checkbox"
                          aria-label={`Select attendance for ${executive.name || "sales executive"}`}
                          checked={selectedIds.includes(record._id)}
                          onChange={() => toggleSelection(record._id)}
                        />
                      </td>
                      <td>{(page - 1) * pageSize + index + 1}</td>
                      <td>
                        <strong>{executive.name || "-"}</strong>
                        <small>{executive.userId || executive.mobile || "-"}</small>
                      </td>
                      <td>{formatDate(record.date)}</td>
                      <td>
                        <span className={`attendance-status-badge ${record.status === "CHECKED_OUT" ? "checked-out" : "checked-in"}`}>
                          {record.status === "CHECKED_OUT" ? "Checked Out" : "Checked In"}
                        </span>
                      </td>
                      <td>
                        <strong>{formatTime(record.checkIn?.timestamp)}</strong>
                        {checkInLocation && (
                          <button type="button" className="attendance-map-link" onClick={() => openMap(...checkInLocation)}>
                            <Navigation size={13} /> Check-in map
                          </button>
                        )}
                      </td>
                      <td>
                        <strong>{formatTime(record.checkOut?.timestamp)}</strong>
                        {checkOutLocation && (
                          <button type="button" className="attendance-map-link" onClick={() => openMap(...checkOutLocation)}>
                            <Navigation size={13} /> Check-out map
                          </button>
                        )}
                      </td>
                      <td>
                        {formatDuration(getWorkingSeconds(record))}
                      </td>
                      <td>{record.checkIn?.remarks || "-"}</td>
                      <td>
                        {record.checkIn?.selfie ? (
                          <div className="attendance-selfie-actions">
                            <button
                              type="button"
                              className="attendance-selfie-link"
                              onClick={() => setSelectedSelfie({ record, url: getMediaUrl(record.checkIn.selfie) })}
                            >
                              <Eye size={14} /> View
                            </button>
                            <button type="button" className="attendance-selfie-link" onClick={() => downloadSelfie(record)}>
                              <Download size={14} /> Download
                            </button>
                          </div>
                        ) : "-"}
                      </td>
                      <td>
                        <div className="attendance-location-actions">
                          {record.traveledDistanceKm > 0 && (
                            <span className="attendance-distance">
                              {Number(record.traveledDistanceKm).toFixed(2)} km traveled
                            </span>
                          )}
                          {liveLocation && (
                            <button type="button" className="attendance-map-link" onClick={() => openMap(...liveLocation)}>
                              <MapPin size={13} /> Live map
                            </button>
                          )}
                          {(record.locationHistory?.length || checkInLocation) && (
                            <button type="button" className="attendance-map-link" onClick={() => openRouteMap(record)}>
                              <RouteIcon size={13} /> View full route
                            </button>
                          )}
                          {!liveLocation && !record.locationHistory?.length && !checkInLocation && "-"}
                        </div>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan="11" className="attendance-empty">No sales executive attendance records found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="attendance-pagination">
          <span>
            {filteredAttendance.length === 0
              ? "Showing 0 entries"
              : `Showing ${(page - 1) * pageSize + 1}-${Math.min(page * pageSize, filteredAttendance.length)} of ${filteredAttendance.length} entries`}
          </span>
          <div>
            <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
            <span>Page {page} of {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>Next</button>
          </div>
        </div>
      </section>

      {selectedSelfie && (
        <div className="attendance-selfie-modal" role="dialog" aria-modal="true" aria-label="Attendance selfie">
          <button
            type="button"
            className="attendance-selfie-modal-backdrop"
            aria-label="Close selfie"
            onClick={() => setSelectedSelfie(null)}
          />
          <div className="attendance-selfie-modal-content">
            <div className="attendance-selfie-modal-header">
              <div>
                <strong>{selectedSelfie.record.salesExecutive?.name || "Sales Executive"}</strong>
                <small>{formatDate(selectedSelfie.record.date)}</small>
              </div>
              <button type="button" aria-label="Close" onClick={() => setSelectedSelfie(null)}>
                <X size={18} />
              </button>
            </div>
            <img src={selectedSelfie.url} alt="Sales executive attendance selfie" />
            <button type="button" className="attendance-selfie-modal-download" onClick={() => downloadSelfie(selectedSelfie.record)}>
              <Download size={16} /> Download selfie
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
