import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { ArrowLeft, Check, Download, Plus, Save, Trash2, Upload } from "lucide-react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { API_BASE_URL } from "../../config/api";
import "../../css/superadmin/dailyReportOperations.css";

const API = `${API_BASE_URL}/api/daily-cash-reports`;
const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const SECTION_LIST = [
  ["opening", "Opening & Store Details"],
  ["sales", "Sales Details"],
  ["purchases", "Purchase Details"],
  ["payments", "Payment & Collections"],
  ["expenses", "Expenses"],
  ["attendance", "Attendance & Salary"],
  ["stock", "Stock Inward & Outward"],
  ["returns", "Sales Return"],
  ["commission", "Commission & Incentive"],
  ["cash", "Closing Cash Summary"],
  ["tally", "Closing Stock & Tally"],
  ["submission", "Photos, Notes & Final Submission"],
];
const ROW_FIELDS = {
  sales: [["invoiceNo", "Invoice No."], ["customerName", "Customer"], ["amount", "Net amount", "number"], ["paymentMode", "Sale mode", "salesMode"]],
  purchases: [["billNo", "Bill No."], ["vendorName", "Supplier"], ["amount", "Bill amount", "number"], ["paymentStatus", "Payment status", "purchaseStatus"], ["paidAmount", "Paid amount", "number"]],
  payments: [["classification", "Type", "classification"], ["customerName", "Customer"], ["receiptNo", "Receipt No."], ["invoiceNo", "Invoice No."], ["amount", "Amount", "number"], ["paymentMode", "Mode", "mode"]],
  expenses: [["referenceNo", "Reference No."], ["expenseHead", "Category"], ["payee", "Payee"], ["amount", "Amount", "number"], ["paymentMode", "Mode", "mode"], ["billAttachment", "Voucher URL"]],
  attendance: [["employeeName", "Employee"], ["status", "Attendance", "attendance"], ["checkIn", "Check-in"], ["checkOut", "Check-out"], ["remarks", "Notes"]],
  stock: [["productName", "Item"], ["movementType", "Movement", "movement"], ["quantity", "Quantity", "number"], ["unit", "Unit"], ["value", "Value", "number"]],
  returns: [["returnNo", "Return No."], ["invoiceNo", "Invoice No."], ["customerName", "Customer"], ["amount", "Refund amount", "number"], ["refundMode", "Refund mode", "mode"]],
  commission: [["payee", "Painter / Staff"], ["commissionType", "Type"], ["amount", "Amount", "number"], ["remarks", "Notes"]],
};
const DEFAULT_ROWS = {
  sales: { invoiceNo: "", customerName: "", amount: "", paymentMode: "CASH" },
  purchases: { billNo: "", vendorName: "", amount: "", paymentStatus: "CREDIT", paidAmount: "", paymentMode: "CASH" },
  payments: { classification: "TODAYS_SALE", customerName: "", receiptNo: "", invoiceNo: "", amount: "", paymentMode: "CASH" },
  expenses: { referenceNo: "", expenseHead: "", payee: "", amount: "", paymentMode: "CASH", billAttachment: "" },
  attendance: { employeeName: "", status: "PRESENT", checkIn: "", checkOut: "", remarks: "" },
  stock: { productName: "", movementType: "INWARD", quantity: "", unit: "", value: "" },
  returns: { returnNo: "", invoiceNo: "", customerName: "", amount: "", refundMode: "CASH" },
  commission: { payee: "", commissionType: "PAINTER", amount: "", remarks: "" },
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
        {["CASH", "UPI", "CARD", "NET_BANKING", "OTHER"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
      </select>;
    }
    if (type === "salesMode") {
      return <select aria-label={label} disabled={disabled} value={row[field] || "CASH"} onChange={(event) => setRow(index, field, event.target.value)}>
        {["CASH", "UPI", "CARD", "NET_BANKING", "OTHER", "CREDIT"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
      </select>;
    }
    if (type === "purchaseStatus") {
      return <select aria-label={label} disabled={disabled} value={row[field] || "CREDIT"} onChange={(event) => setRow(index, field, event.target.value)}>
        {["CASH_PAID", "CREDIT", "PARTIAL"].map((item) => <option key={item}>{item}</option>)}
      </select>;
    }
    if (type === "classification") {
      return <select aria-label={label} disabled={disabled} value={row[field] || "TODAYS_SALE"} onChange={(event) => setRow(index, field, event.target.value)}>
        {["TODAYS_SALE", "OLD_RECOVERY", "CUSTOMER_ADVANCE"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
      </select>;
    }
    if (type === "attendance") {
      return <select aria-label={label} disabled={disabled} value={row[field] || "PRESENT"} onChange={(event) => setRow(index, field, event.target.value)}>
        {["PRESENT", "HALF_DAY", "LEAVE"].map((item) => <option key={item}>{item}</option>)}
      </select>;
    }
    if (type === "movement") {
      return <select aria-label={label} disabled={disabled} value={row[field] || "INWARD"} onChange={(event) => setRow(index, field, event.target.value)}>
        {["INWARD", "OUTWARD"].map((item) => <option key={item}>{item}</option>)}
      </select>;
    }
    return <input aria-label={label} type={type === "number" ? "number" : "text"} min={type === "number" ? "0" : undefined} step={type === "number" ? "0.01" : undefined} disabled={disabled} value={row[field] ?? ""} placeholder={label} onChange={(event) => setRow(index, field, event.target.value)} />;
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
  const initialPhotosHandled = useRef(false);
  const automaticPdfHandled = useRef(false);

  const currentUser = useMemo(() => {
    try { return JSON.parse(localStorage.getItem("user") || "{}"); } catch { return {}; }
  }, []);
  const userRole = String(currentUser.role || "").toUpperCase();
  const canEditReports = ["SUPER_ADMIN", "DIRECTOR", "MANAGER"].includes(userRole);
  const canApproveReports = ["SUPER_ADMIN", "DIRECTOR"].includes(userRole);
  const readOnly = searchParams.get("view") === "1" ||
    ["SUBMITTED", "APPROVED"].includes(report?.status) ||
    !canEditReports;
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
      setSuccess("Report submitted for admin review.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to submit report");
    } finally {
      setSaving(false);
    }
  };

  const approveOpeningCash = async () => {
    setSaving(true);
    setError("");
    try {
      const response = await axios.post(`${API}/${id}/opening-balance/approve`, {}, auth());
      setReport(response.data.report);
      setSuccess("Opening cash approved. The report can now be submitted when all sections are complete.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to approve opening cash");
    } finally {
      setSaving(false);
    }
  };

  const reviewReport = async (action) => {
    const rejectionReason = action === "reject" ? window.prompt("Enter the rejection reason:") : "";
    if (action === "reject" && !rejectionReason?.trim()) return;
    setSaving(true);
    try {
      const response = await axios.post(`${API}/${id}/${action}`, action === "reject" ? { rejectionReason } : {}, auth());
      setReport(response.data.report);
      setSuccess(action === "approve" ? "Report approved and locked." : "Report rejected. The creator can edit and resubmit it.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || `Unable to ${action} report`);
    } finally {
      setSaving(false);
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
      doc.text(`${report.storeName} | ${new Date(report.reportDate).toLocaleDateString()} | ${report.shift} | ${report.status}`, 40, 65);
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
        ["Report time", report.reportTime],
        ["Shift", report.shift],
        ["Branch", report.branch],
        ["Store", report.storeName],
        ["Store Manager", report.storeManagerName || "Not assigned"],
        ["Assistant Manager", report.assistantManagerName || "Not assigned"],
        ["Authorized Cashier", report.cashierName],
        ["Opening Cash", money(report.openingCashBalance)],
        ["Opening Cash Approval", report.openingBalanceStatus || "PENDING"],
      ].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value || "—"}</strong></div>)}
      <p className="daily-report-hint">Manager, assistant and cashier details are taken from the selected Store assignment.</p>
    </div>;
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
      <h3>Manual collections not present in ERP</h3><RowsEditor section={key} rows={data.manualRows || []} onChange={setRows} disabled={disabled} />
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
    if (key === "attendance") return <>
      <h3>ERP-linked attendance for this Store</h3><SourceTable rows={sources.attendance} columns={[["employeeName", "Employee"], ["status", "Status"], ["checkIn", "Check-in"], ["checkOut", "Check-out"]]} />
      <h3>Manual attendance corrections</h3><RowsEditor section={key} rows={data.manualRows || []} onChange={setRows} disabled={disabled} />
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
        }}>{["CASH", "UPI", "CARD", "NET_BANKING", "OTHER"].map((mode) => <option key={mode}>{mode}</option>)}</select></label>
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
    if (key === "cash") return <div className="daily-report-cash-summary">
      <div><span>Expected closing cash</span><strong>{money(report.closingBalance)}</strong></div>
      <label>Actual closing cash<input type="number" min="0" step="0.01" disabled={disabled} value={data.actualClosingCash ?? report.actualClosingCash ?? ""} onChange={(event) => updateData(key, { actualClosingCash: event.target.value })} /></label>
      <label>Actual closing time<input type="time" disabled={disabled} value={data.actualClosingTime || report.actualClosingTime || ""} onChange={(event) => updateData(key, { actualClosingTime: event.target.value })} /></label>
      <div><span>Difference</span><strong>{money(Number(data.actualClosingCash ?? report.actualClosingCash ?? 0) - Number(report.closingBalance || 0))}</strong></div>
    </div>;
    if (key === "tally") return <div className="daily-report-cash-summary">
      <div><span>Tally closing stock</span><strong>{sources.tally?.closingStockValue == null ? "Not synced" : money(sources.tally.closingStockValue)}</strong></div>
      <div><span>Valuation date</span><strong>{sources.tally?.valuationDate ? new Date(sources.tally.valuationDate).toLocaleDateString() : "—"}</strong></div>
      {sources.tally?.closingStockValue == null && <label>Manual closing stock amount<input type="number" min="0" step="0.01" disabled={disabled} value={data.manualValue ?? ""} onChange={(event) => updateData(key, { manualValue: event.target.value })} /></label>}
      <label className="daily-report-check"><input type="checkbox" disabled={disabled} checked={Boolean(data.noTally)} onChange={(event) => updateData(key, { noTally: event.target.checked })} /> Tally is not configured for this store</label>
    </div>;
    return <>
      <div className="daily-report-photo-grid">
        {[
          ["openingPhoto", "Opening Store Photo", "opening-photo"],
          ["closingPhoto", "Closing Store Photo", "closing-photo"],
        ].map(([field, label, category]) => <div className="daily-report-photo" key={field}>
          <strong>{label}</strong>
          {report[field]?.fileUrl ? <button className="daily-report-photo-preview" type="button" onClick={() => setPreviewPhoto(report[field].fileUrl)}><img src={report[field].fileUrl} alt={label} /><span>Click to preview</span></button> : <p className="daily-report-muted">No photo uploaded.</p>}
          {!disabled && <label className="daily-report-secondary"><Upload size={15} /> {uploading === field ? "Uploading..." : "Upload photo"}
            <input hidden type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={Boolean(uploading)} onChange={(event) => uploadFile(event.target.files?.[0], category, field)} />
          </label>}
        </div>)}
      </div>
      <label className="daily-report-notes">Notes<textarea rows="4" disabled={disabled} value={data.remarks ?? report.remarks ?? ""} onChange={(event) => updateData(key, { remarks: event.target.value })} /></label>
      <h3>Supporting documents</h3>
      {(report.documents || []).map((document, index) => <p key={document._id || index}><a href={document.fileUrl} target="_blank" rel="noreferrer">{document.fileName || `Document ${index + 1}`}</a></p>)}
      {!disabled && <label className="daily-report-upload-inline">Upload document
        <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" disabled={Boolean(uploading)} onChange={(event) => uploadFile(event.target.files?.[0], "supporting-document", "document")} />
      </label>}
      <p className="daily-report-hint">The report remains a draft until all 12 sections are complete and submitted.</p>
    </>;
  };

  const saveable = !readOnly && !saving;
  if (loading) return <main className="daily-report-page"><p>Loading daily report...</p></main>;
  if (!report) return <main className="daily-report-page"><p role="alert">{error || "Daily report not found."}</p><button className="daily-report-secondary" type="button" onClick={() => navigate(-1)}>Back</button></main>;

  return <main className="daily-report-page">
    <header className="daily-report-header">
      <div><button className="daily-report-back" type="button" onClick={() => navigate(-1)}><ArrowLeft size={16} /> Daily Reports</button><h1>{readOnly ? "Daily Report Details" : "Daily Operations Entry"}</h1><p>{report.storeName} · {String(report.reportDate).slice(0, 10)} · {report.shift} · {report.status}</p></div>
      <div className="daily-report-header-actions">
        <button className="daily-report-secondary" type="button" onClick={downloadPdf}><Download size={16} /> Download PDF</button>
        {canApproveReports && report.status === "SUBMITTED" && <>
          <button className="daily-report-primary" type="button" disabled={saving} onClick={() => reviewReport("approve")}>Approve & Lock</button>
          <button className="daily-report-secondary" type="button" disabled={saving} onClick={() => reviewReport("reject")}>Reject</button>
        </>}
        {canApproveReports &&
          report.openingBalanceSource === "MANUAL" && report.openingBalanceStatus === "PENDING" &&
          ["DRAFT", "SUBMITTED"].includes(report.status) && <button className="daily-report-primary" type="button" disabled={saving} onClick={approveOpeningCash}>Approve opening cash</button>}
      </div>
    </header>
    {error && <div className="daily-report-alert error" role="alert">{error}</div>}
    {success && <div className="daily-report-alert success" role="status">{success}</div>}
    <section className="daily-report-progress"><div><strong>{completeCount}/12</strong><span>sections complete</span></div><progress max="12" value={completeCount} /></section>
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
        {activeKey === "submission" && !readOnly && <div className="daily-report-final-submit">
          <button className="daily-report-primary" type="button" disabled={saving || completeCount < 12} onClick={submitReport}><Check size={16} /> Submit Report</button>
          {completeCount < 12 && <small>Complete all sections before submitting ({completeCount}/12).</small>}
        </div>}
      </section>
    </div>}
    {previewPhoto && <div className="daily-report-photo-modal" role="presentation" onClick={() => setPreviewPhoto("")}><button type="button" aria-label="Close preview" onClick={() => setPreviewPhoto("")}>×</button><img src={previewPhoto} alt="Store report photo preview" /></div>}
  </main>;
}
