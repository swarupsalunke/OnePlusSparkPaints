import { useEffect, useMemo, useState } from "react";
import axios from "axios";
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
  Image as ImageIcon,
} from "lucide-react";
import "../../css/superadmin/salesVisitPlanning.css";
import { API_BASE_URL } from "../../config/api";
import { getMediaUrl } from "../../utils/mediaUrl";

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

const openMap = (latitude, longitude) => {
  if (latitude == null || longitude == null) {
    alert("Location is not available for this attendance record.");
    return;
  }
  window.open(
    `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`,
    "_blank",
    "noopener,noreferrer"
  );
};

export default function SalesVisitPlanning() {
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
  const pageSize = 10;

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [attendanceResponse, usersResponse] = await Promise.all([
        axios.get(ATTENDANCE_API, auth()),
        axios.get(USERS_API, auth()).catch(() => ({ data: { users: [] } })),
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

  return (
    <main className="sales-visit-attendance-page">
      <div className="sales-visit-attendance-heading">
        <div>
          <span className="sales-visit-breadcrumb">Dashboard / Sales Visit Planning / Attendance</span>
          <h1>Sales Visit Planning</h1>
          <p>View sales executive check-in, check-out and live location records</p>
        </div>
        <button type="button" className="attendance-refresh-btn" onClick={load} disabled={loading}>
          <RefreshCw size={16} /> Refresh
        </button>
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
                  <th>#</th>
                  <th>Sales Executive</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Check In</th>
                  <th>Check Out</th>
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
                      <td>{record.checkIn?.remarks || "-"}</td>
                      <td>
                        {record.checkIn?.selfie ? (
                          <a
                            className="attendance-selfie-link"
                            href={getMediaUrl(record.checkIn.selfie)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <ImageIcon size={14} /> View
                          </a>
                        ) : "-"}
                      </td>
                      <td>
                        {liveLocation ? (
                          <button type="button" className="attendance-map-link" onClick={() => openMap(...liveLocation)}>
                            <MapPin size={13} /> Live map
                          </button>
                        ) : "-"}
                      </td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan="9" className="attendance-empty">No sales executive attendance records found.</td>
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
    </main>
  );
}
