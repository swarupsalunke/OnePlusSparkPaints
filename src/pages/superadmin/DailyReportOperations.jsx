import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { ArrowLeft, Check, Download, Plus, Save, Trash2, Upload } from "lucide-react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { API_BASE_URL } from "../../config/api";
import "../../css/superadmin/dailyReportOperations.css";

const API = `${API_BASE_URL}/api/daily-cash-reports`;
const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const localDateTimeInput = (date = new Date()) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const SECTION_LIST = [
  ["opening", "Opening & Store Details"],
  ["transactions", "Day-to-Day Transactions"],
  ["sales", "Sales Details"],
  ["purchases", "Purchase Details"],
  ["payments", "Payment & Collections"],
  ["expenses", "Expenses"],
  ["bankTransactions", "Bank Transactions"],
  ["attendance", "Attendance & Salary"],
  ["stock", "Stock Inward & Outward"],
  ["returns", "Sales Return"],
  ["commission", "Commission & Incentive"],
  ["customerActivity", "Customer Activity"],
  ["painterActivity", "Painter Activity"],
  ["cash", "Closing Cash Summary"],
  ["tally", "Closing Stock / Tally"],
  ["submission", "Photos, Notes & Final Submission"],
];
const TRANSACTION_TYPES = [
  ["CASH_SALE", "Cash Sale", "INFLOW"],
  ["ONLINE_SALE", "Online Sale", "INFLOW"],
  ["CREDIT_SALE", "Credit Sale", "INFLOW"],
  ["CREDIT_RECOVERY", "Credit Recovery", "INFLOW"],
  ["ADVANCE_RECEIVED", "Advance Received", "INFLOW"],
  ["CASH_RECEIVED_FROM_COMPANY", "Cash Received from Company", "INFLOW"],
  ["BANK_WITHDRAWAL", "Bank Withdrawal", "INFLOW"],
  ["CASH_EXPENSE", "Cash Expense", "OUTFLOW"],
  ["CASH_DEPOSIT", "Cash Deposited in Bank", "OUTFLOW"],
  ["CUSTOMER_REFUND", "Customer Refund", "OUTFLOW"],
  ["SUPPLIER_PAYMENT", "Supplier Payment", "OUTFLOW"],
  ["PAINTER_CASHBACK_PAID", "Painter Cashback Paid", "OUTFLOW"],
  ["CASH_TRANSFER_TO_COMPANY", "Cash Transfer to Company", "OUTFLOW"],
];
const ROW_FIELDS = {
  sales: [["invoiceNo", "Invoice No."], ["customerName", "Customer"], ["amount", "Net amount", "number"], ["paymentMode", "Sale mode", "salesMode"]],
  purchases: [["billNo", "Bill No."], ["vendorName", "Supplier"], ["amount", "Bill amount", "number"], ["paymentStatus", "Payment status", "purchaseStatus"], ["paidAmount", "Paid amount", "number"]],
  payments: [["classification", "Type", "classification"], ["customerName", "Customer"], ["receiptNo", "Receipt No."], ["invoiceNo", "Invoice No."], ["amount", "Amount", "number"], ["paymentMode", "Mode", "mode"]],
  expenses: [["referenceNo", "Reference No."], ["expenseHead", "Category"], ["payee", "Payee"], ["amount", "Amount", "number"], ["paymentMode", "Mode", "mode"], ["billAttachment", "Voucher URL"]],
  bankTransactions: [["transactionType", "Type", "bankTransactionType"], ["amount", "Amount", "number"], ["referenceNo", "Reference No."], ["bankName", "Bank / Account"], ["remarks", "Remarks"]],
  attendance: [["employeeName", "Employee"], ["status", "Attendance", "attendance"], ["checkIn", "Check-in"], ["checkOut", "Check-out"], ["remarks", "Notes"]],
  stock: [["productName", "Item"], ["movementType", "Movement", "movement"], ["quantity", "Quantity", "number"], ["unit", "Unit"], ["value", "Value", "number"]],
  returns: [["returnNo", "Return No."], ["invoiceNo", "Invoice No."], ["customerName", "Customer"], ["amount", "Refund amount", "number"], ["refundMode", "Refund mode", "mode"]],
  commission: [["payee", "Painter / Staff"], ["commissionType", "Type"], ["amount", "Amount", "number"], ["remarks", "Notes"]],
  customerActivity: [["activityType", "Activity", "customerActivity"], ["customerName", "Customer"], ["contactNumber", "Contact"], ["referenceNo", "Quotation / Order No."], ["followUpDate", "Follow-up Date", "date"], ["comments", "Comments"]],
  painterActivity: [["activityType", "Activity", "painterActivity"], ["painterName", "Painter"], ["contactNumber", "Contact"], ["registrationNo", "Registration No."], ["activityDetails", "Details"]],
};
const DEFAULT_ROWS = {
  sales: { invoiceNo: "", customerName: "", amount: "", paymentMode: "CASH" },
  purchases: { billNo: "", vendorName: "", amount: "", paymentStatus: "CREDIT", paidAmount: "", paymentMode: "CASH" },
  payments: { classification: "OLD_RECOVERY", customerName: "", receiptNo: "", invoiceNo: "", amount: "", paymentMode: "CASH" },
  expenses: { referenceNo: "", expenseHead: "", payee: "", amount: "", paymentMode: "CASH", billAttachment: "" },
  bankTransactions: { transactionType: "DEPOSIT", amount: "", referenceNo: "", bankName: "", remarks: "" },
  attendance: { employeeName: "", status: "PRESENT", checkIn: "", checkOut: "", remarks: "" },
  stock: { productName: "", movementType: "INWARD", quantity: "", unit: "", value: "" },
  returns: { returnNo: "", invoiceNo: "", customerName: "", amount: "", refundMode: "CASH" },
  commission: { payee: "", commissionType: "PAINTER", amount: "", remarks: "" },
  customerActivity: { activityType: "ENQUIRY", customerName: "", contactNumber: "", referenceNo: "", followUpDate: "", comments: "" },
  painterActivity: { activityType: "PAINTER_VISIT", painterName: "", contactNumber: "", registrationNo: "", activityDetails: "" },
};

const linkedRowsFor = (key, sources) => {
  if (key === "sales") return sources.sales || [];
  if (key === "purchases") return [...(sources.purchaseOrders || []), ...(sources.bills || [])];
  if (key === "payments") return sources.receipts || [];
  if (key === "expenses") return sources.expenses || [];
  if (key === "attendance") return sources.attendance || [];
  if (key === "stock") return sources.stockMovements || [];
  if (key === "commission") return sources.commissions || [];
  return [];
};

