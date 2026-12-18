import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { Bell, CalendarClock, RefreshCw, Search, X } from "lucide-react";
import { toast } from "sonner";
import { API_BASE_URL } from "../../config/api";
import { isRecoveryAlertSeen, markRecoveryAlertSeen } from "../../utils/recoveryAlertDismissal";
import "../../css/superadmin/recoveryManagement.css";

const API_URL = `${API_BASE_URL}/api/recovery`;
const authConfig = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token") || ""}` },
});

const money = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format(Number(value) || 0);

const formatDate = (value) => value
  ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  : "—";

const getName = (user) => user?.name || user?.userId || "—";

const STATUS_LABELS = {
  CURRENT: "Current",
  OVERDUE: "Overdue",
  PAID: "Paid",
  PAYMENT_PROMISED: "Payment Promised",
  PARTIAL_PAYMENT: "Partial Payment",
  FOLLOW_UP_PENDING: "Follow-up Pending",
  NO_RESPONSE: "No Response",
  DISPUTED: "Disputed",
};

const emptyFollowUp = {
  mode: "CALL",
  status: "PAYMENT_PROMISED",
  customerResponse: "",
  promisedPaymentAmount: "",
  nextFollowUpDate: "",
  assignedTo: "",
};

export default function RecoveryManagement({ embedded = false }) {
  const [dashboard, setDashboard] = useState({
    summary: { totalOutstanding: 0, invoiceCount: 0, buckets: {} },
    aging: [],
    dueFollowUps: [],
    invoices: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [agingFilter, setAgingFilter] = useState("OUTSTANDING");
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [historyInvoice, setHistoryInvoice] = useState(null);
  const [assignees, setAssignees] = useState([]);
  const [loadingAssignees, setLoadingAssignees] = useState(false);
  const [followUpForm, setFollowUpForm] = useState(emptyFollowUp);
  const [savingFollowUp, setSavingFollowUp] = useState(false);
  const [creditDays, setCreditDays] = useState({});
  const [savingInvoiceId, setSavingInvoiceId] = useState("");
  const [dueAlertDismissed, setDueAlertDismissed] = useState(false);
  const assigneeRequestId = useRef(0);

  const fetchDashboard = useCallback(async (quiet = false) => {
    try {
      quiet ? setRefreshing(true) : setLoading(true);
      setError("");
      const response = await axios.get(`${API_URL}/dashboard`, authConfig());
      if (!response.data.success || !Array.isArray(response.data.invoices)) {
        throw new Error(response.data.message || "Invalid recovery dashboard response");
      }
      setDashboard(response.data);
      const dueFollowUps = response.data.dueFollowUps || [];
      setDueAlertDismissed(isRecoveryAlertSeen(dueFollowUps));
      if (dueFollowUps.length > 0 && !isRecoveryAlertSeen(dueFollowUps)) {
        markRecoveryAlertSeen(dueFollowUps);
      }
      setCreditDays(Object.fromEntries(response.data.invoices.map((row) => [
        row.invoiceId,
        String(row.creditPeriodDays),
      ])));
    } catch (requestError) {
      const message = requestError.response?.data?.message || requestError.message || "Failed to load recovery data";
      setError(message);
      if (quiet) toast.error(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const visibleInvoices = useMemo(() => {
    const query = search.trim().toLowerCase();
    return dashboard.invoices.filter((invoice) => {
      if (agingFilter === "OVERDUE" && invoice.overdueDays <= 0) return false;
      if (agingFilter === "ABOVE_90" && invoice.overdueDays <= 90) return false;
      if (agingFilter === "OUTSTANDING" && invoice.outstandingAmount <= 0) return false;
      if (["days0To30", "days31To60", "days61To90", "above90Days"].includes(agingFilter) && invoice.outstandingAmount <= 0) return false;
      if (agingFilter === "days0To30" && invoice.overdueDays > 30) return false;
      if (agingFilter === "days31To60" && (invoice.overdueDays < 31 || invoice.overdueDays > 60)) return false;
      if (agingFilter === "days61To90" && (invoice.overdueDays < 61 || invoice.overdueDays > 90)) return false;
      if (agingFilter === "above90Days" && invoice.overdueDays <= 90) return false;
      if (query && ![
        invoice.customerName,
        invoice.customerContact,
        invoice.storeName,
        invoice.invoiceNumber,
        invoice.salesExecutive?.name,
      ].some((value) => String(value || "").toLowerCase().includes(query))) return false;
      return true;
    });
  }, [agingFilter, dashboard.invoices, search]);

  const openFollowUp = async (invoice) => {
    const requestId = ++assigneeRequestId.current;
    setSelectedInvoice(invoice);
    setAssignees([]);
    setLoadingAssignees(true);
    setFollowUpForm({ ...emptyFollowUp, assignedTo: invoice.assignedTo?._id || "" });
    try {
      const response = await axios.get(`${API_URL}/assignees`, {
        ...authConfig(),
        params: { customerId: invoice.customerId, storeId: invoice.storeId },
      });
      if (requestId !== assigneeRequestId.current) return;
      setAssignees(response.data.assignees || []);
      if (!invoice.assignedTo?._id && response.data.assignees?.length) {
        setFollowUpForm((current) => ({ ...current, assignedTo: response.data.assignees[0]._id }));
      }
    } catch (requestError) {
      if (requestId !== assigneeRequestId.current) return;
      toast.error(requestError.response?.data?.message || "Failed to load follow-up assignees");
    } finally {
      if (requestId === assigneeRequestId.current) setLoadingAssignees(false);
    }
  };

  const saveFollowUp = async (event) => {
    event.preventDefault();
    if (!selectedInvoice || savingFollowUp) return;
    setSavingFollowUp(true);
    try {
      await axios.post(
        `${API_URL}/customers/${selectedInvoice.customerId}/follow-ups`,
        {
          storeId: selectedInvoice.storeId,
          invoiceNumber: selectedInvoice.invoiceNumber,
          ...followUpForm,
        },
        authConfig()
      );
      toast.success("Follow-up added to customer history");
      setSelectedInvoice(null);
      setFollowUpForm(emptyFollowUp);
      await fetchDashboard(true);
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Failed to save follow-up");
    } finally {
      setSavingFollowUp(false);
    }
  };

  const saveCreditPeriod = async (invoice) => {
    if (String(creditDays[invoice.invoiceId] ?? "").trim() === "") {
      toast.error("Enter a credit period in days");
      return;
    }
    const days = Number(creditDays[invoice.invoiceId]);
    if (!Number.isInteger(days) || days < 0 || days > 3650) {
      toast.error("Credit period must be between 0 and 3650 days");
      return;
    }
    setSavingInvoiceId(invoice.invoiceId);
    try {
      await axios.patch(
        `${API_URL}/invoices/${invoice.invoiceId}/credit-period`,
        { creditPeriodDays: days },
        authConfig()
      );
      toast.success("Credit period updated");
      await fetchDashboard(true);
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Failed to update credit period");
    } finally {
      setSavingInvoiceId("");
    }
  };

  const maxBucket = Math.max(1, ...(dashboard.aging || []).map((bucket) => Number(bucket.amount) || 0));
  const overdueAbove90 = dashboard.summary?.buckets?.above90Days || 0;
  const selectedCustomerInvoices = dashboard.invoices.filter((invoice) => invoice.customerId === selectedCustomerId);
  const selectedCustomer = selectedCustomerInvoices[0] || null;
  const customerHistory = [...new Map(selectedCustomerInvoices.flatMap((invoice) =>
    (invoice.history || []).map((entry) => [`${invoice.storeId}:${entry._id}`, {
      ...entry,
      storeName: invoice.storeName,
    }])
  )).values()].sort((first, second) =>
    new Date(second.followedUpAt).getTime() - new Date(first.followedUpAt).getTime()
  );

  return (
    <main className={`recovery-page${embedded ? " recovery-page-embedded" : ""}`}>
      <header className="recovery-header">
        {!embedded && <div>
          <p className="recovery-eyebrow">Store Management</p>
          <h1>Recovery Management</h1>
          <p>Track customer outstanding invoices, aging and follow-up history.</p>
        </div>}
        <button type="button" className="recovery-refresh" onClick={() => fetchDashboard(true)} disabled={refreshing}>
          <RefreshCw size={17} className={refreshing ? "recovery-spin" : ""} />
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </header>

      {error && <div className="recovery-error" role="alert">{error}</div>}
      {dashboard.dueFollowUps?.length > 0 && !dueAlertDismissed && (
        <section className="recovery-due-alert" aria-live="polite">
          <Bell size={20} />
          <div>
            <strong>{dashboard.dueFollowUps.length} follow-up{dashboard.dueFollowUps.length === 1 ? "" : "s"} due</strong>
            <p>Review the customer follow-ups scheduled for today or earlier.</p>
            <small>{dashboard.dueFollowUps.slice(0, 3).map((item) =>
              `${item.customerName} · ${money(item.outstandingAmount)} · Assigned to ${getName(item.assignedTo)}`
            ).join("  |  ")}</small>
          </div>
          <button
            type="button"
            className="recovery-due-alert-close"
            aria-label="Dismiss follow-up alert"
            onClick={() => {
              markRecoveryAlertSeen(dashboard.dueFollowUps);
              setDueAlertDismissed(true);
            }}
          >
            <X size={18} />
          </button>
        </section>
      )}

      <section className="recovery-summary" aria-label="Outstanding summary">
        <div className="recovery-summary-top">
          <article className="recovery-summary-card">
            <span>Total Outstanding</span>
            <strong>{money(dashboard.summary?.totalOutstanding)}</strong>
          </article>
          <article className="recovery-summary-card is-critical">
            <span>Overdue Above 90 Days</span>
            <strong>{money(overdueAbove90)}</strong>
          </article>
        </div>
        <div className="recovery-aging-list">
          {(dashboard.aging || []).map((bucket) => (
            <button
              type="button"
              className={`recovery-aging-row ${agingFilter === bucket.key ? "is-selected" : ""}`}
              key={bucket.key}
              onClick={() => setAgingFilter(agingFilter === bucket.key ? "ALL" : bucket.key)}
            >
              <span className="recovery-aging-label">{bucket.label}</span>
              <strong>{money(bucket.amount)}</strong>
              <span className="recovery-aging-track">
                <span
                  className={`recovery-aging-fill ${bucket.key}`}
                  style={{ width: `${Math.min(100, (Number(bucket.amount) / maxBucket) * 100)}%` }}
                />
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="recovery-list-card">
        <div className="recovery-list-header">
          <div>
            <h2>Customer-wise Outstanding</h2>
            <span>{visibleInvoices.length} invoice{visibleInvoices.length === 1 ? "" : "s"}</span>
          </div>
          <div className="recovery-filters">
            <label className="recovery-search">
              <Search size={16} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search customer, store or invoice" />
            </label>
            <select value={agingFilter} onChange={(event) => setAgingFilter(event.target.value)} aria-label="Filter outstanding invoices">
              <option value="ALL">All invoices</option>
              <option value="OUTSTANDING">Outstanding only</option>
              <option value="OVERDUE">Overdue only</option>
              <option value="ABOVE_90">Above 90 days</option>
              {(dashboard.aging || []).map((bucket) => <option key={bucket.key} value={bucket.key}>{bucket.label}</option>)}
            </select>
          </div>
        </div>
        <div className="recovery-table-wrap">
          <table className="recovery-table">
            <thead>
              <tr>
                <th>Customer / Contact</th>
                <th>Store / Sales Executive</th>
                <th>Invoice / Date</th>
                <th>Invoice Amount</th>
                <th>Received</th>
                <th>Outstanding</th>
                <th>Credit / Due Date</th>
                <th>Overdue</th>
                <th>Follow-up</th>
                <th>Recovery Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="11" className="recovery-empty">Loading recovery data…</td></tr>
              ) : visibleInvoices.length ? visibleInvoices.map((invoice) => (
                <tr key={invoice.invoiceId}>
                  <td><button type="button" className="recovery-profile-link" onClick={() => setSelectedCustomerId(invoice.customerId)}>{invoice.customerName}</button><small>{invoice.customerContact || "No contact number"}</small></td>
                  <td><strong>{invoice.storeName}</strong><small>{invoice.salesExecutive?.name || "Sales executive not assigned"}</small></td>
                  <td><strong>{invoice.invoiceNumber || "—"}</strong><small>{formatDate(invoice.invoiceDate)}</small></td>
                  <td>{money(invoice.invoiceAmount)}</td>
                  <td>{money(invoice.receivedAmount)}</td>
                  <td className={invoice.outstandingAmount > 0 ? "recovery-amount-due" : ""}>{money(invoice.outstandingAmount)}</td>
                  <td>
                    <label className="recovery-credit-period">
                      <input
                        type="number"
                        min="0"
                        max="3650"
                        aria-label={`Credit period days for ${invoice.invoiceNumber}`}
                        value={creditDays[invoice.invoiceId] ?? invoice.creditPeriodDays}
                        onChange={(event) => setCreditDays((current) => ({ ...current, [invoice.invoiceId]: event.target.value }))}
                      />
                      <span>days</span>
                      {Number(creditDays[invoice.invoiceId]) !== invoice.creditPeriodDays && (
                        <button type="button" disabled={savingInvoiceId === invoice.invoiceId} onClick={() => saveCreditPeriod(invoice)}>
                          Save
                        </button>
                      )}
                    </label>
                    <small>{formatDate(invoice.dueDate)}</small>
                  </td>
                  <td>{invoice.outstandingAmount > 0 ? `${invoice.overdueDays} days` : "—"}</td>
                  <td><strong>{formatDate(invoice.lastFollowUpDate)}</strong><small>Next: {formatDate(invoice.nextFollowUpDate)}</small><small>Assigned: {getName(invoice.assignedTo)}</small></td>
                  <td><span className={`recovery-status ${String(invoice.recoveryStatus).toLowerCase()}`}>{STATUS_LABELS[invoice.recoveryStatus] || invoice.recoveryStatus}</span></td>
                  <td>
                    <div className="recovery-row-actions">
                      <button type="button" onClick={() => setHistoryInvoice(invoice)}>History</button>
                      {invoice.outstandingAmount > 0 && invoice.storeId && (
                        <button type="button" className="primary" onClick={() => openFollowUp(invoice)}>Follow up</button>
                      )}
                    </div>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan="11" className="recovery-empty">No invoice or outstanding records match these filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedInvoice && (
        <div className="recovery-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedInvoice(null);
        }}>
          <form className="recovery-modal" onSubmit={saveFollowUp}>
            <header><div><h2>Add Recovery Follow-up</h2><p>{selectedInvoice.customerName} · {selectedInvoice.storeName}</p></div><button type="button" aria-label="Close" onClick={() => setSelectedInvoice(null)}><X size={20} /></button></header>
            <div className="recovery-customer-highlight">
              <strong>{selectedInvoice.customerName}</strong>
              <span>{selectedInvoice.customerContact || "Contact not available"}</span>
              <small>{selectedInvoice.invoiceNumber} · Outstanding {money(selectedInvoice.outstandingAmount)}</small>
            </div>
            <fieldset>
              <legend>Follow-up Mode</legend>
              {["CALL", "WHATSAPP", "VISIT"].map((mode) => (
                <label key={mode}><input type="radio" name="followup-mode" value={mode} checked={followUpForm.mode === mode} onChange={(event) => setFollowUpForm((current) => ({ ...current, mode: event.target.value }))} /> {mode === "WHATSAPP" ? "WhatsApp" : mode[0] + mode.slice(1).toLowerCase()}</label>
              ))}
            </fieldset>
            <label>Follow-up Status
              <select required value={followUpForm.status} onChange={(event) => setFollowUpForm((current) => ({ ...current, status: event.target.value }))}>
                <option value="PAYMENT_PROMISED">Payment Promised</option>
                <option value="PARTIAL_PAYMENT">Partial Payment</option>
                <option value="FOLLOW_UP_PENDING">Follow-up Pending</option>
                <option value="NO_RESPONSE">No Response</option>
                <option value="DISPUTED">Disputed</option>
              </select>
            </label>
            <label>Customer Comment / Response
              <textarea required maxLength="2000" rows="4" value={followUpForm.customerResponse} onChange={(event) => setFollowUpForm((current) => ({ ...current, customerResponse: event.target.value }))} />
            </label>
            {followUpForm.status === "PAYMENT_PROMISED" && (
              <label>Promised Payment Amount (₹)
                <input type="number" min="0.01" step="0.01" required value={followUpForm.promisedPaymentAmount} onChange={(event) => setFollowUpForm((current) => ({ ...current, promisedPaymentAmount: event.target.value }))} />
              </label>
            )}
            <label>Next Follow-up Date
              <input type="date" value={followUpForm.nextFollowUpDate} onChange={(event) => setFollowUpForm((current) => ({ ...current, nextFollowUpDate: event.target.value }))} />
            </label>
            <label>Assign Follow-up To
              <select required value={followUpForm.assignedTo} onChange={(event) => setFollowUpForm((current) => ({ ...current, assignedTo: event.target.value }))}>
                <option value="">Select an assignee</option>
                {assignees.map((user) => <option key={user._id} value={user._id}>{user.name} · {user.role.replaceAll("_", " ")}</option>)}
              </select>
            </label>
            <div className="recovery-actor-note"><CalendarClock size={16} /> Follow-up by: logged-in user · Time: recorded automatically</div>
            <footer>
              <button type="button" className="secondary" onClick={() => setSelectedInvoice(null)} disabled={savingFollowUp}>Cancel</button>
              <button type="submit" className="primary" disabled={savingFollowUp || loadingAssignees || !assignees.length}>{savingFollowUp ? "Saving…" : loadingAssignees ? "Loading assignees…" : "Save follow-up"}</button>
            </footer>
          </form>
        </div>
      )}

      {selectedCustomer && (
        <div className="recovery-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedCustomerId("");
        }}>
          <section className="recovery-modal recovery-customer-profile-modal">
            <header><div><h2>Customer Recovery Profile</h2><p>{selectedCustomer.customerName}</p></div><button type="button" aria-label="Close" onClick={() => setSelectedCustomerId("")}><X size={20} /></button></header>
            <div className="recovery-customer-profile-summary">
              <div><span>Contact Number</span><strong>{selectedCustomer.customerContact || "—"}</strong></div>
              <div><span>Total Outstanding</span><strong>{money(selectedCustomerInvoices.reduce((total, invoice) => total + invoice.outstandingAmount, 0))}</strong></div>
              <div><span>Assigned Store(s)</span><strong>{[...new Set(selectedCustomerInvoices.map((invoice) => invoice.storeName))].join(", ") || "—"}</strong></div>
              <div><span>Assigned Sales Executive(s)</span><strong>{[...new Set(selectedCustomerInvoices.map((invoice) => invoice.salesExecutive?.name).filter(Boolean))].join(", ") || "—"}</strong></div>
            </div>
            <h3>Invoices</h3>
            <div className="recovery-table-wrap">
              <table className="recovery-table recovery-profile-table">
                <thead><tr><th>Invoice / Date</th><th>Invoice Amount</th><th>Received</th><th>Outstanding</th><th>Credit Period</th><th>Due Date</th><th>Overdue Days</th><th>Status</th></tr></thead>
                <tbody>{selectedCustomerInvoices.map((invoice) => (
                  <tr key={invoice.invoiceId}>
                    <td>{invoice.invoiceNumber}<small>{formatDate(invoice.invoiceDate)}</small></td>
                    <td>{money(invoice.invoiceAmount)}</td>
                    <td>{money(invoice.receivedAmount)}</td>
                    <td>{money(invoice.outstandingAmount)}</td>
                    <td>{invoice.creditPeriodDays} days</td>
                    <td>{formatDate(invoice.dueDate)}</td>
                    <td>{invoice.outstandingAmount > 0 ? invoice.overdueDays : "—"}</td>
                    <td>{STATUS_LABELS[invoice.recoveryStatus] || invoice.recoveryStatus}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <h3>Follow-up History</h3>
            {customerHistory.length ? (
              <div className="recovery-history-list">
                {customerHistory.map((entry) => (
                  <article key={`${entry.storeName}:${entry._id}`}>
                    <div className="recovery-history-meta">
                      <strong>{formatDate(entry.followedUpAt)}</strong>
                      <span>{entry.storeName}</span>
                      {entry.invoiceNumber && <span>{entry.invoiceNumber}</span>}
                      <span>{entry.mode}</span>
                    </div>
                    <p>{entry.customerResponse}</p>
                    <div className="recovery-history-actors">
                      <span>Assigned to: <strong>{getName(entry.assignedTo)}</strong></span>
                      <span>Followed up by: <strong>{getName(entry.followedBy)}</strong></span>
                      <span>Next: <strong>{formatDate(entry.nextFollowUpDate)}</strong></span>
                    </div>
                  </article>
                ))}
              </div>
            ) : <p className="recovery-empty">No follow-up history has been recorded yet.</p>}
            <footer><button type="button" className="secondary" onClick={() => setSelectedCustomerId("")}>Close</button></footer>
          </section>
        </div>
      )}

      {historyInvoice && (
        <div className="recovery-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setHistoryInvoice(null);
        }}>
          <section className="recovery-modal recovery-history-modal">
            <header><div><h2>Follow-up History</h2><p>{historyInvoice.customerName} · {historyInvoice.storeName}</p></div><button type="button" aria-label="Close" onClick={() => setHistoryInvoice(null)}><X size={20} /></button></header>
            {historyInvoice.history?.length ? (
              <div className="recovery-history-list">
                {[...historyInvoice.history].reverse().map((entry) => (
                  <article key={entry._id}>
                    <div className="recovery-history-meta">
                      <strong>{formatDate(entry.followedUpAt)}</strong>
                      {entry.invoiceNumber && <span>{entry.invoiceNumber}</span>}
                      <span>{entry.mode}</span>
                      <span>{STATUS_LABELS[entry.status] || entry.status}</span>
                    </div>
                    <p>{entry.customerResponse}</p>
                    {entry.promisedPaymentAmount > 0 && <small>Promised: {money(entry.promisedPaymentAmount)}</small>}
                    <div className="recovery-history-actors">
                      <span>Assigned to: <strong>{getName(entry.assignedTo)}</strong></span>
                      <span>Followed up by: <strong>{getName(entry.followedBy)}</strong></span>
                      <span>Next: <strong>{formatDate(entry.nextFollowUpDate)}</strong></span>
                    </div>
                  </article>
                ))}
              </div>
            ) : <p className="recovery-empty">No follow-up history has been recorded for this customer and store.</p>}
            <footer><button type="button" className="secondary" onClick={() => setHistoryInvoice(null)}>Close</button></footer>
          </section>
        </div>
      )}
    </main>
  );
}
