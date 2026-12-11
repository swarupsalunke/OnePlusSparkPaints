
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    FileText,
    FileSpreadsheet,
    RefreshCw,
    ChartColumn,
    ShoppingCart,
    MapPinned,
    Wallet,
    ClipboardList,
    AlertCircle,
    LoaderCircle,
    FileSearch,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import "../../css/salesExecutive/Reports.css";
import { API_BASE_URL } from "../../config/api";
import { buildSalesBreakdown, getVisitRows } from "../../utils/salesExecutiveReporting";

const getToken = () =>
    localStorage.getItem("token") ||
    localStorage.getItem("authToken") ||
    localStorage.getItem("accessToken") ||
    "";

const fetchList = async (path, key, signal) => {
    const token = getToken();
    if (!token) throw new Error("Please log in again.");
    const response = await fetch(`${API_BASE_URL}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal,
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "Failed to fetch report data.");
    if (!Array.isArray(data[key])) throw new Error("Invalid report response.");
    return data;
};

const REPORT_TYPES = {
    "Daily Reports": [
        "Daily Sales", "Visit Summary", "Collections", "Orders",
        "Leads", "Registrations", "Complaints",
    ],
    "Visit Report": [
        "Planned Visits", "Completed Visits", "Missed Visits", "GPS Report",
    ],
    "Sales Report": [
        "Product-wise", "Dealer-wise", "Territory-wise", "Executive-wise",
    ],
    "Collection Report": ["Outstanding", "Collected", "Pending"],
    "Expense Report": ["Travel", "Food", "Accommodation", "Miscellaneous"],
};

const REPORT_ICONS = {
    "Daily Reports": ChartColumn,
    "Visit Report": MapPinned,
    "Sales Report": ShoppingCart,
    "Collection Report": Wallet,
    "Expense Report": FileSpreadsheet,
};

const formatCurrency = (amount) =>
    Number(amount || 0).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    });

const formatDate = (date) => {
    if (!date) return "—";
    const parsed = new Date(date);
    return Number.isNaN(parsed.getTime())
        ? "—"
        : parsed.toLocaleDateString("en-IN");
};

const toDateInput = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

const getVisitStatus = (visit) =>
    String(visit.visitStatus || "").toUpperCase();

export default function Reports() {
    const today = toDateInput(new Date());

    const [category, setCategory] = useState("Daily Reports");
    const [reportType, setReportType] = useState("Orders");
    const [startDate, setStartDate] = useState(today);
    const [endDate, setEndDate] = useState(today);
    const [search, setSearch] = useState("");
    const [orders, setOrders] = useState([]);
    const [visits, setVisits] = useState([]);
    const [otherRows, setOtherRows] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [loaded, setLoaded] = useState(false);
    const [warning, setWarning] = useState("");
    const requestId = useRef(0);

    const isOrdersReport =
        category === "Daily Reports" &&
        ["Orders", "Daily Sales"].includes(reportType);

    const isVisitReport = category === "Visit Report" || (category === "Daily Reports" && reportType === "Visit Summary");

    const isOtherReport = (category === "Daily Reports" && ["Collections", "Leads", "Registrations", "Complaints"].includes(reportType)) || category === "Collection Report";
    const isSalesBreakdown = category === "Sales Report" && ["Product-wise", "Dealer-wise", "Executive-wise"].includes(reportType);
    const isConnectedReport = isOrdersReport || isVisitReport || isOtherReport || isSalesBreakdown;
    const validRange = !startDate || !endDate || startDate <= endDate;

    const fetchReportData = useCallback(async (signal) => {
        const currentRequest = ++requestId.current;
        setLoaded(false);
        if (!validRange) {
            setError("Start date cannot be after end date.");
            setLoading(false);
            return;
        }

        setLoading(true);
        setError("");
        setWarning("");

        try {
            if (isOrdersReport || isSalesBreakdown) {
                const data = await fetchList("/api/sales-executive/orders", "orders", signal);
                const incomplete = isSalesBreakdown && data.orders.some((order) => {
                    if (order.status !== "Delivered") return false;
                    if (order.totalAmount == null || !Number.isFinite(Number(order.totalAmount))) return true;
                    return reportType === "Product-wise" && (!Array.isArray(order.items) || order.items.some((item) =>
                        item.quantity == null || item.lineTotal == null ||
                        !Number.isFinite(Number(item.quantity)) || !Number.isFinite(Number(item.lineTotal))));
                });
                if (incomplete) {
                    throw new Error("Delivered order data is incomplete for this report.");
                }
                if (currentRequest === requestId.current) setOrders(data.orders);
            } else if (isVisitReport) {
                const data = await fetchList("/api/sales-executive/beat/my-visits", "data", signal);
                if (currentRequest === requestId.current) {
                    setVisits(data.data);
                    setWarning(data.warning || "");
                }
            } else if (isOtherReport) {
                let rows;
                if (reportType === "Registrations") {
                    const [dealers, painters] = await Promise.all([
                        fetchList("/api/sales-executive/dealer-registrations", "registrations", signal),
                        fetchList("/api/sales-executive/painter-registrations", "data", signal),
                    ]);
                    rows = [
                        ...dealers.registrations.map((item) => ({ date: item.createdAt, ID: item.registrationId, Type: "Dealer", Name: item.dealerName, Status: item.status })),
                        ...painters.data.map((item) => ({ date: item.createdAt, ID: item.registrationId, Type: "Painter", Name: item.name, Status: item.status })),
                    ];
                } else if (reportType === "Leads") {
                    const data = await fetchList("/api/sales-executive/leads", "leads", signal);
                    rows = data.leads.map((item) => ({ date: item.createdAt, Name: item.customerName, Type: item.businessType, Contact: item.contactDetails, Status: item.status }));
                } else if (reportType === "Complaints") {
                    const data = await fetchList("/api/sales-executive/complaints", "complaints", signal);
                    rows = data.complaints.map((item) => ({ date: item.createdAt, ID: item.complaintId, Type: item.complaintType, Description: item.description, Status: item.status }));
                } else if (reportType === "Outstanding") {
                    const data = await fetchList("/api/sales-executive/collections/outstanding-invoices", "invoices", signal);
                    rows = data.invoices.map((item) => ({ date: item.createdAt, Order: item.orderId, Dealer: item.dealer?.name, "Invoice Amount": item.invoiceAmount, "Verified Amount": item.collectedAmount, Outstanding: item.outstandingAmount, Status: item.collectionStatus }));
                } else {
                    const data = await fetchList("/api/sales-executive/collections", "collections", signal);
                    rows = data.collections
                        .filter((item) => reportType === "Collected" ? item.status === "Verified" : reportType === "Pending" ? !["Verified", "Rejected"].includes(item.status) : true)
                        .map((item) => ({ date: item.paymentDate, ID: item.collectionId, Order: item.salesOrder?.orderId, Dealer: item.dealer?.name, Amount: item.paymentAmount, Method: item.paymentMethod, Status: item.status }));
                }
                if (currentRequest === requestId.current) setOtherRows(rows);
            }

            if (currentRequest === requestId.current) setLoaded(true);
        } catch (err) {
            if (err.name !== "AbortError" && currentRequest === requestId.current) {
                setError(err.message || "Unable to fetch report data.");
            }
        } finally {
            if (currentRequest === requestId.current) setLoading(false);
        }
    }, [isOrdersReport, isSalesBreakdown, isVisitReport, isOtherReport, reportType, validRange]);

    useEffect(() => {
        const controller = new AbortController();
        if (isConnectedReport) {
            fetchReportData(controller.signal);
        } else {
            setLoaded(false);
            setError("");
            setWarning("");
            setLoading(false);
        }
        return () => { controller.abort(); requestId.current += 1; };
    }, [fetchReportData, isConnectedReport]);

    const reportRows = useMemo(() => {
        const start = startDate ? new Date(`${startDate}T00:00:00`) : null;
        const end = endDate ? new Date(`${endDate}T23:59:59.999`) : null;
        const keyword = search.trim().toLowerCase();

        if (!validRange || !loaded) return [];
        if (isSalesBreakdown) {
            return buildSalesBreakdown(orders, reportType, start, end, keyword);
        }
        if (isOrdersReport) {
            return orders
                .filter((order) => {
                    if (reportType === "Daily Sales" && order.status !== "Delivered") return false;
                    if (!order.createdAt) return false;
                    const date = new Date(order.createdAt);
                    if (Number.isNaN(date.getTime())) return false;
                    if (start && date < start) return false;
                    if (end && date > end) return false;

                    if (!keyword) return true;

                    return [
                        order.orderId,
                        order.status,
                        order.dealer?.name,
                        order.salesExecutive?.name,
                        ...(order.items || []).map((item) => item.productName),
                    ]
                        .filter(Boolean)
                        .some((value) => String(value).toLowerCase().includes(keyword));
                })
                .sort(
                    (a, b) =>
                        new Date(b.createdAt).getTime() -
                        new Date(a.createdAt).getTime()
                );
        }

        if (isVisitReport) {
            return getVisitRows(
                visits.filter((visit) => {
                    if (!visit.visitDate) return false;
                    const date = new Date(visit.visitDate);
                    if (Number.isNaN(date.getTime())) return false;
                    if (start && date < start) return false;
                    if (end && date > end) return false;

                    if (!keyword) return true;

                    return [
                        visit.customerName,
                        visit.customerMobile,
                        visit.territory,
                        visit.beat,
                        visit.route,
                        visit.assignedTo,
                        visit.visitType,
                        visit.visitStatus,
                    ]
                        .filter(Boolean)
                        .some((value) => String(value).toLowerCase().includes(keyword));
                }),
                reportType
            ).sort(
                (a, b) =>
                    new Date(b.visitDate).getTime() -
                    new Date(a.visitDate).getTime()
            );
        }

        if (isOtherReport) {
            return otherRows.filter((row) => {
                if (!row.date) return false;
                const date = new Date(row.date);
                return !Number.isNaN(date.getTime()) &&
                    (!start || date >= start) && (!end || date <= end) &&
                    (!keyword || Object.values(row).some((value) => String(value ?? "").toLowerCase().includes(keyword)));
            }).sort((a, b) => new Date(b.date) - new Date(a.date));
        }
        return [];
    }, [
        orders,
        visits,
        startDate,
        endDate,
        search,
        isOrdersReport,
        isVisitReport,
        reportType,
        otherRows,
        isOtherReport,
        isSalesBreakdown,
        validRange,
        loaded,
    ]);

    const totalAmount = reportRows.reduce(
        (sum, order) =>
            sum + (isOrdersReport ? Number(order.totalAmount || 0) : 0),
        0
    );

    const deliveredAmount = reportRows.reduce(
        (sum, order) =>
            sum +
            (isOrdersReport && order.status === "Delivered"
                ? Number(order.totalAmount || 0)
                : 0),
        0
    );

    const totalProducts = reportRows.reduce(
        (sum, order) =>
            sum +
            (isOrdersReport
                ? (order.items || []).reduce(
                    (itemSum, item) => itemSum + Number(item.quantity || 0),
                    0
                )
                : 0),
        0
    );

    const exportRows = useMemo(() => {
        if (isOrdersReport) {
            return reportRows.map((order) => ({
                "Order ID": order.orderId || "",
                "Order Date": formatDate(order.createdAt),
                Dealer: order.dealer?.name || "",
                Products: (order.items || [])
                    .map((item) => `${item.productName} (${item.quantity})`)
                    .join(", "),
                "Product Quantity": (order.items || []).reduce(
                    (sum, item) => sum + Number(item.quantity || 0),
                    0
                ),
                "Total Amount": Number(order.totalAmount || 0),
                Status: order.status || "",
            }));
        }

        if (isVisitReport) {
            return reportRows.map((visit) => ({
                "Customer Name": visit.customerName || "",
                "Visit Type": visit.visitType || "",
                "Visit Date": formatDate(visit.visitDate),
                "Visit Time": visit.visitTime || "",
                Territory: visit.territory || "",
                Beat: visit.beat || "",
                Route: visit.route || "",
                "Assigned To": visit.assignedTo || "",
                Status: visit.visitStatus || "",
                Latitude: visit.gpsTracking?.lastLatitude ?? "",
                Longitude: visit.gpsTracking?.lastLongitude ?? "",
                "Last GPS Update": formatDate(visit.gpsTracking?.lastTrackedAt),
            }));
        }

        if (isOtherReport) return reportRows.map(({ date, ...row }) => ({ Date: formatDate(date), ...row }));
        if (isSalesBreakdown) return reportRows;
        return [];
    }, [reportRows, isOrdersReport, isVisitReport, isOtherReport, isSalesBreakdown]);

    const columns = isOrdersReport
        ? [
            ["Order ID", "Order ID"],
            ["Order Date", "Order Date"],
            ["Dealer", "Dealer"],
            ["Products", "Products"],
            ["Product Quantity", "Qty"],
            ["Total Amount", "Total Amount"],
            ["Status", "Status"],
        ]
        : isVisitReport ? [
            ["Customer Name", "Customer"],
            ["Visit Type", "Type"],
            ["Visit Date", "Visit Date"],
            ["Visit Time", "Time"],
            ["Territory", "Territory"],
            ["Beat", "Beat"],
            ["Route", "Route"],
            ["Assigned To", "Assigned To"],
            ["Status", "Status"],
            ...(reportType === "GPS Report"
                ? [
                    ["Latitude", "Latitude"],
                    ["Longitude", "Longitude"],
                    ["Last GPS Update", "Last GPS Update"],
                ]
                : []),
        ] : Object.keys(exportRows[0] || {}).map((key) => [key, key]);

    const exportPDF = () => {
        if (!isConnectedReport || !reportRows.length) {
            setError("There is no loaded report data to export.");
            return;
        }

        const doc = new jsPDF({ orientation: "landscape" });
        doc.setFontSize(16);
        doc.text(`${reportType} Report`, 14, 18);
        doc.setFontSize(10);
        doc.text(`Period: ${startDate} to ${endDate}`, 14, 26);
        doc.text(`Records: ${reportRows.length}`, 14, 33);

        autoTable(doc, {
            startY: 40,
            head: [columns.map((column) => column[1])],
            body: exportRows.map((row) =>
                columns.map((column) => String(row[column[0]] ?? "—"))
            ),
            styles: { fontSize: 7, cellPadding: 2, overflow: "linebreak" },
            headStyles: { fillColor: [37, 99, 235] },
        });

        doc.save(
            `${reportType.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-report.pdf`
        );
    };

    const exportExcel = () => {
        if (!isConnectedReport || !reportRows.length) {
            setError("There is no loaded report data to export.");
            return;
        }

        const workbook = XLSX.utils.book_new();
        const worksheet = XLSX.utils.json_to_sheet(exportRows);
        XLSX.utils.book_append_sheet(workbook, worksheet, "Report");

        XLSX.writeFile(
            workbook,
            `${reportType.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-report.xlsx`
        );
    };

    const handleCategoryChange = (nextCategory) => {
        setCategory(nextCategory);
        setReportType(REPORT_TYPES[nextCategory][0]);
        setSearch("");
    };

    const SelectedIcon = REPORT_ICONS[category] || FileText;

    return (
        <div className="reports-page">
            <header className="reports-header">
                <div>
                    <h1>Reports</h1>
                    <p>View, filter and export your business reports.</p>
                </div>

                <button
                    type="button"
                    className="reports-refresh-btn"
                    onClick={() => fetchReportData()}
                    disabled={loading || !isConnectedReport}
                >
                    <RefreshCw
                        size={17}
                        className={loading ? "reports-spin" : ""}
                    />
                    Refresh
                </button>
            </header>

            <section className="reports-category-grid">
                {Object.entries(REPORT_TYPES).map(([name, types]) => {
                    const Icon = REPORT_ICONS[name];

                    return (
                        <button
                            type="button"
                            key={name}
                            className={`reports-category-card ${category === name ? "active" : ""
                                }`}
                            onClick={() => handleCategoryChange(name)}
                        >
                            <span className="reports-category-icon">
                                <Icon size={21} />
                            </span>
                            <span className="reports-category-text">
                                <strong>{name}</strong>
                                <small>{types.length} report types</small>
                            </span>
                        </button>
                    );
                })}
            </section>

            <section className="reports-filter-panel">
                <div className="reports-panel-heading">
                    <div>
                        <h2>Generate Report</h2>
                        <p>Select the report type and date range.</p>
                    </div>
                    <SelectedIcon size={23} />
                </div>

                <div className="reports-filter-grid">
                    <label>
                        Report Category
                        <select
                            value={category}
                            onChange={(event) => handleCategoryChange(event.target.value)}
                        >
                            {Object.keys(REPORT_TYPES).map((item) => (
                                <option key={item} value={item}>
                                    {item}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label>
                        Report Type
                        <select
                            value={reportType}
                            onChange={(event) => setReportType(event.target.value)}
                        >
                            {REPORT_TYPES[category].map((item) => (
                                <option key={item} value={item}>
                                    {item}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label>
                        Start Date
                        <input
                            type="date"
                            value={startDate}
                            max={endDate || undefined}
                            onChange={(event) => setStartDate(event.target.value)}
                        />
                    </label>

                    <label>
                        End Date
                        <input
                            type="date"
                            value={endDate}
                            min={startDate || undefined}
                            onChange={(event) => setEndDate(event.target.value)}
                        />
                    </label>
                </div>

                <div className="reports-filter-actions">
                    <div className="reports-search">
                        <input
                            type="search"
                            aria-label="Search report records"
                            placeholder={
                                isOrdersReport
                                    ? "Search order, dealer or product..."
                                    : "Search report records..."
                            }
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            disabled={!isConnectedReport}
                        />
                    </div>

                    <div className="reports-export-actions">
                        <button
                            type="button"
                            className="reports-pdf-btn"
                            onClick={exportPDF}
                            disabled={!isConnectedReport || !reportRows.length}
                        >
                            <FileText size={17} />
                            Export PDF
                        </button>

                        <button
                            type="button"
                            className="reports-excel-btn"
                            onClick={exportExcel}
                            disabled={!isConnectedReport || !reportRows.length}
                        >
                            <FileSpreadsheet size={17} />
                            Export Excel
                        </button>
                    </div>
                </div>

                {!isConnectedReport && (
                    <div className="reports-info-note">
                        <AlertCircle size={17} />
                        <span>
                            This report is not connected to an existing data API yet.
                            No sample data is displayed.
                        </span>
                    </div>
                )}
            </section>

            {error && (
                <div className="reports-error" role="alert">
                    <AlertCircle size={18} />
                    <span>{error}</span>
                    <button type="button" onClick={() => setError("")}>
                        Dismiss
                    </button>
                </div>
            )}
            {warning && <div className="reports-info-note" role="status"><AlertCircle size={17} /><span>{warning}</span></div>}
            {!validRange && <div className="reports-error" role="alert">Start date cannot be after end date.</div>}
            {category === "Daily Reports" && reportType === "Daily Sales" && <div className="reports-info-note">Delivered orders by order creation date.</div>}
            {isSalesBreakdown && <div className="reports-info-note">Your delivered orders by order creation date. {reportType === "Product-wise" ? "Values use discounted item totals." : ""}</div>}
            {category === "Collection Report" && <div className="reports-info-note">
                {reportType === "Outstanding" ? "Current outstanding balances, filtered by order creation date." : reportType === "Collected" ? "Verified payments, filtered by payment date." : "Unverified payment entries, filtered by payment date."}
            </div>}

            {isOtherReport || isSalesBreakdown ? (
                <section className="reports-summary-grid">
                    <article className="reports-summary-card">
                        <span className="reports-summary-icon blue"><ClipboardList size={19} /></span>
                        <span>Matching Records</span>
                        <strong>{loaded && validRange ? reportRows.length : "—"}</strong>
                    </article>
                </section>
            ) : <section className="reports-summary-grid">
                <article className="reports-summary-card">
                    <span className="reports-summary-icon blue">
                        {isOrdersReport ? <ShoppingCart size={19} /> : <ClipboardList size={19} />}
                    </span>
                    <span>{isOrdersReport ? "Total Orders" : "Total Visits"}</span>
                    <strong>{isConnectedReport && loaded && validRange ? reportRows.length : "—"}</strong>
                </article>

                <article className="reports-summary-card">
                    <span className="reports-summary-icon green">
                        <Wallet size={19} />
                    </span>
                    <span>{isOrdersReport ? "Total Order Value" : "Completed Visits"}</span>
                    <strong>
                        {!loaded || !validRange ? "—" : isOrdersReport
                            ? formatCurrency(totalAmount)
                            : isVisitReport
                                ? reportRows.filter((visit) => getVisitStatus(visit) === "COMPLETED").length
                                : "—"}
                    </strong>
                </article>

                <article className="reports-summary-card">
                    <span className="reports-summary-icon purple">
                        <FileText size={19} />
                    </span>
                    <span>{isOrdersReport ? "Delivered Value" : "Planned Visits"}</span>
                    <strong>
                        {!loaded || !validRange ? "—" : isOrdersReport
                            ? formatCurrency(deliveredAmount)
                            : isVisitReport
                                ? reportRows.filter((visit) => getVisitStatus(visit) === "PLANNED").length
                                : "—"}
                    </strong>
                </article>

                <article className="reports-summary-card">
                    <span className="reports-summary-icon orange">
                        <MapPinned size={19} />
                    </span>
                    <span>{isOrdersReport ? "Product Quantity" : "Missed Visits"}</span>
                    <strong>
                        {!loaded || !validRange ? "—" : isOrdersReport
                            ? totalProducts.toLocaleString("en-IN")
                            : isVisitReport
                                ? reportRows.filter((visit) => getVisitStatus(visit) === "MISSED").length
                                : "—"}
                    </strong>
                </article>
            </section>}

            <section className="reports-table-panel">
                <div className="reports-table-heading">
                    <div>
                        <h2>{reportType}</h2>
                        <p>
                            {isConnectedReport
                                ? `${reportRows.length} records · ${startDate} to ${endDate}`
                                : "Data will appear when the corresponding API is connected."}
                        </p>
                    </div>

                    {isConnectedReport && (
                        <span className="reports-data-badge">
                            {loaded ? "Live API Data" : loading ? "Loading" : "Unavailable"}
                        </span>
                    )}
                </div>

                {loading && isConnectedReport ? (
                    <div className="reports-state">
                        <LoaderCircle className="reports-spin" size={30} />
                        <p>Loading report data...</p>
                    </div>
                ) : !isConnectedReport ? (
                    <div className="reports-state">
                        <FileSearch size={36} />
                        <h3>Report API not connected</h3>
                        <p>Choose an available report to view data.</p>
                    </div>
                ) : !loaded || !validRange ? (
                    <div className="reports-state">
                        <AlertCircle size={36} />
                        <h3>Report unavailable</h3>
                        <p>{!validRange ? "Choose a valid date range." : "Refresh the report to retry."}</p>
                        {validRange && <button type="button" className="reports-refresh-btn" onClick={() => fetchReportData()}>Try Again</button>}
                    </div>
                ) : reportRows.length === 0 ? (
                    <div className="reports-state">
                        <FileSearch size={36} />
                        <h3>No records found</h3>
                        <p>Try another date range or search term.</p>
                    </div>
                ) : (
                    <div className="reports-table-wrap">
                        <table className="reports-table">
                            <thead>
                                <tr>
                                    {columns.map((column) => (
                                        <th key={column[0]}>{column[1]}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {reportRows.map((row) => {
                                    if (isOtherReport || isSalesBreakdown) {
                                        const exportRow = isSalesBreakdown ? row : { Date: formatDate(row.date), ...Object.fromEntries(Object.entries(row).filter(([key]) => key !== "date")) };
                                        return <tr key={`${row.ID || row.Order || row.Name || ""}-${row.date}-${reportRows.indexOf(row)}`}>
                                            {columns.map(([key]) => <td key={key}>{exportRow[key] == null || exportRow[key] === "" ? "—" : String(exportRow[key])}</td>)}
                                        </tr>;
                                    }
                                    if (isOrdersReport) {
                                        const exportRow = exportRows.find(
                                            (item) => item["Order ID"] === (row.orderId || "")
                                        ) || {};

                                        return (
                                            <tr key={row._id}>
                                                <td className="reports-order-id">{row.orderId || "—"}</td>
                                                <td>{formatDate(row.createdAt)}</td>
                                                <td>{row.dealer?.name || "—"}</td>
                                                <td>
                                                    {(row.items || []).map((item) => item.productName).filter(Boolean).join(", ") || "—"}
                                                </td>
                                                <td>{exportRow["Product Quantity"] ?? 0}</td>
                                                <td className="reports-amount">{formatCurrency(row.totalAmount)}</td>
                                                <td>
                                                    <span
                                                        className={`reports-status status-${String(row.status || "")
                                                            .toLowerCase()
                                                            .replace(/[^a-z]+/g, "-")}`}
                                                    >
                                                        {row.status || "Unknown"}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    }

                                    return (
                                        <tr key={row._id}>
                                            <td>{row.customerName || "—"}</td>
                                            <td>{row.visitType || "—"}</td>
                                            <td>{formatDate(row.visitDate)}</td>
                                            <td>{row.visitTime || "—"}</td>
                                            <td>{row.territory || "—"}</td>
                                            <td>{row.beat || "—"}</td>
                                            <td>{row.route || "—"}</td>
                                            <td>{row.assignedTo || "—"}</td>
                                            <td>
                                                <span
                                                    className={`reports-status status-${String(row.visitStatus || "")
                                                        .toLowerCase()
                                                        .replace(/[^a-z]+/g, "-")}`}
                                                >
                                                    {row.visitStatus || "Unknown"}
                                                </span>
                                            </td>
                                            {reportType === "GPS Report" && (
                                                <>
                                                    <td>{row.gpsTracking?.lastLatitude ?? "—"}</td>
                                                    <td>{row.gpsTracking?.lastLongitude ?? "—"}</td>
                                                    <td>{formatDate(row.gpsTracking?.lastTrackedAt)}</td>
                                                </>
                                            )}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    );
}