function RowsEditor({ section, rows = [], onChange, disabled }) {
  const fields = ROW_FIELDS[section] || [];
  const setRow = (rowIndex, field, value) => onChange(rows.map((row, index) => index === rowIndex ? { ...row, [field]: value } : row));
  const renderInput = (row, index, [field, label, type]) => {
    if (field === "billAttachment" && disabled && row[field]) {
      return <a href={row[field]} target="_blank" rel="noreferrer">View voucher</a>;
    }
    if (type === "mode" || type === "refundMode") {
      return <select aria-label={label} disabled={disabled} value={row[field] || "CASH"} onChange={(event) => setRow(index, field, event.target.value)}>
        {["CASH", "UPI", "CARD", "NET_BANKING", "CHEQUE", "OTHER"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
      </select>;
    }
    if (type === "salesMode") {
      return <select aria-label={label} disabled={disabled} value={row[field] || "CASH"} onChange={(event) => setRow(index, field, event.target.value)}>
        {["CASH", "UPI", "CARD", "NET_BANKING", "CHEQUE", "OTHER", "CREDIT"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
      </select>;
    }
    if (type === "purchaseStatus") {
      return <select aria-label={label} disabled={disabled} value={row[field] || "CREDIT"} onChange={(event) => setRow(index, field, event.target.value)}>
        {["CASH_PAID", "CREDIT", "PARTIAL"].map((item) => <option key={item}>{item}</option>)}
      </select>;
    }
    if (type === "classification") {
      return <select aria-label={label} disabled={disabled} value={row[field] || "OLD_RECOVERY"} onChange={(event) => setRow(index, field, event.target.value)}>
        {["TODAYS_SALE", "OLD_RECOVERY", "CUSTOMER_ADVANCE"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
      </select>;
    }
    if (type === "attendance") {
      return <select aria-label={label} disabled={disabled} value={row[field] || "PRESENT"} onChange={(event) => setRow(index, field, event.target.value)}>
        {["PRESENT", "ABSENT", "HALF_DAY", "LEAVE", "WEEKLY_OFF"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
      </select>;
    }
    if (type === "movement") {
      return <select aria-label={label} disabled={disabled} value={row[field] || "INWARD"} onChange={(event) => setRow(index, field, event.target.value)}>
        {["INWARD", "OUTWARD", "TRANSFER", "DAMAGE", "CLOSING"].map((item) => <option key={item}>{item}</option>)}
      </select>;
    }
    if (type === "bankTransactionType") {
      return <select aria-label={label} disabled={disabled} value={row[field] || "DEPOSIT"} onChange={(event) => setRow(index, field, event.target.value)}>
        <option value="DEPOSIT">Cash deposit</option><option value="WITHDRAWAL">Cash withdrawal</option>
      </select>;
    }
    if (type === "customerActivity") {
      return <select aria-label={label} disabled={disabled} value={row[field] || "ENQUIRY"} onChange={(event) => setRow(index, field, event.target.value)}>
        {["ENQUIRY", "QUOTATION", "ORDER", "FOLLOW_UP", "SITE_VISIT"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
      </select>;
    }
    if (type === "painterActivity") {
      return <select aria-label={label} disabled={disabled} value={row[field] || "PAINTER_VISIT"} onChange={(event) => setRow(index, field, event.target.value)}>
        {["NEW_REGISTRATION", "PAINTER_VISIT", "SPARK_CLUB"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
      </select>;
    }
    return <input aria-label={label} type={type === "number" || type === "date" ? type : "text"} min={type === "number" ? "0" : undefined} step={type === "number" ? "0.01" : undefined} disabled={disabled} value={row[field] ?? ""} placeholder={label} onChange={(event) => setRow(index, field, event.target.value)} />;
  };
  if (!fields.length) return null;
  return <div className="daily-report-row-editor">
    {rows.map((row, index) => <div className="daily-report-edit-row" key={`${section}-${index}`}>
      {fields.map((field) => <label key={field[0]}>{field[1]}{renderInput(row, index, field)}</label>)}
      {!disabled && <button className="daily-report-icon-button danger" type="button" aria-label="Remove row" onClick={() => onChange(rows.filter((_, rowIndex) => rowIndex !== index))}><Trash2 size={16} /></button>}
    </div>)}
    {!disabled && <button className="daily-report-secondary" type="button" onClick={() => onChange([...rows, { ...DEFAULT_ROWS[section] }])}><Plus size={16} /> Add row</button>}
    {disabled && !rows.length && <p className="daily-report-muted">No manual entries.</p>}
  </div>;
}

function SourceTable({ rows = [], columns, empty = "No linked ERP records for this date and store." }) {
  return rows.length ? <div className="daily-report-table-wrap"><table className="daily-report-table">
    <thead><tr>{columns.map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead>
    <tbody>{rows.map((row, index) => <tr key={row._id || row.sourceId || index}>{columns.map(([key]) => <td key={key}>{key === "amount" || key === "value" ? money(row[key]) : row[key] || "—"}</td>)}</tr>)}</tbody>
  </table></div> : <p className="daily-report-muted">{empty}</p>;
}

export default function DailyReportOperations() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [report, setReport] = useState(null);
  const [sources, setSources] = useState({});
  const [employees, setEmployees] = useState([]);
  const [sectionData, setSectionData] = useState({});
  const [activeKey, setActiveKey] = useState("opening");
  const [editingKey, setEditingKey] = useState("opening");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [previewPhoto, setPreviewPhoto] = useState("");
  const [uploading, setUploading] = useState("");
  const [resubmittingOpening, setResubmittingOpening] = useState(false);
  const [savingTransaction, setSavingTransaction] = useState(false);
  const [uploadingTransactionDocument, setUploadingTransactionDocument] = useState(false);
  const [transactionForm, setTransactionForm] = useState({
    transactionDate: localDateTimeInput(),
    transactionType: "CASH_SALE",
    counterpartyName: "",
    invoiceNumber: "",
    amount: "",
    paymentMode: "CASH",
    bankReferenceNumber: "",
    description: "",
    supportingDocument: null,
  });
  const initialPhotosHandled = useRef(false);
  const automaticPdfHandled = useRef(false);

  const currentUser = useMemo(() => {
    try { return JSON.parse(localStorage.getItem("user") || "{}"); } catch { return {}; }
  }, []);
  const userRole = String(currentUser.role || "").toUpperCase();
  const canEditReports = ["SUPER_ADMIN", "DIRECTOR", "MANAGER", "STORE_MANAGER"].includes(userRole) ||
    (userRole === "STORE_OWNER" && currentUser.permissions?.includes("daily-report:create"));
  const canApproveTransactions = ["SUPER_ADMIN", "DIRECTOR"].includes(userRole) ||
    (userRole === "STORE_OWNER" && currentUser.permissions?.includes("daily-report:approve"));
  const readOnly = searchParams.get("view") === "1" ||
    !canEditReports ||
    report?.status === "APPROVED";
  const sectionState = useMemo(() => new Map((report?.sectionProgress || []).map((item) => [item.key, item.status])), [report]);
  const completeCount = SECTION_LIST.filter(([key]) => sectionState.get(key) === "COMPLETE").length;
  const linkedRows = linkedRowsFor(activeKey, sources);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [reportResponse, sourcesResponse, optionsResponse] = await Promise.all([
        axios.get(`${API}/${id}`, auth()),
        axios.get(`${API}/${id}/sources`, auth()),
        axios.get(`${API}/options`, auth()),
      ]);
      if (!reportResponse.data?.report || !sourcesResponse.data?.sources) throw new Error("Daily report data is incomplete");
      const loadedReport = reportResponse.data.report;
      const actualStoreId = loadedReport.storeId?._id || loadedReport.storeId;
      const expectedStoreId = searchParams.get("storeId");
      const expectedStoreName = searchParams.get("locationName");
      if (expectedStoreId && actualStoreId && String(actualStoreId) !== expectedStoreId) {
        throw new Error("The selected Store does not match this Daily Report.");
      }
      if (expectedStoreName && loadedReport.storeName !== expectedStoreName) {
        throw new Error("The selected location does not match this Daily Report.");
      }
      setReport(loadedReport);
      setSectionData(loadedReport.sectionData || {});
      setTransactionForm((current) => ({
        ...current,
        transactionDate: `${String(loadedReport.reportDate).slice(0, 10)}T${loadedReport.reportTime || "09:00"}`,
      }));
      setEmployees(optionsResponse.data.employees || []);
      const rawSources = sourcesResponse.data.sources;
      setSources({
        ...rawSources,
        sales: (rawSources.sales || []).map((item) => ({ ...item, amount: item.totalAmount, customerName: item.dealer?.name || "" })),
        purchaseOrders: (rawSources.purchaseOrders || []).map((item) => ({ ...item, supplierName: item.supplier?.supplierCompanyName || "" })),
        bills: (rawSources.bills || []).map((item) => ({ ...item, supplierName: item.supplier?.supplierCompanyName || "", status: item.financeTransaction?.status || "—" })),
        receipts: rawSources.receipts || [],
        expenses: rawSources.expenses || [],
        attendance: (rawSources.attendance || []).map((item) => ({ ...item, employeeName: item.employee?.name || "", checkIn: item.checkIn || "", checkOut: item.checkOut || "" })),
        stockMovements: (rawSources.stockMovements || []).map((item) => ({ ...item, productName: item.product?.productName || "", amount: item.purchaseReceipt?.value || 0 })),
        commissions: (rawSources.commissions || []).map((item) => ({ ...item, payee: item.user, reference: item.schemeSource, amount: item.netPayable })),
      });
    } catch (requestError) {
      console.error("Load daily report operations error:", requestError);
      setError(requestError.response?.data?.message || requestError.message || "Unable to load daily report");
    } finally {
      setLoading(false);
    }
  }, [id, searchParams]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const files = location.state || {};
    if (initialPhotosHandled.current || !report?._id || (!files.openingPhotoFile && !files.closingPhotoFile)) return;
    initialPhotosHandled.current = true;
    const uploadInitialPhotos = async () => {
      for (const [fileKey, field, category] of [
        ["openingPhotoFile", "openingPhoto", "opening-photo"],
        ["closingPhotoFile", "closingPhoto", "closing-photo"],
      ]) {
        const file = files[fileKey];
        if (!file) continue;
        try {
          const form = new FormData();
          form.append("file", file);
          form.append("category", category);
          const uploadResponse = await axios.post(`${API}/upload`, form, {
            headers: { ...auth().headers, "Content-Type": "multipart/form-data" },
          });
          const updated = await axios.put(`${API}/${id}`, { [field]: uploadResponse.data.file }, auth());
          setReport(updated.data.report);
        } catch (uploadError) {
          console.error("Initial report photo upload error:", uploadError);
          setError(uploadError.response?.data?.message || "Draft created, but a photo could not be uploaded. Retry in the Photos section.");
        }
      }
      navigate(location.pathname, { replace: true, state: null });
    };
    uploadInitialPhotos();
  }, [id, location.pathname, location.state, navigate, report?._id]);

  const updateData = (key, patch) => setSectionData((current) => ({
    ...current,
    [key]: { ...(current[key] || {}), ...patch },
  }));
  const updateRows = (key, rows) => updateData(key, { manualRows: rows });

  const updateTransactionType = (transactionType) => {
    const suggestedMode = {
      CASH_SALE: "CASH",
      ONLINE_SALE: "UPI",
      CREDIT_SALE: "CREDIT",
    }[transactionType];
    setTransactionForm((current) => ({
      ...current,
      transactionType,
      paymentMode: suggestedMode || (current.paymentMode === "CREDIT" ? "CASH" : current.paymentMode),
    }));
  };

  const createTransaction = async (event) => {
    event.preventDefault();
    if (savingTransaction || readOnly) return;
    setSavingTransaction(true);
    setError("");
    setSuccess("");
    try {
      const response = await axios.post(`${API}/${id}/transactions`, transactionForm, auth());
      if (!response.data?.success || !response.data?.report) {
        throw new Error(response.data?.message || "Unable to save transaction");
      }
      setReport(response.data.report);
      setTransactionForm((current) => ({
        ...current,
        counterpartyName: "",
        invoiceNumber: "",
        amount: "",
        bankReferenceNumber: "",
        description: "",
        supportingDocument: null,
      }));
      setSuccess(`Transaction ${response.data.transaction.transactionId} saved.`);
    } catch (requestError) {
      console.error("Create daily transaction error:", requestError);
      setError(requestError.response?.data?.message || requestError.message || "Unable to save transaction");
    } finally {
      setSavingTransaction(false);
    }
  };

  const uploadTransactionDocument = async (file) => {
    if (!file) return;
    setUploadingTransactionDocument(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("category", "transaction-document");
      const response = await axios.post(`${API}/upload`, form, {
        headers: { ...auth().headers, "Content-Type": "multipart/form-data" },
      });
      if (!response.data?.success || !response.data.file?.fileUrl) {
        throw new Error(response.data?.message || "Unable to upload transaction document");
      }
      setTransactionForm((current) => ({ ...current, supportingDocument: response.data.file }));
    } catch (requestError) {
      console.error("Upload transaction document error:", requestError);
      setError(requestError.response?.data?.message || requestError.message || "Unable to upload transaction document");
    } finally {
      setUploadingTransactionDocument(false);
    }
  };

  const deleteTransaction = async (transactionId) => {
    if (!window.confirm("Delete this pending transaction?")) return;
    setError("");
    try {
      const response = await axios.delete(`${API}/${id}/transactions/${transactionId}`, auth());
      if (!response.data?.success || !response.data?.report) {
        throw new Error(response.data?.message || "Unable to delete transaction");
      }
      setReport(response.data.report);
      setSuccess("Transaction deleted.");
    } catch (requestError) {
      console.error("Delete daily transaction error:", requestError);
      setError(requestError.response?.data?.message || requestError.message || "Unable to delete transaction");
    }
  };

  const reviewTransaction = async (transactionId, approvalStatus) => {
    const rejectionReason = approvalStatus === "REJECTED"
      ? window.prompt("Enter the reason for rejecting this transaction:")
      : "";
    if (approvalStatus === "REJECTED" && !rejectionReason?.trim()) return;
    setError("");
    try {
      const response = await axios.post(`${API}/${id}/transactions/${transactionId}/review`, {
        approvalStatus,
        rejectionReason,
      }, auth());
      if (!response.data?.success || !response.data?.report) {
        throw new Error(response.data?.message || "Unable to review transaction");
      }
      setReport(response.data.report);
      setSuccess(`Transaction ${approvalStatus.toLowerCase()}.`);
    } catch (requestError) {
      console.error("Review daily transaction error:", requestError);
      setError(requestError.response?.data?.message || requestError.message || "Unable to review transaction");
    }
  };

  const saveSection = async (key = activeKey) => {
    if (saving || readOnly) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const response = await axios.put(`${API}/${id}/sections/${key}`, {
        data: sectionData[key] || {},
      }, auth());
      if (!response.data?.success || !response.data.report) throw new Error(response.data?.message || "Unable to save report section");
      setReport(response.data.report);
      setSectionData(response.data.report.sectionData || {});
      setEditingKey("");
      setSuccess(`${SECTION_LIST.find(([sectionKey]) => sectionKey === key)?.[1]} saved.`);
    } catch (requestError) {
      console.error("Save daily report section error:", requestError);
      setError(requestError.response?.data?.message || requestError.message || "Unable to save report section");
    } finally {
      setSaving(false);
    }
  };

  const uploadFile = async (file, category, field, rowIndex) => {
    if (!file) return;
    setUploading(field);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("category", category);
      const response = await axios.post(`${API}/upload`, form, {
        headers: { ...auth().headers, "Content-Type": "multipart/form-data" },
      });
      if (!response.data?.success || !response.data.file?.fileUrl) throw new Error(response.data?.message || "Upload failed");
      if (rowIndex !== undefined) {
        const rows = [...(sectionData.expenses?.manualRows || [])];
        rows[rowIndex] = { ...rows[rowIndex], billAttachment: response.data.file.fileUrl };
        updateRows("expenses", rows);
      } else {
        const update = field === "document"
          ? { documents: [...(report.documents || []), response.data.file] }
          : { [field]: response.data.file };
        const updated = await axios.put(`${API}/${id}`, update, auth());
        setReport(updated.data.report);
      }
    } catch (uploadError) {
      console.error("Daily report file upload error:", uploadError);
      setError(uploadError.response?.data?.message || uploadError.message || "Unable to upload file");
    } finally {
      setUploading("");
    }
  };

  const submitReport = async () => {
    setSaving(true);
    setError("");
    try {
      const response = await axios.post(`${API}/${id}/submit`, {}, auth());
      setReport(response.data.report);
      setSuccess("Report submitted successfully.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to submit report");
    } finally {
      setSaving(false);
    }
  };

  const resubmitOpeningCash = async () => {
    if (resubmittingOpening) return;
    setResubmittingOpening(true);
    setError("");
    try {
      const opening = sectionData.opening || {};
      const response = await axios.post(`${API}/${id}/opening-balance/resubmit`, {
        openingCashBalance: opening.openingCashBalance ?? report.openingCashBalance,
        openingBalanceReason: opening.openingBalanceReason ?? report.openingBalanceReason,
      }, auth());
      if (!response.data?.success || !response.data.report) {
        throw new Error(response.data?.message || "Unable to resubmit opening cash");
      }
      setReport(response.data.report);
      setSuccess("Opening cash resubmitted for approval.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || "Unable to resubmit opening cash");
    } finally {
      setResubmittingOpening(false);
    }
  };

  const downloadPdf = useCallback(async () => {
    if (!report) return;
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      doc.setFontSize(18);
      doc.text("Daily Store Operations Report", 40, 45);
      doc.setFontSize(10);
      doc.text(`${report.storeName} | ${new Date(report.reportDate).toLocaleDateString()} | ${report.shift}`, 40, 65);
      autoTable(doc, {
        startY: 82,
        head: [["Report field", "Value"]],
        body: [
          ["Manager", report.storeManagerName || "—"],
          ["Assistant Manager", report.assistantManagerName || "—"],
          ["Authorized Cashier", report.cashierName || "—"],
          ["Net Sales", money(report.netSales)],
          ["Expected Closing Cash", money(report.closingBalance)],
          ["Actual Closing Cash", report.actualClosingCash == null ? "—" : money(report.actualClosingCash)],
          ["Difference", report.closingDifference == null ? "—" : money(report.closingDifference)],
          ["Tally Closing Stock", report.tallyClosingStockAmount == null ? "—" : money(report.tallyClosingStockAmount)],
        ],
        styles: { fontSize: 9 },
      });
      SECTION_LIST.forEach(([key, title]) => {
        const value = sectionData[key] || {};
        doc.addPage();
        doc.setFontSize(14);
        doc.text(title, 40, 42);
        const sourceRows = linkedRowsFor(key, sources).map((row) => [
          row.orderNumber || row.billNumber || row.transactionId || row.reference || row.productName || row.employeeName || row.payee || "ERP record",
          `${row.customerName || row.supplierName || row.category || row.status || row.movementType || ""} · ${money(row.amount || row.value)}`,
        ]);
        const manualRows = Array.isArray(value.manualRows)
          ? value.manualRows.map((row) => [row.invoiceNo || row.billNo || row.referenceNo || row.payee || row.productName || row.employeeName || "Entry", `${row.customerName || row.vendorName || row.status || row.movementType || ""} · ${money(row.amount || row.value)}`])
          : [];
        const rows = [...sourceRows, ...manualRows];
        if (rows.length) {
          autoTable(doc, { startY: 58, head: [["Reference", "Details"]], body: rows, styles: { fontSize: 8 } });
        } else {
          doc.setFontSize(10);
          doc.text("No manual entries.", 40, 65);
        }
        const status = sectionState.get(key) || "PENDING";
        doc.setFontSize(9);
        doc.text(`Section status: ${status}`, 40, doc.lastAutoTable?.finalY ? doc.lastAutoTable.finalY + 18 : 88);
      });
      doc.save(`daily-report-${String(report.storeName).replace(/[^a-z0-9]+/gi, "-")}-${String(report.reportDate).slice(0, 10)}.pdf`);
    } catch (downloadError) {
      console.error("Daily report PDF download error:", downloadError);
      setError(downloadError.message || "Unable to generate daily report PDF");
    }
  }, [report, sectionData, sectionState, sources]);

  useEffect(() => {
    if (searchParams.get("download") === "1" && report && !automaticPdfHandled.current) {
      automaticPdfHandled.current = true;
      downloadPdf();
    }
  }, [downloadPdf, searchParams, report]);

  const renderSection = (key, disabled = false) => {
    const data = sectionData[key] || {};
    const setRows = (rows) => updateRows(key, rows);
    if (key === "opening") return <div className="daily-report-info-grid">
      {[
        ["Report date", String(report.reportDate || "").slice(0, 10)],
        ["Opening time", report.reportTime],
        ["Shift", report.shift],
        ["Branch", report.branch],
        ["Store", report.storeName],
        ["Store Manager", report.storeManagerName || "Not assigned"],
        ["Assistant Manager", report.assistantManagerName || "Not assigned"],
        ["Authorized Cashier", report.cashierName],
        ["Opening Cash", money(report.openingCashBalance)],
        ["Opening Cash Source", report.openingBalanceSource === "PREVIOUS_CLOSING" ? "Previous verified closing" : "Manual"],
        ["Opening Cash Approval", report.openingBalanceStatus],
        ["Opening Cash Reason", report.openingBalanceReason || "—"],
      ].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value || "—"}</strong></div>)}
      <p className="daily-report-hint">Manager, assistant and cashier details are taken from the selected Store assignment.</p>
      <label className="daily-report-notes">Daily tasks<textarea rows="3" disabled={disabled} value={data.dailyTasks ?? ""} onChange={(event) => updateData(key, { dailyTasks: event.target.value })} /></label>
      <label className="daily-report-check"><input type="checkbox" disabled={disabled} checked={Boolean(data.noDailyTasks)} onChange={(event) => updateData(key, { noDailyTasks: event.target.checked })} /> No opening tasks today</label>
      <div className="daily-report-photo">
        <strong>Opening Store Photo</strong>
        {report.openingPhoto?.fileUrl ? <button className="daily-report-photo-preview" type="button" onClick={() => setPreviewPhoto(report.openingPhoto.fileUrl)}><img src={report.openingPhoto.fileUrl} alt="Opening Store" /><span>Click to preview</span></button> : <p className="daily-report-muted">No opening photo uploaded.</p>}
        {!disabled && <label className="daily-report-secondary"><Upload size={15} /> {uploading === "openingPhoto" ? "Uploading..." : "Upload opening photo"}
          <input hidden type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={Boolean(uploading)} onChange={(event) => uploadFile(event.target.files?.[0], "opening-photo", "openingPhoto")} />
        </label>}
      </div>
      {report.openingBalanceStatus === "REJECTED" && <>
        <label>Corrected opening cash<input type="number" min="0" step="0.01" disabled={disabled} value={data.openingCashBalance ?? report.openingCashBalance} onChange={(event) => updateData(key, { openingCashBalance: event.target.value })} /></label>
        <label className="daily-report-notes">Reason<textarea rows="3" disabled={disabled} value={data.openingBalanceReason ?? report.openingBalanceReason ?? ""} onChange={(event) => updateData(key, { openingBalanceReason: event.target.value })} /></label>
        {!disabled && <button className="daily-report-primary" type="button" disabled={resubmittingOpening} onClick={resubmitOpeningCash}>{resubmittingOpening ? "Resubmitting..." : "Resubmit opening cash for approval"}</button>}
      </>}
    </div>;
    if (key === "transactions") {
      const transactions = report.transactions || [];
      const cashInTypes = new Set([
        "CASH_SALE", "CREDIT_RECOVERY", "ADVANCE_RECEIVED",
        "CASH_RECEIVED_FROM_COMPANY", "BANK_WITHDRAWAL",
      ]);
      const cashOutTypes = new Set([
        "CASH_EXPENSE", "CASH_DEPOSIT", "CUSTOMER_REFUND", "SUPPLIER_PAYMENT",
        "PAINTER_CASHBACK_PAID", "CASH_TRANSFER_TO_COMPANY",
      ]);
      const cashImpact = transactions.reduce((total, transaction) => {
        if (transaction.approvalStatus === "REJECTED" || transaction.paymentMode !== "CASH") return total;
        if (cashInTypes.has(transaction.transactionType)) return total + Number(transaction.amount || 0);
        if (cashOutTypes.has(transaction.transactionType)) return total - Number(transaction.amount || 0);
        return total;
      }, 0);
      const selectedType = TRANSACTION_TYPES.find(([value]) => value === transactionForm.transactionType);
      const needsInvoice = ["CASH_SALE", "ONLINE_SALE", "CREDIT_SALE", "CREDIT_RECOVERY"].includes(transactionForm.transactionType);
      const needsBankReference = ["UPI", "CARD", "NET_BANKING", "OTHER", "CHEQUE"].includes(transactionForm.paymentMode);
      const counterpartLabel = ["SUPPLIER_PAYMENT"].includes(transactionForm.transactionType)
        ? "Supplier Name"
        : ["PAINTER_CASHBACK_PAID"].includes(transactionForm.transactionType)
          ? "Painter Name"
          : "Customer / Counterparty Name";
      const transactionPaymentModes = transactionForm.transactionType === "CASH_SALE"
        ? ["CASH"]
        : transactionForm.transactionType === "ONLINE_SALE"
          ? ["UPI", "CARD", "NET_BANKING", "OTHER"]
          : transactionForm.transactionType === "CREDIT_SALE"
            ? ["CREDIT"]
            : ["CASH", "UPI", "CARD", "NET_BANKING", "CHEQUE", "OTHER"];
      return <>
        <div className="daily-report-info-grid">
          <div><span>Store Name · auto-fetched</span><strong>{report.storeName}</strong></div>
          <div><span>Transactions recorded</span><strong>{transactions.length}</strong></div>
          <div><span>Net transaction cash effect</span><strong>{money(cashImpact)}</strong></div>
        </div>
        {!disabled && <form className="daily-report-transaction-form" onSubmit={createTransaction}>
          <h3>Record transaction</h3>
          <div className="daily-report-info-grid">
            <label>Transaction date &amp; time<input type="datetime-local" required disabled={savingTransaction} value={transactionForm.transactionDate} onChange={(event) => setTransactionForm((current) => ({ ...current, transactionDate: event.target.value }))} /></label>
            <label>Transaction type<select required disabled={savingTransaction} value={transactionForm.transactionType} onChange={(event) => updateTransactionType(event.target.value)}>
              <optgroup label="Inflow">{TRANSACTION_TYPES.filter(([, , direction]) => direction === "INFLOW").map(([value, label]) => <option key={value} value={value}>{label}</option>)}</optgroup>
              <optgroup label="Outflow">{TRANSACTION_TYPES.filter(([, , direction]) => direction === "OUTFLOW").map(([value, label]) => <option key={value} value={value}>{label}</option>)}</optgroup>
            </select></label>
            <label>{counterpartLabel}<input disabled={savingTransaction} value={transactionForm.counterpartyName} onChange={(event) => setTransactionForm((current) => ({ ...current, counterpartyName: event.target.value }))} /></label>
            <label>Invoice / Voucher Number<input required={needsInvoice || !transactionForm.bankReferenceNumber} disabled={savingTransaction} value={transactionForm.invoiceNumber} onChange={(event) => setTransactionForm((current) => ({ ...current, invoiceNumber: event.target.value }))} /></label>
            <label>Amount<input type="number" min="0.01" step="0.01" required disabled={savingTransaction} value={transactionForm.amount} onChange={(event) => setTransactionForm((current) => ({ ...current, amount: event.target.value }))} /></label>
            <label>Payment Mode<select required disabled={savingTransaction} value={transactionForm.paymentMode} onChange={(event) => setTransactionForm((current) => ({ ...current, paymentMode: event.target.value }))}>
              {transactionPaymentModes.map((mode) => <option key={mode} value={mode}>{mode.replaceAll("_", " ")}</option>)}
            </select></label>
            <label>Bank / UPI Reference Number<input required={needsBankReference} disabled={savingTransaction} value={transactionForm.bankReferenceNumber} onChange={(event) => setTransactionForm((current) => ({ ...current, bankReferenceNumber: event.target.value }))} /></label>
            <label>Transaction Description<input required disabled={savingTransaction} value={transactionForm.description} onChange={(event) => setTransactionForm((current) => ({ ...current, description: event.target.value }))} /></label>
            <label>Supporting Document<input type="file" accept=".pdf,image/jpeg,image/png,image/webp" disabled={uploadingTransactionDocument || savingTransaction} onChange={(event) => uploadTransactionDocument(event.target.files?.[0])} />
              {transactionForm.supportingDocument?.fileUrl && <a href={transactionForm.supportingDocument.fileUrl} target="_blank" rel="noreferrer">{transactionForm.supportingDocument.fileName || "View uploaded document"}</a>}
              {uploadingTransactionDocument && <small>Uploading document…</small>}
            </label>
          </div>
          <p className="daily-report-hint">{selectedType?.[1]} is saved as a separate transaction. Credit sales do not affect cash until a recovery is recorded. ERP-linked invoice/reference numbers cannot be entered again.</p>
          <button className="daily-report-primary" type="submit" disabled={savingTransaction || uploadingTransactionDocument}>{savingTransaction ? "Saving transaction..." : "Save transaction"}</button>
        </form>}
        <h3>Transaction register · {report.storeName}</h3>
        {transactions.length ? <div className="daily-report-table-wrap"><table className="daily-report-table">
          <thead><tr><th>Transaction ID / Date</th><th>Type</th><th>Customer / Supplier</th><th>Invoice / Voucher</th><th>Amount / Mode</th><th>Reference / Description</th><th>Created By</th><th>Approval</th><th>Actions</th></tr></thead>
          <tbody>{transactions.map((transaction) => {
            const typeLabel = TRANSACTION_TYPES.find(([value]) => value === transaction.transactionType)?.[1] || transaction.transactionType;
            const creator = transaction.createdBy?.name || transaction.createdBy?.userId || transaction.createdBy || "—";
            return <tr key={transaction._id}>
              <td>{transaction.transactionId}<br />{new Date(transaction.transactionDate).toLocaleString()}</td>
              <td>{typeLabel}</td>
              <td>{transaction.counterpartyName || "—"}</td>
              <td>{transaction.invoiceNumber || "—"}</td>
              <td>{money(transaction.amount)}<br />{transaction.paymentMode}</td>
              <td>{transaction.bankReferenceNumber || "—"}<br />{transaction.description || "—"}
                {transaction.supportingDocument?.fileUrl && <><br /><a href={transaction.supportingDocument.fileUrl} target="_blank" rel="noreferrer">Supporting document</a></>}
              </td>
              <td>{typeof creator === "object" ? creator.name || "—" : creator}</td>
              <td>{transaction.approvalStatus}{transaction.rejectionReason ? <><br />{transaction.rejectionReason}</> : null}</td>
              <td><div className="daily-report-header-actions">
                {!disabled && transaction.approvalStatus !== "APPROVED" && <button className="daily-report-icon-button danger" type="button" onClick={() => deleteTransaction(transaction._id)}>Delete</button>}
                {canApproveTransactions && transaction.approvalStatus === "PENDING" && <>
                  <button className="daily-report-secondary" type="button" onClick={() => reviewTransaction(transaction._id, "APPROVED")}>Approve</button>
                  <button className="daily-report-icon-button danger" type="button" onClick={() => reviewTransaction(transaction._id, "REJECTED")}>Reject</button>
                </>}
              </div></td>
            </tr>;
          })}</tbody>
        </table></div> : <p className="daily-report-muted">No transactions recorded for this report.</p>}
        <label className="daily-report-check"><input type="checkbox" disabled={disabled || transactions.length > 0} checked={Boolean(data.noActivity && transactions.length === 0)} onChange={(event) => updateData(key, { noActivity: event.target.checked })} /> No transactions to record today</label>
      </>;
    }
    if (key === "sales") return <>
      <h3>ERP-linked sales</h3>
      <SourceTable rows={sources.sales} columns={[["orderNumber", "Order / Invoice"], ["orderDate", "Date"], ["customerName", "Customer"], ["amount", "Amount"], ["status", "Status"]]} />
      <h3>Manual sales not present in ERP</h3>
      <RowsEditor section={key} rows={data.manualRows || []} onChange={setRows} disabled={disabled} />
      <label className="daily-report-check"><input type="checkbox" disabled={disabled} checked={Boolean(data.noActivity)} onChange={(event) => updateData(key, { noActivity: event.target.checked })} /> No sales today</label>
    </>;
    if (key === "purchases") return <>
      <h3>ERP-linked purchase bills</h3>
      <SourceTable rows={sources.bills} columns={[["billNumber", "Bill No."], ["billDate", "Date"], ["supplierName", "Supplier"], ["amount", "Amount"], ["status", "Payment status"]]} />
      <h3>Purchase orders for this store</h3>
      <SourceTable rows={sources.purchaseOrders} columns={[["orderNumber", "PO No."], ["orderDate", "Date"], ["supplierName", "Supplier"], ["status", "Status"]]} />
      <h3>Manual bills not present in ERP</h3><RowsEditor section={key} rows={data.manualRows || []} onChange={setRows} disabled={disabled} />
      <label className="daily-report-check"><input type="checkbox" disabled={disabled} checked={Boolean(data.noActivity)} onChange={(event) => updateData(key, { noActivity: event.target.checked })} /> No purchases today</label>
    </>;
    if (key === "payments") return <>
      <h3>ERP-linked receipts</h3><SourceTable rows={sources.receipts} columns={[["transactionId", "Transaction"], ["date", "Date"], ["description", "Details"], ["amount", "Amount"], ["paymentMode", "Mode"]]} />
      <h3>Manual recoveries and collections not present in ERP</h3><p className="daily-report-hint">Cash sales are recorded in Sales; classify sale receipts as Today’s Sale so they are not double-counted in expected cash.</p><RowsEditor section={key} rows={data.manualRows || []} onChange={setRows} disabled={disabled} />
      <label className="daily-report-check"><input type="checkbox" disabled={disabled} checked={Boolean(data.noActivity)} onChange={(event) => updateData(key, { noActivity: event.target.checked })} /> No collections today</label>
    </>;
    if (key === "expenses") return <>
      <h3>ERP-linked paid expenses</h3><SourceTable rows={sources.expenses} columns={[["transactionId", "Transaction"], ["date", "Date"], ["category", "Category"], ["amount", "Amount"], ["paymentMode", "Mode"]]} />
      <h3>Manual expenses and vouchers</h3><RowsEditor section={key} rows={data.manualRows || []} onChange={setRows} disabled={disabled} />
      {!disabled && (data.manualRows || []).map((row, index) => <label className="daily-report-upload-inline" key={`voucher-${index}`}>Voucher {index + 1}
        <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" disabled={Boolean(uploading)} onChange={(event) => uploadFile(event.target.files?.[0], "expense-bill", "billAttachment", index)} />
        {row.billAttachment && <a href={row.billAttachment} target="_blank" rel="noreferrer">View uploaded voucher</a>}
      </label>)}
      <label className="daily-report-check"><input type="checkbox" disabled={disabled} checked={Boolean(data.noActivity)} onChange={(event) => updateData(key, { noActivity: event.target.checked })} /> No expenses today</label>
    </>;
    if (key === "bankTransactions") return <>
      <h3>Cash deposits and withdrawals</h3>
      <RowsEditor section={key} rows={data.manualRows || []} onChange={setRows} disabled={disabled} />
      <label className="daily-report-check"><input type="checkbox" disabled={disabled} checked={Boolean(data.noActivity)} onChange={(event) => updateData(key, { noActivity: event.target.checked })} /> No bank transactions today</label>
    </>;
    if (key === "attendance") return <>
      <h3>ERP-linked attendance for this Store</h3><SourceTable rows={sources.attendance} columns={[["employeeName", "Employee"], ["status", "Status"], ["checkIn", "Check-in"], ["checkOut", "Check-out"]]} />
      <p className="daily-report-hint">Attendance data is read-only and comes from the centralized Attendance Database. Changes require an approved correction in Attendance Management.</p>
      <label className="daily-report-hint">Advance salary</label>
      {(data.advanceSalary || report.advanceSalary || []).map((row, index) => <div className="daily-report-edit-row" key={`salary-${index}`}>
        <label>Employee<select disabled={disabled} value={row.employeeId?._id || row.employeeId || ""} onChange={(event) => {
          const employee = employees.find((item) => item._id === event.target.value);
          const rows = [...(data.advanceSalary || report.advanceSalary || [])];
          rows[index] = { ...rows[index], employeeId: event.target.value, employeeName: employee?.name || "" };
          updateData(key, { advanceSalary: rows });
        }}><option value="">Select employee</option>{employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.name} · {employee.employeeId}</option>)}</select></label>
        <label>Advance amount<input type="number" min="0" step="0.01" disabled={disabled} value={row.amount ?? ""} onChange={(event) => {
          const rows = [...(data.advanceSalary || report.advanceSalary || [])]; rows[index] = { ...rows[index], amount: event.target.value }; updateData(key, { advanceSalary: rows });
        }} /></label>
        <label>Payment mode<select disabled={disabled} value={row.paymentMode || "CASH"} onChange={(event) => {
          const rows = [...(data.advanceSalary || report.advanceSalary || [])]; rows[index] = { ...rows[index], paymentMode: event.target.value }; updateData(key, { advanceSalary: rows });
        }}>        {["CASH", "UPI", "CARD", "NET_BANKING", "CHEQUE", "OTHER"].map((mode) => <option key={mode}>{mode}</option>)}</select></label>
        {!disabled && <button className="daily-report-icon-button danger" type="button" aria-label="Remove salary advance" onClick={() => updateData(key, { advanceSalary: (data.advanceSalary || report.advanceSalary || []).filter((_, rowIndex) => rowIndex !== index) })}><Trash2 size={16} /></button>}
      </div>)}
      {!disabled && <button className="daily-report-secondary" type="button" onClick={() => updateData(key, { advanceSalary: [...(data.advanceSalary || report.advanceSalary || []), { employeeId: "", employeeName: "", amount: "", paymentMode: "CASH", reason: "" }] })}><Plus size={16} /> Add advance salary</button>}
      <label className="daily-report-check"><input type="checkbox" disabled={disabled} checked={Boolean(data.noActivity)} onChange={(event) => updateData(key, { noActivity: event.target.checked })} /> No attendance or advances to record</label>
    </>;
    if (key === "stock") return <>
      <h3>ERP-linked stock movements</h3><SourceTable rows={sources.stockMovements} columns={[["productName", "Item"], ["movementType", "Movement"], ["quantity", "Quantity"], ["unit", "Unit"], ["amount", "Recorded value"]]} />
      <p className="daily-report-hint">Stock movements are read-only here; this report does not create inventory transactions.</p>
      <h3>Manual stock adjustment notes</h3><RowsEditor section={key} rows={data.manualRows || []} onChange={setRows} disabled={disabled} />
      <label className="daily-report-check"><input type="checkbox" disabled={disabled} checked={Boolean(data.noActivity)} onChange={(event) => updateData(key, { noActivity: event.target.checked })} /> No stock movement today</label>
    </>;
    if (key === "returns") return <>
      <h3>Sales returns</h3><RowsEditor section={key} rows={data.manualRows || []} onChange={setRows} disabled={disabled} />
      <label className="daily-report-check"><input type="checkbox" disabled={disabled} checked={Boolean(data.noActivity)} onChange={(event) => updateData(key, { noActivity: event.target.checked })} /> No returns today</label>
    </>;
    if (key === "commission") return <>
      <h3>ERP-linked commissions</h3><SourceTable rows={sources.commissions} columns={[["payee", "Painter / Staff"], ["reference", "Source"], ["amount", "Net payable"], ["status", "Status"]]} />
      <h3>Manual incentive entries</h3><RowsEditor section={key} rows={data.manualRows || []} onChange={setRows} disabled={disabled} />
      <label className="daily-report-check"><input type="checkbox" disabled={disabled} checked={Boolean(data.noActivity)} onChange={(event) => updateData(key, { noActivity: event.target.checked })} /> No commission or incentive today</label>
    </>;
    if (key === "customerActivity") return <>
      <h3>Enquiries, quotations, orders, visits and follow-ups</h3>
      <RowsEditor section={key} rows={data.manualRows || []} onChange={setRows} disabled={disabled} />
      <label className="daily-report-check"><input type="checkbox" disabled={disabled} checked={Boolean(data.noActivity)} onChange={(event) => updateData(key, { noActivity: event.target.checked })} /> No customer activity today</label>
    </>;
    if (key === "painterActivity") return <>
      <h3>Painter registrations, visits and Spark Club activity</h3>
      <RowsEditor section={key} rows={data.manualRows || []} onChange={setRows} disabled={disabled} />
      <label className="daily-report-check"><input type="checkbox" disabled={disabled} checked={Boolean(data.noActivity)} onChange={(event) => updateData(key, { noActivity: event.target.checked })} /> No painter activity today</label>
    </>;
    if (key === "cash") return <div className="daily-report-cash-summary">
      <div><span>Expected closing cash</span><strong>{money(report.closingBalance)}</strong></div>
      <div><span>Recorded cash transactions</span><strong>{(report.transactions || []).filter((transaction) => transaction.paymentMode === "CASH" && transaction.approvalStatus !== "REJECTED").length}</strong></div>
      <label>Actual closing cash<input type="number" min="0" step="0.01" disabled={disabled} value={data.actualClosingCash ?? report.actualClosingCash ?? ""} onChange={(event) => updateData(key, { actualClosingCash: event.target.value })} /></label>
      <label>Actual closing time<input type="time" disabled={disabled} value={data.actualClosingTime || report.actualClosingTime || ""} onChange={(event) => updateData(key, { actualClosingTime: event.target.value })} /></label>
      <div><span>Difference</span><strong>{money(Number(data.actualClosingCash ?? report.actualClosingCash ?? 0) - Number(report.closingBalance || 0))}</strong></div>
      {Number(data.actualClosingCash ?? report.actualClosingCash ?? report.closingBalance) < Number(report.closingBalance || 0) && <>
        <label>Manager explanation for cash shortage<input required disabled={disabled} value={data.cashDifferenceReason ?? report.cashDifferenceReason ?? ""} onChange={(event) => updateData(key, { cashDifferenceReason: event.target.value })} /></label>
        <div className="daily-report-alert error"><strong>Cash shortage · {money(Number(report.closingBalance || 0) - Number(data.actualClosingCash ?? report.actualClosingCash ?? 0))}</strong><br />Manager explanation and verification approval are required.</div>
      </>}
      <div className="daily-report-photo">
        <strong>Closing Store Photo</strong>
        {report.closingPhoto?.fileUrl ? <button className="daily-report-photo-preview" type="button" onClick={() => setPreviewPhoto(report.closingPhoto.fileUrl)}><img src={report.closingPhoto.fileUrl} alt="Closing Store" /><span>Click to preview</span></button> : <p className="daily-report-muted">No closing photo uploaded.</p>}
        {!disabled && <label className="daily-report-secondary"><Upload size={15} /> {uploading === "closingPhoto" ? "Uploading..." : "Upload closing photo"}
          <input hidden type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={Boolean(uploading)} onChange={(event) => uploadFile(event.target.files?.[0], "closing-photo", "closingPhoto")} />
        </label>}
      </div>
    </div>;
    if (key === "tally") return <div className="daily-report-cash-summary">
      <div><span>Tally closing stock</span><strong>{sources.tally?.closingStockValue == null ? "Not synced" : money(sources.tally.closingStockValue)}</strong></div>
      <div><span>Valuation date</span><strong>{sources.tally?.valuationDate ? new Date(sources.tally.valuationDate).toLocaleDateString() : "—"}</strong></div>
      {sources.tally?.closingStockValue == null && <label>Manual closing stock amount<input type="number" min="0" step="0.01" disabled={disabled} value={data.manualValue ?? ""} onChange={(event) => updateData(key, { manualValue: event.target.value })} /></label>}
      <label className="daily-report-check"><input type="checkbox" disabled={disabled} checked={Boolean(data.noTally)} onChange={(event) => updateData(key, { noTally: event.target.checked })} /> Tally is not configured for this store</label>
    </div>;
    return <>
      <label className="daily-report-notes">Notes<textarea rows="4" disabled={disabled} value={data.remarks ?? report.remarks ?? ""} onChange={(event) => updateData(key, { remarks: event.target.value })} /></label>
      <label className="daily-report-notes">Issues<textarea rows="3" disabled={disabled} value={data.issues ?? ""} onChange={(event) => updateData(key, { issues: event.target.value })} /></label>
      <label className="daily-report-notes">Pending work<textarea rows="3" disabled={disabled} value={data.pendingWork ?? ""} onChange={(event) => updateData(key, { pendingWork: event.target.value })} /></label>
      <label className="daily-report-notes">Tomorrow's plan<textarea rows="3" disabled={disabled} value={data.tomorrowPlan ?? ""} onChange={(event) => updateData(key, { tomorrowPlan: event.target.value })} /></label>
      <label className="daily-report-check"><input type="checkbox" disabled={disabled} checked={Boolean(data.noRemarks)} onChange={(event) => updateData(key, { noRemarks: event.target.checked })} /> No issues or pending work to report</label>
      <h3>Supporting documents</h3>
      {(report.documents || []).map((document, index) => <p key={document._id || index}><a href={document.fileUrl} target="_blank" rel="noreferrer">{document.fileName || `Document ${index + 1}`}</a></p>)}
      {!disabled && <label className="daily-report-upload-inline">Upload document
        <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" disabled={Boolean(uploading)} onChange={(event) => uploadFile(event.target.files?.[0], "supporting-document", "document")} />
      </label>}
      <p className="daily-report-hint">Save the opening, transactions, activities, closing and remarks during the day; submit when all sections are complete.</p>
    </>;
  };

  const saveable = !readOnly && !saving;
  if (loading) return <main className="daily-report-page"><p>Loading daily report...</p></main>;
  if (!report) return <main className="daily-report-page"><p role="alert">{error || "Daily report not found."}</p><button className="daily-report-secondary" type="button" onClick={() => navigate(-1)}>Back</button></main>;

  return <main className="daily-report-page">
    <header className="daily-report-header">
      <div><button className="daily-report-back" type="button" onClick={() => navigate(-1)}><ArrowLeft size={16} /> Daily Reports</button><h1>{readOnly ? "Daily Report Details" : "Daily Operations Entry"}</h1><p>{report.storeName} · {String(report.reportDate).slice(0, 10)} · {report.shift}{report.status === "APPROVED" ? " · APPROVED / LOCKED" : ""}</p></div>
      <div className="daily-report-header-actions">
        <button className="daily-report-secondary" type="button" onClick={downloadPdf}><Download size={16} /> Download PDF</button>
        {!readOnly && <>
          <button className="daily-report-primary" type="button" disabled={saving || completeCount < SECTION_LIST.length} onClick={submitReport}><Check size={16} /> Submit Report</button>
          {completeCount < SECTION_LIST.length && <small>Complete all sections ({completeCount}/{SECTION_LIST.length})</small>}
        </>}
      </div>
    </header>
    {error && <div className="daily-report-alert error" role="alert">{error}</div>}
    {success && <div className="daily-report-alert success" role="status">{success}</div>}
    <section className="daily-report-progress"><div><strong>{completeCount}/{SECTION_LIST.length}</strong><span>sections complete</span></div><progress max={SECTION_LIST.length} value={completeCount} /></section>
    {readOnly ? <section className="daily-report-readonly-sections">
      {SECTION_LIST.map(([key, title], index) => <details key={key} open={index === 0}>
        <summary><span>{index + 1}. {title}</span><b className={sectionState.get(key) === "COMPLETE" ? "complete" : "pending"}>{sectionState.get(key) || "PENDING"}</b></summary>
        <div className="daily-report-section-content">{renderSection(key, true)}</div>
      </details>)}
    </section> : <div className="daily-report-workspace">
      <nav className="daily-report-section-nav" aria-label="Daily report sections">
        {SECTION_LIST.map(([key, title], index) => <button key={key} type="button" className={activeKey === key ? "active" : ""} onClick={() => { setActiveKey(key); setEditingKey(sectionState.get(key) === "COMPLETE" ? "" : key); }}>
          <span>{index + 1}. {title}</span><b className={sectionState.get(key) === "COMPLETE" ? "complete" : "pending"}>{sectionState.get(key) || "PENDING"}</b>
        </button>)}
      </nav>
      <section className="daily-report-section-card">
        <div className="daily-report-section-heading"><div><h2>{SECTION_LIST.find(([key]) => key === activeKey)?.[1]}</h2><p>{linkedRows.length ? `${linkedRows.length} matching ERP record(s) found` : "Review linked ERP data and add only records that do not already exist."}</p></div>
          {sectionState.get(activeKey) === "COMPLETE" && editingKey !== activeKey && <button className="daily-report-secondary" type="button" onClick={() => setEditingKey(activeKey)}>Edit</button>}
        </div>
        <div className="daily-report-section-content">{renderSection(activeKey, editingKey !== activeKey)}</div>
        <footer className="daily-report-section-footer">
          <span>{sectionState.get(activeKey) === "COMPLETE" ? "Completed" : "Pending"}</span>
          {saveable && editingKey === activeKey && <button className="daily-report-primary" type="button" onClick={() => saveSection()}><Save size={16} /> {saving ? "Saving..." : "Save section"}</button>}
        </footer>
        {activeKey === "submission" && !readOnly && completeCount < SECTION_LIST.length &&
          <p className="daily-report-hint">Complete all sections before submitting ({completeCount}/{SECTION_LIST.length}).</p>}
      </section>
    </div>}
    {previewPhoto && <div className="daily-report-photo-modal" role="presentation" onClick={() => setPreviewPhoto("")}><button type="button" aria-label="Close preview" onClick={() => setPreviewPhoto("")}>×</button><img src={previewPhoto} alt="Store report photo preview" /></div>}
  </main>;
}
