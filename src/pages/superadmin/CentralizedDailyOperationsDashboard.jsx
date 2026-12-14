import { createElement, useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  Factory,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../../config/api";
import "../../css/superadmin/dailyOperationsDashboard.css";

const API = `${API_BASE_URL}/api/daily-cash-reports/dashboard`;
const money = (value) => Number.isFinite(value)
  ? `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
  : "—";
const quantity = (value) => Number.isFinite(value)
  ? value.toLocaleString("en-IN", { maximumFractionDigits: 2 })
  : "—";
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const emptyData = {
  branches: [],
  locations: [],
  rows: [],
  submittedReports: [],
  drafts: [],
  summary: {},
  comparisons: {},
  locationSales: [],
  locationClosingStock: [],
};

function ComparisonCard({ title, comparison }) {
  const current = comparison?.current;
  const previous = comparison?.previous;
  const difference = Number.isFinite(current?.totalSales) && Number.isFinite(previous?.totalSales)
    ? current.totalSales - previous.totalSales
    : null;
  const change = difference != null && previous.totalSales !== 0
    ? (difference / previous.totalSales) * 100
    : null;
  const Icon = difference != null && difference < 0 ? ArrowDownRight : ArrowUpRight;
  return <article className="central-ops-comparison-card">
    <span>{title}</span>
    <div className="central-ops-comparison-values">
      <div><small>{current?.label || "Selected period"}</small><strong>{money(current?.totalSales)}</strong></div>
      <Icon size={18} aria-hidden="true" />
      <div><small>{previous?.label || "Previous period"}</small><strong>{money(previous?.totalSales)}</strong></div>
    </div>
    <p>{difference == null ? "Not enough submitted sales data to compare." : `${difference >= 0 ? "+" : ""}${money(difference)}${change == null ? "" : ` (${change >= 0 ? "+" : ""}${change.toFixed(1)}%)`} vs previous period`}</p>
  </article>;
}

function BarList({ rows, valueKey, valueFormat = money, emptyText }) {
  const max = Math.max(0, ...rows.map((row) => Number.isFinite(row[valueKey]) ? row[valueKey] : 0));
  if (!rows.length) return <p className="central-ops-empty-inline">{emptyText}</p>;
  return <div className="central-ops-bar-list">
    {rows.map((row) => {
      const value = Number.isFinite(row[valueKey]) ? row[valueKey] : 0;
      const width = max > 0 ? Math.max(2, (value / max) * 100) : 0;
      return <div className="central-ops-bar-row" key={row.storeId || row.locationName}>
        <div><span>{row.locationName}</span><strong>{valueFormat(value)}</strong></div>
        <div className="central-ops-bar-track"><span style={{ width: `${width}%` }} /></div>
      </div>;
    })}
  </div>;
}

export default function CentralizedDailyOperationsDashboard() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({
    date: today(),
    startDate: "",
    endDate: "",
    branch: "",
    storeId: "",
  });
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await axios.get(API, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        params: filters,
      });
      if (!response.data?.success || !Array.isArray(response.data.rows)) {
        throw new Error(response.data?.message || "Dashboard data is incomplete");
      }
      setData({ ...emptyData, ...response.data });
    } catch (requestError) {
      console.error("Load centralized daily operations dashboard error:", requestError);
      setError(requestError.response?.data?.message || requestError.message || "Unable to load daily operations data");
      setData(emptyData);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);
  useEffect(() => {
    const timer = window.setInterval(loadDashboard, 60000);
    return () => window.clearInterval(timer);
  }, [loadDashboard]);

  const companyTotal = data.summary;
  const cards = [
    { label: "Total Sales", value: money(companyTotal.totalSales), icon: BarChart3, tone: "orange" },
    { label: "Cash Collections", value: money(companyTotal.cashCollections), icon: Wallet, tone: "blue" },
    { label: "Online Collections", value: money(companyTotal.onlineCollections), icon: Activity, tone: "teal" },
    { label: "Credit Sales", value: money(companyTotal.creditSales), icon: ClipboardCheck, tone: "purple" },
    { label: "Credit Recovery", value: money(companyTotal.creditRecovery), icon: ArrowUpRight, tone: "green" },
    { label: "Daily Expenses", value: money(companyTotal.expenses), icon: ArrowDownRight, tone: "red" },
    { label: "Expected Closing Cash", value: money(companyTotal.expectedClosingCash), icon: Wallet, tone: "blue" },
    { label: "Actual Closing Physical Cash", value: money(companyTotal.actualClosingCash), icon: Wallet, tone: "orange" },
    { label: "Stock Inward", value: money(companyTotal.stockInwardValue), detail: `${quantity(companyTotal.stockInwardQuantity)} units`, icon: ArrowDownRight, tone: "green" },
    { label: "Stock Outward", value: money(companyTotal.stockOutwardValue), detail: `${quantity(companyTotal.stockOutwardQuantity)} units`, icon: ArrowUpRight, tone: "red" },
    { label: "Closing Stock Value", value: money(companyTotal.closingStockValue), icon: Factory, tone: "purple" },
  ];

  const openReport = (row, edit = false) => {
    if (!row.reportId) return;
    const query = new URLSearchParams({
      storeId: row.storeId,
      locationName: row.locationName,
    });
    if (!edit) query.set("view", "1");
    navigate(`/daily-cash-report/${row.reportId}/operations?${query.toString()}`);
  };
  const updateDate = (value) => setFilters((current) => ({
    ...current,
    date: value,
    startDate: "",
    endDate: "",
  }));
  const updateDateRange = (key, value) => setFilters((current) => ({
    ...current,
    date: "",
    [key]: value,
  }));
  const rowKeyDown = (event, row) => {
    if (row.reportId && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      openReport(row);
    }
  };

  return <main className="central-ops-page">
    <header className="central-ops-header">
      <div>
        <p className="central-ops-eyebrow">Store Management / Company Overview</p>
        <h1>Centralized Daily Operations</h1>
        <p>Company-wide performance from submitted Daily Reports and manual entries. New submissions refresh automatically.</p>
      </div>
      <div className="central-ops-header-actions">
        <span className="central-ops-review-count">{companyTotal.pendingReviewCount || 0} reports awaiting review</span>
        <button type="button" className="central-ops-refresh" onClick={loadDashboard} disabled={loading}>
          <RefreshCw size={16} className={loading ? "spinning" : ""} /> Refresh
        </button>
      </div>
    </header>

    <section className="central-ops-filter-panel" aria-label="Dashboard filters">
      <div className="central-ops-filter-title"><CalendarDays size={18} /><strong>Filters</strong></div>
      <label>Report date
        <input type="date" value={filters.date} onChange={(event) => updateDate(event.target.value)} />
      </label>
      <label>Date from
        <input type="date" value={filters.startDate} onChange={(event) => updateDateRange("startDate", event.target.value)} />
      </label>
      <label>Date to
        <input type="date" value={filters.endDate} onChange={(event) => updateDateRange("endDate", event.target.value)} />
      </label>
      <label>Branch
        <select value={filters.branch} onChange={(event) => setFilters((current) => ({ ...current, branch: event.target.value, storeId: "" }))}>
          <option value="">All branches</option>
          {data.branches.map((branch) => <option key={branch} value={branch}>{branch}</option>)}
        </select>
      </label>
      <label>Store / Location
        <select value={filters.storeId} onChange={(event) => setFilters((current) => ({ ...current, storeId: event.target.value }))}>
          <option value="">All locations</option>
          {data.locations
            .filter((location) => !filters.branch || location.branch === filters.branch)
            .map((location) => <option key={location.storeId} value={location.storeId}>{location.name} · {location.storeType}</option>)}
        </select>
      </label>
    </section>

    {error && <div className="central-ops-alert" role="alert">{error}</div>}

    <section className="central-ops-overview" aria-label="Company totals">
      {cards.map((card) => <article className={`central-ops-metric ${card.tone}`} key={card.label}>
        <div className="central-ops-metric-icon">{createElement(card.icon, { size: 18 })}</div>
        <div><span>{card.label}</span><strong>{card.value}</strong>{card.detail && <small>{card.detail}</small>}</div>
      </article>)}
    </section>

    <section className="central-ops-analysis">
      <div className="central-ops-section-heading">
        <div><h2>Business Analysis</h2><p>Comparisons and summaries use submitted reports only.</p></div>
      </div>
      <div className="central-ops-comparisons">
        <ComparisonCard title="Daily Sales Comparison" comparison={data.comparisons?.daily} />
        <ComparisonCard title="Weekly Sales Comparison" comparison={data.comparisons?.weekly} />
        <ComparisonCard title="Monthly Sales Comparison" comparison={data.comparisons?.monthly} />
      </div>
      <div className="central-ops-analysis-grid">
        <article className="central-ops-analysis-card">
          <h3>Location-wise Sales Comparison</h3>
          <BarList rows={data.locationSales || []} valueKey="sales" emptyText="No manually entered sales figures in submitted reports." />
        </article>
        <article className="central-ops-analysis-card">
          <h3>Cash, Online &amp; Credit Sales</h3>
          <div className="central-ops-sales-mix">
            {[["Cash sales", companyTotal.cashSales], ["Online sales", companyTotal.onlineSales], ["Credit sales", companyTotal.creditSales]].map(([label, value]) => (
              <div key={label}><span>{label}</span><strong>{money(value)}</strong></div>
            ))}
          </div>
        </article>
        <article className="central-ops-analysis-card">
          <h3>Collections &amp; Expenses</h3>
          <div className="central-ops-sales-mix">
            <div><span>Collections</span><strong>{money(companyTotal.totalCollections)}</strong></div>
            <div><span>Credit recovery</span><strong>{money(companyTotal.creditRecovery)}</strong></div>
            <div><span>Expenses</span><strong>{money(companyTotal.expenses)}</strong></div>
          </div>
        </article>
        <article className="central-ops-analysis-card">
          <h3>Expected vs Actual Cash</h3>
          <div className="central-ops-cash-difference">
            <div><span>Expected</span><strong>{money(companyTotal.expectedClosingCash)}</strong></div>
            <div><span>Actual physical cash</span><strong>{money(companyTotal.actualClosingCash)}</strong></div>
            <div className={Number(companyTotal.cashDifference) < 0 ? "negative" : "positive"}>
              <span>Difference</span><strong>{money(companyTotal.cashDifference)}</strong>
            </div>
          </div>
        </article>
        <article className="central-ops-analysis-card">
          <h3>Stock Inward &amp; Outward</h3>
          <div className="central-ops-sales-mix">
            <div><span>Inward value · quantity</span><strong>{money(companyTotal.stockInwardValue)} · {quantity(companyTotal.stockInwardQuantity)}</strong></div>
            <div><span>Outward value · quantity</span><strong>{money(companyTotal.stockOutwardValue)} · {quantity(companyTotal.stockOutwardQuantity)}</strong></div>
          </div>
        </article>
        <article className="central-ops-analysis-card">
          <h3>Location-wise Closing Stock Value</h3>
          <BarList rows={data.locationClosingStock || []} valueKey="value" emptyText="No manually entered closing stock values in submitted reports." />
        </article>
        <article className="central-ops-analysis-card">
          <h3>Employee Attendance Summary</h3>
          <div className="central-ops-attendance">
            <div><span>Present</span><strong>{quantity(companyTotal.attendancePresent)}</strong></div>
            <div><span>Half day</span><strong>{quantity(companyTotal.attendanceHalfDay)}</strong></div>
            <div><span>Leave</span><strong>{quantity(companyTotal.attendanceLeave)}</strong></div>
          </div>
        </article>
      </div>
    </section>

    <section className="central-ops-location-section">
      <div className="central-ops-section-heading">
        <div><h2>Location-wise Submitted Reports</h2><p>{companyTotal.submittedReportCount || 0} submitted or approved report(s). Click a report row to open its details.</p></div>
      </div>
      {!loading && companyTotal.submittedReportCount === 0 && data.rows.length > 0 &&
        <p className="central-ops-empty-inline">No submitted Daily Reports for the selected filters. Locations remain listed; financial totals stay blank.</p>}
      {loading ? <div className="central-ops-empty"><RefreshCw className="spinning" size={20} /> Loading submitted reports…</div> :
        data.rows.length === 0 ? <div className="central-ops-empty">No locations are available for this filter.</div> :
          <div className="central-ops-table-wrap"><table className="central-ops-table">
            <thead><tr>
              <th>Location Name</th><th>Report Date</th><th>Manager Name</th><th>Total Sales</th><th>Cash Sales</th>
              <th>Online Sales</th><th>Credit Sales</th><th>Collections</th><th>Expenses</th>
              <th>Expected Closing Cash</th><th>Actual Closing Cash</th><th>Closing Stock Value</th>
            </tr></thead>
            <tbody>
              {data.rows.map((row) => <tr
                key={row.reportId || `location-${row.storeId}`}
                className={row.reportId ? "clickable" : "no-report"}
                onClick={() => openReport(row)}
                onKeyDown={(event) => rowKeyDown(event, row)}
                tabIndex={row.reportId ? 0 : undefined}
                aria-label={row.reportId ? `Open ${row.locationName} report for ${row.reportDate}` : `${row.locationName} has no submitted report for this date`}
                title={row.reportId ? `Report ${row.reportId} · Store ${row.storeId}` : "No submitted report"}
              >
                <td><strong>{row.locationName}</strong><small>{row.storeType || "Location"}</small></td>
                <td>{row.reportDate || "—"}</td><td>{row.managerName || "—"}</td>
                <td>{money(row.totalSales)}</td><td>{money(row.cashSales)}</td><td>{money(row.onlineSales)}</td>
                <td>{money(row.creditSales)}</td><td>{money(row.totalCollections)}</td><td>{money(row.expenses)}</td>
                <td>{money(row.expectedClosingCash)}</td><td>{money(row.actualClosingCash)}</td><td>{money(row.closingStockValue)}</td>
              </tr>)}
              <tr className="company-total-row">
                <th>Company Total</th><th></th><th></th>
                <th>{money(companyTotal.totalSales)}</th><th>{money(companyTotal.cashSales)}</th><th>{money(companyTotal.onlineSales)}</th>
                <th>{money(companyTotal.creditSales)}</th><th>{money(companyTotal.totalCollections)}</th><th>{money(companyTotal.expenses)}</th>
                <th>{money(companyTotal.expectedClosingCash)}</th><th>{money(companyTotal.actualClosingCash)}</th><th>{money(companyTotal.closingStockValue)}</th>
              </tr>
            </tbody>
          </table></div>}
    </section>

    <section className="central-ops-drafts-section">
      <details>
        <summary>Draft and returned reports ({data.drafts.length}) <span>Kept separate; not included in company totals.</span></summary>
        {data.drafts.length ? <div className="central-ops-table-wrap"><table className="central-ops-drafts-table">
          <thead><tr><th>Location</th><th>Report Date</th><th>Manager</th><th>Shift</th><th>State</th><th>Action</th></tr></thead>
          <tbody>{data.drafts.map((draft) => <tr key={draft.reportId}>
            <td>{draft.locationName}</td><td>{draft.reportDate}</td><td>{draft.managerName || "—"}</td><td>{draft.shift || "—"}</td>
            <td><span className={`central-ops-state ${draft.status.toLowerCase()}`}>{draft.status}</span></td>
            <td><button type="button" onClick={() => openReport(draft, true)}>Open report</button></td>
          </tr>)}</tbody>
        </table></div> : <p className="central-ops-empty-inline">No draft or returned reports for the selected date range.</p>}
      </details>
    </section>
  </main>;
}
