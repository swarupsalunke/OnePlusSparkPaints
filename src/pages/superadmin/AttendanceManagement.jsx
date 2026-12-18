import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  Clock3,
  FileText,
  History,
  RefreshCw,
  Settings,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { API_BASE_URL } from "../../config/api";
import "../../css/superadmin/attendanceManagement.css";

const ATTENDANCE_API = `${API_BASE_URL}/api/hr/attendance`;
const EMPLOYEE_API = `${API_BASE_URL}/api/hr/employees`;
const LEAVE_API = `${API_BASE_URL}/api/leaves`;
const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token") || ""}` } });
const formatDate = (value) => value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";
const formatTime = (value) => value || "-";

const options = [
  ["dashboard", "Attendance Dashboard", BarChart3],
  ["daily", "Daily Attendance", CalendarDays],
  ["monthly", "Monthly Attendance", Clock3],
  ["history", "Employee Attendance History", History],
  ["leave", "Leave Management", Users],
  ["correction", "Correction Requests", ClipboardCheck],
  ["reports", "Attendance Reports", FileText],
  ["settings", "Attendance Settings", Settings],
];

export default function AttendanceManagement({ embedded = false }) {
  const [activeOption, setActiveOption] = useState("dashboard");
  const [records, setRecords] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [month, setMonth] = useState(`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`);
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [storeId, setStoreId] = useState("");
  const [stores, setStores] = useState([]);
  const [settings, setSettings] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("attendance_settings") || "{}");
    } catch {
      return {};
    }
  });

  const currentUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [attendanceResponse, employeeResponse, leaveResponse, storeResponse] = await Promise.all([
        axios.get(ATTENDANCE_API, auth()),
        axios.get(EMPLOYEE_API, auth()),
        axios.get(LEAVE_API, auth()).catch(() => ({ data: { leaves: [] } })),
        axios.get(`${API_BASE_URL}/api/stores`, auth()).catch(() => ({ data: { stores: [] } })),
      ]);
      setRecords(attendanceResponse.data.data || []);
      setEmployees(employeeResponse.data.employees || []);
      setLeaves(leaveResponse.data.leaves || []);
      setStores(storeResponse.data.stores || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filteredRecords = useMemo(() => records.filter((record) => {
    if (storeId) {
      const recordStoreId = record.storeId?._id || record.storeId;
      if (String(recordStoreId || "") !== String(storeId)) return false;
    }
    if (selectedEmployee) {
      const recordEmployeeId = record.employee?._id || record.employee;
      if (String(recordEmployeeId || "") !== String(selectedEmployee)) return false;
    }
    return true;
  }), [records, selectedEmployee, storeId]);

  const dailyRecords = useMemo(() => filteredRecords.filter((record) =>
    String(record.date || "").slice(0, 10) === selectedDate
  ), [filteredRecords, selectedDate]);

  const monthlyRecords = useMemo(() => {
    const [year, monthNumber] = month.split("-").map(Number);
    return filteredRecords.filter((record) => {
      const date = new Date(record.date);
      return date.getFullYear() === year && date.getMonth() + 1 === monthNumber;
    });
  }, [filteredRecords, month]);

  const summary = useMemo(() => ({
    present: dailyRecords.filter((record) => record.status === "PRESENT").length,
    absent: dailyRecords.filter((record) => record.status === "ABSENT").length,
    halfDay: dailyRecords.filter((record) => record.status === "HALF_DAY").length,
    leave: dailyRecords.filter((record) => record.status === "LEAVE").length,
  }), [dailyRecords]);

  const saveSettings = (event) => {
    localStorage.setItem("attendance_settings", JSON.stringify(settings));
  };

  const approveCorrection = async (record, status) => {
    await axios.patch(`${ATTENDANCE_API}/${record._id}/correction/approve`, { approvalStatus: status }, auth());
    await load();
  };

  const renderTable = (rows, monthly = false) => (
    <div className="attendance-table-wrap">
      <table className="attendance-table">
        <thead><tr>
          <th>{monthly ? "Date" : "Employee"}</th>
          {monthly ? <th>Employee</th> : <th>Store</th>}
          <th>Status</th><th>Check-in</th><th>Check-out</th><th>Approval</th>
        </tr></thead>
        <tbody>
          {rows.length ? rows.map((record) => (
            <tr key={record._id}>
              <td>{monthly ? formatDate(record.date) : (record.employee?.name || record.salesExecutive?.name || "-")}</td>
              <td>{monthly ? (record.employee?.name || record.salesExecutive?.name || "-") : (record.storeId?.storeName || "-")}</td>
              <td><span className={`attendance-status-badge ${String(record.status).toLowerCase()}`}>{String(record.status).replaceAll("_", " ")}</span></td>
              <td>{formatTime(record.checkIn)}</td>
              <td>{formatTime(record.checkOut)}</td>
              <td>{record.approvalStatus === "PENDING" ? "Pending" : record.approvalStatus || "Approved"}</td>
            </tr>
          )) : <tr><td colSpan="6" className="attendance-empty">No attendance records found.</td></tr>}
        </tbody>
      </table>
    </div>
  );

  return (
    <main className={embedded ? "attendance-page attendance-page-embedded" : "attendance-page"}>
      <section className="attendance-shell">
        <div className="attendance-option-bar">
          {options.map(([key, label, Icon]) => (
            <button type="button" key={key} className={activeOption === key ? "active" : ""} onClick={() => setActiveOption(key)}>
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>

        <div className="attendance-toolbar">
          <div>
            <h2>{options.find(([key]) => key === activeOption)?.[1]}</h2>
            <p>Centralized employee attendance records</p>
          </div>
          <button type="button" className="attendance-refresh" onClick={load} disabled={loading}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>

        {["daily", "monthly", "history", "reports"].includes(activeOption) && (
          <div className="attendance-filters">
            {["daily", "history", "reports"].includes(activeOption) && <label>Date<input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} /></label>}
            {activeOption === "monthly" && <label>Month<input type="month" value={month} onChange={(event) => setMonth(event.target.value)} /></label>}
            <label>Employee<select value={selectedEmployee} onChange={(event) => setSelectedEmployee(event.target.value)}><option value="">All employees</option>{employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.name} · {employee.employeeId}</option>)}</select></label>
            {["SUPER_ADMIN", "DIRECTOR"].includes(String(currentUser.role || "").toUpperCase()) && <label>Store<select value={storeId} onChange={(event) => setStoreId(event.target.value)}><option value="">All stores</option>{stores.map((store) => <option key={store._id} value={store._id}>{store.storeName}</option>)}</select></label>}
          </div>
        )}

        {loading ? <div className="attendance-empty">Loading attendance...</div> : (
          <>
            {activeOption === "dashboard" && (
              <>
                <div className="attendance-summary-grid">
                  <article><UserCheck size={18} /><span>Present</span><strong>{summary.present}</strong></article>
                  <article><X size={18} /><span>Absent</span><strong>{summary.absent}</strong></article>
                  <article><Clock3 size={18} /><span>Half day</span><strong>{summary.halfDay}</strong></article>
                  <article><CalendarDays size={18} /><span>Leave</span><strong>{summary.leave}</strong></article>
                </div>
                {renderTable(dailyRecords)}
              </>
            )}
            {activeOption === "daily" && renderTable(dailyRecords)}
            {activeOption === "monthly" && renderTable(monthlyRecords, true)}
            {activeOption === "history" && renderTable(filteredRecords.filter((record) =>
              !selectedEmployee || String(record.employee?._id || record.employee) === String(selectedEmployee)
            ))}
            {activeOption === "leave" && (
              <div className="attendance-table-wrap"><table className="attendance-table"><thead><tr><th>Employee</th><th>Leave type</th><th>From</th><th>To</th><th>Manager</th><th>HR</th><th>Status</th></tr></thead><tbody>{leaves.length ? leaves.map((leave) => <tr key={leave._id}><td>{leave.employee?.name || "-"}</td><td>{leave.leaveType}</td><td>{formatDate(leave.startDate)}</td><td>{formatDate(leave.endDate)}</td><td>{leave.managerApproval}</td><td>{leave.hrApproval}</td><td>{leave.status}</td></tr>) : <tr><td colSpan="7" className="attendance-empty">No leave requests.</td></tr>}</tbody></table></div>
            )}
            {activeOption === "correction" && (
              <div className="attendance-table-wrap"><table className="attendance-table"><thead><tr><th>Employee</th><th>Date</th><th>Status</th><th>Correction note</th><th>Action</th></tr></thead><tbody>{filteredRecords.filter((record) => record.approvalStatus === "PENDING").length ? filteredRecords.filter((record) => record.approvalStatus === "PENDING").map((record) => <tr key={record._id}><td>{record.employee?.name || record.salesExecutive?.name || "-"}</td><td>{formatDate(record.date)}</td><td>{record.status}</td><td>{record.correctionNote || "-"}</td><td><button type="button" onClick={() => approveCorrection(record, "APPROVED")}>Approve</button><button type="button" onClick={() => approveCorrection(record, "REJECTED")}>Reject</button></td></tr>) : <tr><td colSpan="5" className="attendance-empty">No pending correction requests.</td></tr>}</tbody></table></div>
            )}
            {activeOption === "reports" && (
              <div className="attendance-report-cards">
                <article><strong>{monthlyRecords.length}</strong><span>Records for selected month</span></article>
                <article><strong>{monthlyRecords.filter((record) => record.status === "PRESENT").length}</strong><span>Present records</span></article>
                <article><strong>{monthlyRecords.filter((record) => record.status === "LEAVE").length}</strong><span>Approved leave records</span></article>
              </div>
            )}
            {activeOption === "settings" && (
              <form className="attendance-settings" onSubmit={(event) => { event.preventDefault(); saveSettings(event); }}>
                <label>Standard check-in time<input type="time" value={settings.checkInTime || "09:00"} onChange={(event) => setSettings((current) => ({ ...current, checkInTime: event.target.value }))} /></label>
                <label>Standard check-out time<input type="time" value={settings.checkOutTime || "18:00"} onChange={(event) => setSettings((current) => ({ ...current, checkOutTime: event.target.value }))} /></label>
                <label>Late arrival grace (minutes)<input type="number" min="0" value={settings.graceMinutes || "15"} onChange={(event) => setSettings((current) => ({ ...current, graceMinutes: event.target.value }))} /></label>
                <button type="submit">Save attendance settings</button>
              </form>
            )}
          </>
        )}
      </section>
    </main>
  );
}
