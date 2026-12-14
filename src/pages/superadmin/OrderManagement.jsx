import { useEffect, useRef, useState } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import {
    Search,
    Eye,
    Pencil,
    Trash2,
    ChevronLeft,
    ChevronRight,
    ShoppingCart,
    UserRound,
    Truck,
    CheckCircle,
    XCircle,
    PackageCheck,
    Undo2,
    FileText,
    Navigation,
    Package,
    Download,
    Upload,
} from "lucide-react";

import "../../css/superadmin/orderManagement.css";
import { API_BASE_URL } from "../../config/api";
import PurchaseOrders from "./PurchaseOrders";

const ORDERS_PER_PAGE = 10;
const EXTERNAL_TRANSITIONS = {
    Draft: ["Submitted", "Cancelled"],
    Submitted: ["Under Review", "Cancelled"],
    "Under Review": ["Cancelled"],
    Approved: ["Processing", "Cancelled"],
    Processing: ["Dispatched", "Cancelled"],
    Dispatched: ["Delivered"],
    Delivered: [],
    Cancelled: [],
};
const ADMIN_TRANSITIONS = {
    Draft: ["New", "Cancelled"],
    New: ["Cancelled"],
    Approved: ["Processing", "Cancelled"],
    Processing: ["Dispatched", "Cancelled"],
    Dispatched: ["Delivered"],
    Delivered: [],
    Cancelled: [],
};

const EMPTY_ORDER_FORM = {
    orderNumber: "",
    orderDate: "",
    dealer: "",
    salesExecutive: "",
    orderType: "Dealer Order",
    storeId: "",
    items: [{ product: "", quantity: 1, price: "" }],
    showPricing: false,
    status: "New",
    paymentStatus: "Pending",
    paymentTerms: "",
    deliveryTerms: "",
    quotationValidityDays: "",
    quotationReviewStatus: "Draft",
    quotationNotes: "",
};

const getOrderItems = (items) => items.map((item) => {
    const price = item.price === "" || item.price == null ? null : Number(item.price);
    const quantity = Number(item.quantity);
    return { product: item.product, quantity, price, total: price === null ? null : quantity * price };
});

const getOrderTotal = (items) => items.some((item) => item.total === null)
    ? null
    : items.reduce((sum, item) => sum + item.total, 0);

const formatOrderAmount = (amount) => amount == null
    ? "Not fully priced"
    : `₹${Number(amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const approvalLabel = (order) => order.approval?.state ||
    (["Approved", "Processing", "Dispatched", "Delivered"].includes(order.status) ? "Legacy order" : "Not Requested");

const hasInvalidOrderItem = (item) =>
    !item.product || !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1 ||
    (item.price !== "" && item.price != null && (!Number.isFinite(Number(item.price)) || Number(item.price) < 0));

const productSearchLabel = (product) =>
    `${product.productName || product.name || "Product"} (${product.sku || product._id})`;

const orderProductLabel = (product, fallback) => {
    if (!product || typeof product !== "object") return fallback || "Unavailable";
    return [
        product.productName || product.name || product.sku || fallback || "Unavailable",
        product.sku,
        product.packingSize,
        product.baseType || (product.packingSize ? "Base not configured" : ""),
    ].filter(Boolean).join(" · ");
};

const OrderItems = ({ items, products, setForm, showPricing }) => {
    const updateItem = (index, field, value) => {
        setForm((prev) => ({
            ...prev,
            items: prev.items.map((item, itemIndex) => {
                if (itemIndex !== index) return item;
                const current = products.find((entry) => entry._id === item.product);
                const anchor = products.find((entry) => entry._id === (item.variantAnchor || item.product));
                const variants = anchor?.variantFamily
                    ? products.filter((entry) => entry.variantFamily === anchor.variantFamily)
                    : anchor ? [anchor] : [];
                const selectVariant = (product) => ({
                    ...item,
                    product: product?._id || "",
                    price: product && prev.showPricing ? (product.discountPrice > 0 ? product.discountPrice : product.mrp) ?? "" : "",
                });
                if (field === "search") {
                    const product = products.find((entry) => productSearchLabel(entry) === value);
                    return { ...selectVariant(product), search: value, variantAnchor: product?._id || "", selectedPack: product?.packingSize || "" };
                }
                if (field === "pack") {
                    const matches = variants.filter((entry) => entry.packingSize === value && entry.baseType === current?.baseType);
                    const product = matches.length === 1 ? matches[0] : null;
                    return { ...selectVariant(product), variantAnchor: anchor?._id || "", selectedPack: value, search: product ? productSearchLabel(product) : item.search ?? (anchor ? productSearchLabel(anchor) : "") };
                }
                if (field === "variant") {
                    const selectedPack = item.selectedPack ?? current?.packingSize ?? "";
                    const product = variants.find((entry) => entry._id === value && entry.packingSize === selectedPack);
                    return { ...selectVariant(product), search: product ? productSearchLabel(product) : item.search, variantAnchor: anchor?._id || "" };
                }
                return { ...item, [field]: value };
            }),
        }));
    };

    const calculatedItems = getOrderItems(items);
    const total = getOrderTotal(calculatedItems);
    const selectedItems = items.filter((item) => item.product);
    const packSummary = new Map();
    let packages = 0;
    let litres = 0;
    let kilograms = 0;
    let unknownPacks = 0;
    selectedItems.forEach((item) => {
        const quantity = Number(item.quantity);
        if (!Number.isInteger(quantity) || quantity < 1) return;
        const pack = products.find((product) => product._id === item.product)?.packingSize || "";
        packages += quantity;
        packSummary.set(pack || "Unknown pack size", (packSummary.get(pack || "Unknown pack size") || 0) + quantity);
        const match = pack.trim().match(/^(\d+(?:\.\d+)?)\s*(ml|l|ltr|ltrs|litre|litres|liter|liters|kg|kgs|kilogram|kilograms|g|gm|gram|grams)\b/i);
        if (!match) {
            unknownPacks += quantity;
            return;
        }
        const size = Number(match[1]) * quantity;
        const unit = match[2].toLowerCase();
        if (unit === "ml") litres += size / 1000;
        else if (["g", "gm", "gram", "grams"].includes(unit)) kilograms += size / 1000;
        else if (unit.startsWith("k")) kilograms += size;
        else litres += size;
    });

    return (
        <section className="order-items-editor" aria-label="Order items">
            <div className="order-items-heading">
                <h3>Order Items</h3>
                <button type="button" className="order-item-add" onClick={() => setForm((prev) => ({
                    ...prev, items: [...prev.items, { product: "", quantity: 1, price: "" }],
                }))}>+ Add Product</button>
            </div>
            <label className="order-pricing-toggle">
                <input type="checkbox" checked={showPricing} onChange={(e) => setForm((prev) => ({ ...prev, showPricing: e.target.checked }))} />
                <span>Enable Rate &amp; Amount (Optional)</span>
            </label>
            <p className="order-pricing-note">Hiding these columns keeps any entered or imported rates.</p>
            {items.map((item, index) => {
                const selectedProduct = products.find((product) => product._id === item.product);
                const anchor = products.find((product) => product._id === (item.variantAnchor || item.product));
                const variants = anchor?.variantFamily
                    ? products.filter((product) => product.variantFamily === anchor.variantFamily)
                    : anchor ? [anchor] : [];
                const selectedPack = item.selectedPack ?? selectedProduct?.packingSize ?? "";
                const packOptions = [...new Set(variants.map((product) => product.packingSize).filter(Boolean))];
                const packVariants = variants.filter((product) => product.packingSize === selectedPack);
                return (
                <div className={`order-item-row${showPricing ? "" : " without-pricing"}`} key={index}>
                    <div className="order-form-group">
                        <label htmlFor={`order-product-${index}`}>Smart Item Search {index + 1}</label>
                        <input id={`order-product-${index}`} list={`order-products-${index}`} required
                            placeholder="Type item name or code"
                            value={item.search ?? (products.find((product) => product._id === item.product) ? productSearchLabel(products.find((product) => product._id === item.product)) : "")}
                            onChange={(e) => updateItem(index, "search", e.target.value)} />
                        <datalist id={`order-products-${index}`}>
                            {products.map((product) => (
                                <option key={product._id} value={productSearchLabel(product)} />
                            ))}
                        </datalist>
                    </div>
                    <div className="order-form-group">
                        <label htmlFor={`order-pack-${index}`}>Pack Size</label>
                        <select id={`order-pack-${index}`} required value={selectedPack} disabled={!anchor} onChange={(e) => updateItem(index, "pack", e.target.value)}>
                            <option value="">Select pack size</option>
                            {packOptions.map((pack) => <option key={pack} value={pack}>{pack}</option>)}
                        </select>
                    </div>
                    <div className="order-form-group">
                        <label htmlFor={`order-base-${index}`}>Base / SKU</label>
                        <select id={`order-base-${index}`} required value={item.product || ""} disabled={!selectedPack} onChange={(e) => updateItem(index, "variant", e.target.value)}>
                            <option value="">Select base / SKU</option>
                            {packVariants.map((product) => (
                                <option key={product._id} value={product._id}>{product.baseType || "Not configured"} — {product.sku}</option>
                            ))}
                        </select>
                    </div>
                    <div className="order-form-group">
                        <label htmlFor={`order-quantity-${index}`}>Quantity</label>
                        <input id={`order-quantity-${index}`} type="number" min="1" step="1" required value={item.quantity} onChange={(e) => updateItem(index, "quantity", e.target.value)} />
                    </div>
                    {showPricing && (
                        <>
                            <div className="order-form-group">
                                <label htmlFor={`order-price-${index}`}>Unit Price (₹) (Optional)</label>
                                <input id={`order-price-${index}`} type="number" min="0" step="any" value={item.price ?? ""} onChange={(e) => updateItem(index, "price", e.target.value)} />
                            </div>
                            <div className="order-item-total">
                                <span>Line Total</span>
                                <strong>{formatOrderAmount(calculatedItems[index].total)}</strong>
                            </div>
                        </>
                    )}
                    <div className="order-item-actions">
                        <button type="button" className="order-item-add" aria-label={`Duplicate product ${index + 1}`} onClick={() => setForm((prev) => ({
                            ...prev, items: [...prev.items.slice(0, index + 1), { ...prev.items[index] }, ...prev.items.slice(index + 1)],
                        }))}>Copy</button>
                        <button type="button" className="order-item-remove" aria-label={`Remove product ${index + 1}`} disabled={items.length === 1} onClick={() => setForm((prev) => ({
                            ...prev, items: prev.items.filter((_, itemIndex) => itemIndex !== index),
                        }))}><Trash2 size={16} /></button>
                    </div>
                </div>
            );
            })}
            <div className="order-items-summary">
                <span>Unique products: {new Set(selectedItems.map((item) => {
                    const product = products.find((entry) => entry._id === item.product);
                    return product?.variantFamily ? `family:${product.variantFamily}` : `sku:${item.product}`;
                })).size}</span>
                <span>Line items: {selectedItems.length}</span>
                <span>Packages: {packages}</span>
                <span>Litres: {Number(litres.toFixed(3))} L</span>
                <span>Kilograms: {Number(kilograms.toFixed(3))} kg</span>
                {unknownPacks > 0 && <span>{unknownPacks} packages have an unrecognized pack size and are excluded from weight/volume totals.</span>}
            </div>
            <div className="order-items-summary">
                <strong>Pack-size quantities:</strong>
                {[...packSummary].map(([pack, quantity]) => <span key={pack}>{pack}: {quantity}</span>)}
            </div>
            {showPricing && <div className="order-items-total">Order Total: <strong>{formatOrderAmount(total)}</strong></div>}
        </section>
    );
};

const SalesOrders = () => {
    //     =
    // DATA STATE
    //     =
    const [orders, setOrders] = useState([]);
    const [canApproveOrders, setCanApproveOrders] = useState(false);
    const [approvalActionLoading, setApprovalActionLoading] = useState(false);
    const [dealers, setDealers] = useState([]);
    const [salesExecutives, setSalesExecutives] = useState([]);
    const [products, setProducts] = useState([]);
    const [stores, setStores] = useState([]);
    const [loading, setLoading] = useState(false);
    const [orderFetchWarning, setOrderFetchWarning] = useState("");
    const [importing, setImporting] = useState(false);
    const importInput = useRef(null);
    const [showAllProducts, setShowAllProducts] = useState(false);
    const [showAllRecent, setShowAllRecent] = useState(false);

    //     =
    // FILTER STATE
    //     =
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [orderType, setOrderType] = useState("");
    const [dealer, setDealer] = useState("");
    const [salesExecutive, setSalesExecutive] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    //     
    // CREATE ORDER STATE
    //     
    const [showCreateOrderModal, setShowCreateOrderModal] = useState(false);
    const [creatingOrder, setCreatingOrder] = useState(false);
    const [orderForm, setOrderForm] = useState(EMPTY_ORDER_FORM);
    const [checkingOrderStock, setCheckingOrderStock] = useState(false);
    const itemImportInput = useRef(null);

    //     
    // VIEW ORDER STATE

    // ORDER RETURNS STATE
    const [showReturnsModal, setShowReturnsModal] = useState(false);
    const [orderReturns, setOrderReturns] = useState([]);
    const [returnsLoading, setReturnsLoading] = useState(false);
    const [creatingReturn, setCreatingReturn] = useState(false);

    const [returnForm, setReturnForm] = useState({
        order: "",
        product: "",
        quantity: 1,
        returnReason: "",
        remarks: "",
    });
    //     
    const [viewOrder, setViewOrder] = useState(null);


    // TRACK ORDER STATE
    const [showTrackOrderModal, setShowTrackOrderModal] = useState(false);
    const [selectedTrackOrder, setSelectedTrackOrder] = useState("");

    // CANCELLED ORDERS STATE
    const [showCancelledOrdersModal, setShowCancelledOrdersModal] = useState(false);
    const [cancelledOrderSearch, setCancelledOrderSearch] = useState("");

    // ORDER REPORT STATE
    const [showOrderReportModal, setShowOrderReportModal] = useState(false);
    const [orderReportSearch, setOrderReportSearch] = useState("");

    // EDIT ORDER STATE
    //     
    const [showEditOrderModal, setShowEditOrderModal] = useState(false);
    const [updatingOrder, setUpdatingOrder] = useState(false);
    const [editOrderId, setEditOrderId] = useState(null);
    const [editOrderForm, setEditOrderForm] = useState(EMPTY_ORDER_FORM);

    //     
    // PAGINATION / SELECTION
    //     
    const [currentPage, setCurrentPage] = useState(1);

    //     
    // FETCH ORDERS
    //     
    const fetchOrders = async () => {
        try {
            setLoading(true);
            const token = localStorage.getItem("token");

            const config = { headers: { Authorization: `Bearer ${token}` } };
            const response = await axios.get(`${API_BASE_URL}/api/orders`, config);
            if (!Array.isArray(response.data.orders)) throw new Error("Invalid order response");
            setCanApproveOrders(response.data.canApprove === true);
            let externalOrders = [];
            try {
                const externalResponse = await axios.get(`${API_BASE_URL}/api/orders/external`, config);
                if (!Array.isArray(externalResponse.data.orders)) throw new Error("Invalid external orders response");
                externalOrders = externalResponse.data.orders;
                setOrderFetchWarning("");
            } catch (error) {
                console.error("Fetch dealer and executive orders error:", error);
                setOrderFetchWarning(error.response?.status === 403
                    ? "Only superadmin-created orders are shown; dealer and executive orders require superadmin access."
                    : "Dealer and executive orders could not be loaded. Totals and reports are incomplete.");
            }
            setOrders([
                ...response.data.orders.map((order) => ({ ...order, source: "admin" })),
                ...externalOrders,
            ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
        } catch (error) {
            console.error("Fetch orders error:", error);
            alert(error.response?.data?.message || "Failed to fetch orders");
        } finally {
            setLoading(false);
        }
    };

    // FETCH ORDER RETURNS
    const fetchOrderReturns = async () => {
        try {
            setReturnsLoading(true);

            const token = localStorage.getItem("token");

            const response = await axios.get(
                `${API_BASE_URL}/api/order-returns`,
                {
                    headers: { Authorization: `Bearer ${token}` },
                }
            );

            if (!Array.isArray(response.data.returns)) throw new Error("Invalid returns response");
            setOrderReturns(response.data.returns);
        } catch (error) {
            console.error("Fetch order returns error:", error);
            alert(error.response?.data?.message || "Failed to fetch order returns");
        } finally {
            setReturnsLoading(false);
        }
    };

    // OPEN ORDER RETURNS
    const openReturnsModal = () => {
        setShowReturnsModal(true);
        fetchOrderReturns();
    };

    // OPEN TRACK ORDER
    const openTrackOrderModal = () => {
        setSelectedTrackOrder("");
        setShowTrackOrderModal(true);
    };

    // OPEN CANCELLED ORDERS
    const openCancelledOrdersModal = () => {
        setCancelledOrderSearch("");
        setShowCancelledOrdersModal(true);
    };

    // OPEN ORDER REPORT
    const openOrderReportModal = () => {
        setOrderReportSearch("");
        setShowOrderReportModal(true);
    };


    const downloadOrderReportCSV = (reportOrders = filteredOrderReport) => {
        const headers = [
            "Order Number",
            "Source",
            "Dealer",
            "Order Date",
            "Products",
            "Total Amount",
            "Payment Status",
            "Order Status",
        ];

        const rows = reportOrders.map((order) => [
            order.orderNumber || "N/A",
            order.source || "admin",
            order.dealer?.name || "N/A",
            order.createdAt
                ? new Date(order.createdAt).toLocaleDateString("en-IN")
                : "N/A",
            order.items?.length || 0,
            order.totalAmount ?? order.grandTotal ?? "",
            order.paymentStatus || "N/A",
            order.status || "N/A",
        ]);

        const escapeCSV = (value) => {
            const text = String(value ?? "");
            const safe = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
            return `"${safe.replace(/"/g, '""')}"`;
        };

        const csvContent = [
            headers.map(escapeCSV).join(","),
            ...rows.map((row) => row.map(escapeCSV).join(",")),
        ].join("\n");

        const blob = new Blob(["\uFEFF" + csvContent], {
            type: "text/csv;charset=utf-8;",
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = `Order_Report_${new Date().toISOString().slice(0, 10)}.csv`;

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(url);
    };

    const downloadImportTemplate = () => {
        const header = "orderKey,dealerId,salesExecutiveId,orderType,productId,quantity,unitPrice\n";
        const url = URL.createObjectURL(new Blob([header], { type: "text/csv;charset=utf-8" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = "sales_order_import_template.csv";
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    const downloadImportReferences = () => {
        const rows = [
            ["type", "id", "name"],
            ...dealers.map((item) => ["dealer", item._id, item.name]),
            ...salesExecutives.map((item) => ["salesExecutive", item._id, item.name]),
            ...products.map((item) => ["product", item._id, item.productName || item.name || item.sku]),
        ];
        const content = rows.map((row) => row.map((value) => {
            const text = String(value ?? "");
            return `"${(/^[\s]*[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
        }).join(",")).join("\n");
        const url = URL.createObjectURL(new Blob(["\uFEFF", content], { type: "text/csv;charset=utf-8" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = "sales_order_import_references.csv";
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    const handleImportOrders = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        if (file.size > 1024 * 1024) return alert("Import file must be at most 1 MB");
        setImporting(true);
        try {
            const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
            const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: "", raw: false });
            if (!rows.length) throw new Error("The file contains no order rows");
            if (!window.confirm(`Import ${rows.length} item rows? Rows with the same orderKey form one order.`)) return;
            const token = localStorage.getItem("token");
            const response = await axios.post(`${API_BASE_URL}/api/orders/import`, { rows }, {
                headers: { Authorization: `Bearer ${token}` },
            });
            alert(`${response.data.count} sales orders imported`);
            await fetchOrders();
        } catch (error) {
            console.error("Import sales orders error:", error);
            alert(error.response?.data?.message || error.message || "Failed to import sales orders");
        } finally {
            setImporting(false);
        }
    };


    // FILTER ORDER REPORT
    const filteredOrderReport = orders.filter((order) => {
        const searchValue = orderReportSearch.toLowerCase().trim();

        return (
            !searchValue ||
            order.orderNumber?.toLowerCase().includes(searchValue) ||
            order.dealer?.name?.toLowerCase().includes(searchValue) ||
            order.status?.toLowerCase().includes(searchValue)
        );
    });

    // FILTER CANCELLED ORDERS
    const filteredCancelledOrders = orders.filter((order) => {
        const searchValue = cancelledOrderSearch.toLowerCase().trim();

        return (
            order.status === "Cancelled" &&
            (
                !searchValue ||
                order.orderNumber?.toLowerCase().includes(searchValue) ||
                order.dealer?.name?.toLowerCase().includes(searchValue) ||
                order.dealer?.email?.toLowerCase().includes(searchValue)
            )
        );
    });

    // SELECTED TRACK ORDER
    const trackOrder = orders.find(
        (order) => order._id === selectedTrackOrder
    );

    // HANDLE RETURN FORM CHANGE
    const handleReturnFormChange = (e) => {
        const { name, value } = e.target;

        setReturnForm((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    // SELECTED RETURN ORDER
    const selectedReturnOrder = orders.find(
        (order) => order.source === "admin" && order._id === returnForm.order
    );

    // CREATE ORDER RETURN
    const handleCreateReturn = async (e) => {
        e.preventDefault();

        if (!returnForm.order) return alert("Please select order");
        if (!returnForm.product) return alert("Please select product");
        if (!returnForm.quantity || Number(returnForm.quantity) < 1)
            return alert("Please enter valid quantity");
        if (!returnForm.returnReason.trim())
            return alert("Please enter return reason");

        try {
            setCreatingReturn(true);

            const token = localStorage.getItem("token");

            const payload = {
                order: returnForm.order,
                items: [
                    {
                        product: returnForm.product,
                        quantity: Number(returnForm.quantity),
                    },
                ],
                returnReason: returnForm.returnReason,
                remarks: returnForm.remarks,
            };

            await axios.post(
                `${API_BASE_URL}/api/order-returns`,
                payload,
                {
                    headers: { Authorization: `Bearer ${token}` },
                }
            );

            alert("Order return created successfully");

            setReturnForm({
                order: "",
                product: "",
                quantity: 1,
                returnReason: "",
                remarks: "",
            });

            await fetchOrderReturns();
        } catch (error) {
            console.error("Create order return error:", error);
            alert(error.response?.data?.message || "Failed to create order return");
        } finally {
            setCreatingReturn(false);
        }
    };

    // UPDATE ORDER RETURN STATUS
    const handleUpdateReturnStatus = async (id, field, value) => {
        try {
            const token = localStorage.getItem("token");

            await axios.patch(
                `${API_BASE_URL}/api/order-returns/${id}/status`,
                { [field]: value },
                {
                    headers: { Authorization: `Bearer ${token}` },
                }
            );

            await fetchOrderReturns();
        } catch (error) {
            console.error("Update return status error:", error);
            alert(error.response?.data?.message || "Failed to update return status");
        }
    };
    //     
    // FETCH USERS (Dealers + Sales Executives come from User Management)
    //     
    const fetchUsers = async () => {
        try {
            const token = localStorage.getItem("token");

            const response = await axios.get(`${API_BASE_URL}/api/users`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (!Array.isArray(response.data.users)) throw new Error("Invalid users response");
            const userList = response.data.users;

            const dealerList = userList.filter(
                (user) => String(user.role || "").toLowerCase().trim() === "dealer"
            );

            const salesExecutiveList = userList.filter((user) => {
                const role = String(user.role || "")
                    .toLowerCase()
                    .trim()
                    .replace(/[-_]/g, " ");
                return role === "sales executive";
            });

            setDealers(dealerList);
            setSalesExecutives(salesExecutiveList);
        } catch (error) {
            console.error("Fetch users error:", error);
            if (error.response?.status === 403) {
                try {
                    const token = localStorage.getItem("token");
                    const response = await axios.get(`${API_BASE_URL}/api/orders/options`, { headers: { Authorization: `Bearer ${token}` } });
                    if (!Array.isArray(response.data.users)) throw new Error("Invalid order user options");
                    setDealers(response.data.users.filter((user) => user.role === "DEALER"));
                    setSalesExecutives(response.data.users.filter((user) => user.role === "SALES_EXECUTIVE"));
                    return;
                } catch (optionsError) {
                    console.error("Fetch order user options error:", optionsError);
                    alert(optionsError.response?.data?.message || "Failed to fetch dealers and sales executives");
                    return;
                }
            }
            alert(error.response?.data?.message || "Failed to fetch dealers and sales executives");
        }
    };

    //     
    // FETCH PRODUCTS
    //     
    const fetchProducts = async () => {
        try {
            const token = localStorage.getItem("token");

            const response = await axios.get(`${API_BASE_URL}/api/products`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (!Array.isArray(response.data.products)) throw new Error("Invalid products response");
            setProducts(response.data.products);
        } catch (error) {
            console.error("Fetch products error:", error);
            if (error.response?.status === 403) {
                try {
                    const token = localStorage.getItem("token");
                    const response = await axios.get(`${API_BASE_URL}/api/orders/options`, { headers: { Authorization: `Bearer ${token}` } });
                    if (!Array.isArray(response.data.products)) throw new Error("Invalid order product options");
                    setProducts(response.data.products);
                    return;
                } catch (optionsError) {
                    console.error("Fetch order product options error:", optionsError);
                    alert(optionsError.response?.data?.message || "Failed to fetch products");
                    return;
                }
            }
            alert(error.response?.data?.message || "Failed to fetch products");
        }
    };

    const fetchStores = async () => {
        try {
            const token = localStorage.getItem("token");
            const response = await axios.get(`${API_BASE_URL}/api/stores`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!Array.isArray(response.data.stores)) throw new Error("Invalid stores response");
            setStores(response.data.stores.filter((store) => store.status === "ACTIVE"));
        } catch (error) {
            console.error("Fetch order stores error:", error);
            alert(error.response?.data?.message || "Failed to fetch stores");
        }
    };

    useEffect(() => {
        fetchUsers();
        fetchOrders();
        fetchProducts();
        fetchStores();
    }, []);

    //     
    // ORDER STATS
    //     
    const totalOrders = orders.length;
    const newOrders = orders.filter((order) => order.status === "New").length;
    const submittedOrders = orders.filter((order) => order.status === "Submitted").length;
    const reviewOrders = orders.filter((order) => order.status === "Under Review").length;
    const draftOrders = orders.filter((order) => order.status === "Draft").length;
    const processingOrders = orders.filter((order) => order.status === "Processing").length;
    const approvedOrders = orders.filter((order) => order.status === "Approved").length;
    const dispatchedOrders = orders.filter((order) => order.status === "Dispatched").length;
    const deliveredOrders = orders.filter((order) => order.status === "Delivered").length;
    const cancelledOrders = orders.filter((order) => order.status === "Cancelled").length;

    //     
    // FILTER ORDERS
    //     
    const filteredOrders = orders.filter((order) => {
        const searchValue = search.toLowerCase().trim();

        const matchesSearch =
            !searchValue ||
            order.orderNumber?.toLowerCase().includes(searchValue) ||
            order.dealer?.name?.toLowerCase().includes(searchValue) ||
            order.dealer?.email?.toLowerCase().includes(searchValue) ||
            order.salesExecutive?.name?.toLowerCase().includes(searchValue);

        const matchesStatus = !status || order.status === status;
        const matchesOrderType = !orderType || order.orderType === orderType;
        const matchesDealer = !dealer || order.dealer?._id === dealer;
        const matchesSalesExecutive = !salesExecutive || order.salesExecutive?._id === salesExecutive;

        const orderDate = new Date(order.orderDate);
        const matchesStartDate = !startDate || orderDate >= new Date(`${startDate}T00:00:00`);
        const matchesEndDate = !endDate || orderDate <= new Date(`${endDate}T23:59:59`);

        return (
            matchesSearch &&
            matchesStatus &&
            matchesOrderType &&
            matchesDealer &&
            matchesSalesExecutive &&
            matchesStartDate &&
            matchesEndDate
        );
    });

    //     
    // PAGINATION
    //     
    const totalPages = Math.ceil(filteredOrders.length / ORDERS_PER_PAGE);
    const startIndex = (currentPage - 1) * ORDERS_PER_PAGE;
    const currentOrders = filteredOrders.slice(startIndex, startIndex + ORDERS_PER_PAGE);

    // Reset page whenever a filter changes
    useEffect(() => {
        setCurrentPage(1);
    }, [search, status, orderType, dealer, salesExecutive, startDate, endDate]);

    //     
    // STATUS CLASS
    //     
    const getStatusClass = (orderStatus) => {
        switch (orderStatus) {
            case "Draft":
                return "order-status draft";
            case "Submitted":
                return "order-status submitted";
            case "Under Review":
                return "order-status review";
            case "New":
                return "order-status new";
            case "Processing":
                return "order-status processing";
            case "Approved":
                return "order-status approved";
            case "Dispatched":
                return "order-status dispatched";
            case "Delivered":
                return "order-status delivered";
            case "Cancelled":
                return "order-status cancelled";
            default:
                return "order-status";
        }
    };

    const handleExternalStatus = async (order, nextStatus) => {
        if (nextStatus === order.status) return;
        if (!window.confirm(`Change ${order.orderNumber} status to ${nextStatus}?`)) return;
        try {
            const token = localStorage.getItem("token");
            await axios.patch(
                `${API_BASE_URL}/api/orders/external/${order.source}/${order._id}/status`,
                { status: nextStatus },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            await fetchOrders();
        } catch (error) {
            console.error("Update order status error:", error);
            alert(error.response?.data?.message || "Failed to update order status");
        }
    };

    const handleOrderStatus = async (order, nextStatus) => {
        if (nextStatus === order.status) return;
        if (!window.confirm(`Change ${order.orderNumber} status to ${nextStatus}?`)) return;
        try {
            const token = localStorage.getItem("token");
            await axios.patch(`${API_BASE_URL}/api/orders/${order._id}/status`, { status: nextStatus }, {
                headers: { Authorization: `Bearer ${token}` },
            });
            await fetchOrders();
        } catch (error) {
            console.error("Update order status error:", error);
            alert(error.response?.data?.message || "Failed to update order status");
        }
    };

    const handleApprovalAction = async (order, action) => {
        try {
            setApprovalActionLoading(true);
            const token = localStorage.getItem("token");
            await axios.post(`${API_BASE_URL}/api/orders/${order.source}/${order._id}/${action}`, {}, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setViewOrder(null);
            await fetchOrders();
        } catch (error) {
            console.error("Order approval action error:", error);
            alert(error.response?.data?.message || "Failed to update order approval");
        } finally {
            setApprovalActionLoading(false);
        }
    };

    //     
    // DELETE ORDER
    //     
    const handleDelete = async (id) => {
        const confirmDelete = window.confirm("Are you sure you want to delete this order?");
        if (!confirmDelete) return;

        try {
            const token = localStorage.getItem("token");

            await axios.delete(`${API_BASE_URL}/api/orders/${id}`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            alert("Order deleted successfully");

            fetchOrders();
        } catch (error) {
            console.error("Delete order error:", error);
            alert(error.response?.data?.message || "Failed to delete order");
        }
    };

    //     
    // ORDER FOR HELPERS
    //     
    const handleOrderFormChange = (e) => {
        const { name, value } = e.target;
        setOrderForm((prev) => ({
            ...prev,
            [name]: value,
            ...(name === "orderType" && !["Retail Order", "Shop Order"].includes(value) ? { storeId: "" } : {}),
        }));
    };

    const openCreateOrderModal = () => {
        const nextOrderNumber = `ORD-${String(orders.length + 1).padStart(3, "0")}`;

        setOrderForm({
            ...EMPTY_ORDER_FORM,
            orderNumber: nextOrderNumber,
            orderDate: new Date().toISOString(),
        });

        setShowCreateOrderModal(true);
    };

    const closeCreateOrderModal = () => {
        if (creatingOrder) return;

        setShowCreateOrderModal(false);
        setOrderForm(EMPTY_ORDER_FORM);
    };

    //     
    // CREATE ORDER
    //     
    const handleCreateOrder = async (e) => {
        e.preventDefault();

        if (!orderForm.dealer) return alert("Please select dealer");
        if (!orderForm.salesExecutive) return alert("Please select sales executive");
        if (orderForm.items.some(hasInvalidOrderItem))
            return alert("Please select a product and enter a valid quantity and optional unit price for each item");
        if (["Retail Order", "Shop Order"].includes(orderForm.orderType) && !orderForm.storeId) {
            return alert("Select the store for a retail or shop order");
        }

        try {
            setCreatingOrder(true);
            const token = localStorage.getItem("token");
            const items = getOrderItems(orderForm.items);
            const finalAmount = getOrderTotal(items);
            if (finalAmount !== null && !Number.isFinite(finalAmount)) throw new Error("Order total is invalid");

            const payload = {
                dealer: orderForm.dealer,
                salesExecutive: orderForm.salesExecutive,
                orderType: orderForm.orderType,
                storeId: orderForm.storeId || null,
                items,
                totalAmount: finalAmount,
                status: e.nativeEvent.submitter?.value === "draft" ? "Draft" : orderForm.status,
                paymentStatus: orderForm.paymentStatus,
                quotationTerms: {
                    paymentTerms: orderForm.paymentTerms,
                    deliveryTerms: orderForm.deliveryTerms,
                    validityDays: Number(orderForm.quotationValidityDays || 0),
                    reviewStatus: orderForm.quotationReviewStatus,
                    notes: orderForm.quotationNotes,
                },
            };

            await axios.post(`${API_BASE_URL}/api/orders`, payload, {
                headers: { Authorization: `Bearer ${token}` },
            });

            alert("Order created successfully");
            setShowCreateOrderModal(false);
            setOrderForm(EMPTY_ORDER_FORM);
            await fetchOrders();
        } catch (error) {
            console.error("Create order error:", error);
            alert(error.response?.data?.message || error.message || "Failed to create order");
        } finally {
            setCreatingOrder(false);
        }
    };

    //     
    // VIEW ORDER
    //     
    const openViewOrderModal = (order) => {
        setViewOrder(order);
    };

    const closeViewOrderModal = () => {
        setViewOrder(null);
    };

    const getWhatsAppOrderUrl = (order) => {
        const lines = [
            `Order: ${order.orderNumber || "N/A"}`,
            `Dealer: ${order.dealer?.name || "N/A"}`,
            `Status: ${order.status || "N/A"}`,
            "",
            "Items:",
            ...(order.items || []).map((item, index) =>
                `${index + 1}. ${orderProductLabel(item.product, item.productName)} - ${item.quantity}`
            ),
        ];
        return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
    };

    const printOrder = (order) => {
        const printWindow = window.open("", "_blank");
        if (!printWindow) return alert("Please allow pop-ups to print the order.");
        const doc = printWindow.document;
        doc.title = `Order ${order.orderNumber || ""}`;
        const style = doc.createElement("style");
        style.textContent = "body{font-family:Arial,sans-serif;margin:32px;color:#222}table{border-collapse:collapse;width:100%;margin:20px 0}th,td{border:1px solid #ccc;padding:8px;text-align:left}p{white-space:pre-wrap;overflow-wrap:anywhere}";
        doc.head.appendChild(style);
        const heading = doc.createElement("h1");
        heading.textContent = `Order ${order.orderNumber || ""}`;
        doc.body.appendChild(heading);
        const details = doc.createElement("p");
        details.textContent = `Dealer: ${order.dealer?.name || "N/A"}\nStatus: ${order.status || "N/A"}`;
        doc.body.appendChild(details);
        const table = doc.createElement("table");
        const header = table.insertRow();
        ["Product", "Quantity"].forEach((value) => {
            const cell = doc.createElement("th");
            cell.textContent = value;
            header.appendChild(cell);
        });
        (order.items || []).forEach((item) => {
            const row = table.insertRow();
            row.insertCell().textContent = orderProductLabel(item.product, item.productName);
            row.insertCell().textContent = String(item.quantity ?? "");
        });
        doc.body.appendChild(table);
        [["Payment Terms", order.quotationTerms?.paymentTerms], ["Notes", order.quotationTerms?.notes]].forEach(([label, value]) => {
            if (!value) return;
            const title = doc.createElement("h2");
            title.textContent = label;
            const text = doc.createElement("p");
            text.textContent = value;
            doc.body.append(title, text);
        });
        printWindow.focus();
        printWindow.print();
    };

    const duplicateOrder = (order) => {
        setOrderForm({
            ...EMPTY_ORDER_FORM,
            orderDate: new Date().toISOString(),
            dealer: order.dealer?._id || "",
            salesExecutive: order.salesExecutive?._id || "",
            orderType: order.orderType || "Dealer Order",
            storeId: order.storeId?._id || order.storeId || "",
            items: order.items?.length ? order.items.map((item) => ({
                product: item.product?._id || "",
                quantity: item.quantity,
                price: item.price ?? "",
            })) : [{ product: "", quantity: 1, price: "" }],
            showPricing: order.items?.some((item) => item.price != null) || false,
            status: "Draft",
            paymentTerms: order.quotationTerms?.paymentTerms || "",
            deliveryTerms: order.quotationTerms?.deliveryTerms || "",
            quotationValidityDays: order.quotationTerms?.validityDays || "",
            quotationNotes: order.quotationTerms?.notes || "",
        });
        setViewOrder(null);
        setShowCreateOrderModal(true);
    };

    const checkOrderStock = async () => {
        if (orderForm.items.some((item) => !item.product || !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1)) {
            return alert("Select a product and enter a valid quantity for each item before checking stock.");
        }
        try {
            setCheckingOrderStock(true);
            const token = localStorage.getItem("token");
            const response = await axios.get(`${API_BASE_URL}/api/products`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!Array.isArray(response.data.products)) throw new Error("Invalid products response");
            const quantities = new Map();
            orderForm.items.forEach((item) => quantities.set(item.product, (quantities.get(item.product) || 0) + Number(item.quantity)));
            const results = [...quantities].map(([id, quantity]) => {
                const product = response.data.products.find((entry) => entry._id === id);
                if (!product) return `Product ${id}: unavailable`;
                const stock = Number(product.stockQuantity);
                if (product.stockQuantity == null || product.stockQuantity === "" || !Number.isFinite(stock) || stock < 0) {
                    return `${product.productName}: stock unavailable`;
                }
                return `${product.productName}: requested ${quantity}, available ${stock} (${stock >= quantity ? "Available" : "Insufficient"})`;
            });
            alert(`Stock check (stock is not reserved):\n\n${results.join("\n")}`);
        } catch (error) {
            console.error("Check order stock error:", error);
            alert(error.response?.data?.message || error.message || "Failed to check stock");
        } finally {
            setCheckingOrderStock(false);
        }
    };

    const downloadItemImportTemplate = () => {
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([["sku", "quantity", "unitPrice"]]), "Items");
        XLSX.writeFile(workbook, "order_items_template.xlsx");
    };

    const importOrderItems = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        if (file.size > 1024 * 1024) return alert("Import file must be at most 1 MB");
        try {
            const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
            if (!workbook.SheetNames.length) throw new Error("The file contains no sheets");
            const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: "", raw: false });
            if (!rows.length || rows.length > 1000) throw new Error("Provide between 1 and 1000 item rows");
            const imported = rows.map((row, index) => {
                const sku = String(row.sku || "").trim();
                const product = products.find((entry) => entry.sku?.toLowerCase() === sku.toLowerCase());
                const quantity = Number(row.quantity);
                const price = String(row.unitPrice ?? "").trim();
                if (!product || !Number.isInteger(quantity) || quantity < 1 ||
                    (price !== "" && (!Number.isFinite(Number(price)) || Number(price) < 0))) {
                    throw new Error(`Invalid SKU, quantity or unit price in row ${index + 2}`);
                }
                return { product: product._id, quantity, price };
            });
            setOrderForm((prev) => ({
                ...prev,
                items: [...prev.items.filter((item) => item.product || item.search), ...imported],
            }));
        } catch (error) {
            console.error("Import order items error:", error);
            alert(error.message || "Failed to import order items");
        }
    };

    //     
    // EDIT ORDER
    //     
    const openEditOrderModal = (order) => {
        setEditOrderId(order._id);

        setEditOrderForm({
            orderNumber: order.orderNumber || "",
            orderDate: order.orderDate || "",
            dealer: order.dealer?._id || "",
            salesExecutive: order.salesExecutive?._id || "",
            orderType: order.orderType || "Dealer Order",
            storeId: order.storeId?._id || order.storeId || "",
            items: order.items?.length ? order.items.map((item) => ({
                product: item.product?._id || item.product || "",
                quantity: item.quantity,
                price: item.price ?? "",
            })) : [{ product: "", quantity: 1, price: "" }],
            showPricing: order.items?.some((item) => item.price != null) || false,
            status: order.status || "New",
            paymentStatus: order.paymentStatus || "Pending",
            paymentTerms: order.quotationTerms?.paymentTerms || "",
            deliveryTerms: order.quotationTerms?.deliveryTerms || "",
            quotationValidityDays: order.quotationTerms?.validityDays || "",
            quotationReviewStatus: order.quotationTerms?.reviewStatus || "Draft",
            quotationNotes: order.quotationTerms?.notes || "",
            quotationApprovedBy: order.quotationTerms?.approvedBy || "",
            quotationApprovedAt: order.quotationTerms?.approvedAt || null,
        });

        setShowEditOrderModal(true);
    };

    const closeEditOrderModal = () => {
        if (updatingOrder) return;

        setShowEditOrderModal(false);
        setEditOrderId(null);
        setEditOrderForm(EMPTY_ORDER_FORM);
    };

    const handleEditOrderFormChange = (e) => {
        const { name, value } = e.target;
        setEditOrderForm((prev) => ({
            ...prev,
            [name]: value,
            ...(name === "orderType" && !["Retail Order", "Shop Order"].includes(value) ? { storeId: "" } : {}),
        }));
    };

    const handleUpdateOrder = async (e) => {
        e.preventDefault();

        if (!editOrderForm.dealer) return alert("Please select dealer");
        if (!editOrderForm.salesExecutive) return alert("Please select sales executive");
        if (editOrderForm.items.some(hasInvalidOrderItem))
            return alert("Please select a product and enter a valid quantity and optional unit price for each item");
        if (["Retail Order", "Shop Order"].includes(editOrderForm.orderType) && !editOrderForm.storeId) {
            return alert("Select the store for a retail or shop order");
        }

        try {
            setUpdatingOrder(true);
            const token = localStorage.getItem("token");

            const items = getOrderItems(editOrderForm.items);
            const finalAmount = getOrderTotal(items);
            if (finalAmount !== null && !Number.isFinite(finalAmount)) throw new Error("Order total is invalid");

            const payload = {
                dealer: editOrderForm.dealer,
                salesExecutive: editOrderForm.salesExecutive,
                orderType: editOrderForm.orderType,
                storeId: editOrderForm.storeId || null,
                items,
                totalAmount: finalAmount,
                status: editOrderForm.status,
                paymentStatus: editOrderForm.paymentStatus,
                quotationTerms: {
                    paymentTerms: editOrderForm.paymentTerms,
                    deliveryTerms: editOrderForm.deliveryTerms,
                    validityDays: Number(editOrderForm.quotationValidityDays || 0),
                    reviewStatus: editOrderForm.quotationReviewStatus,
                    notes: editOrderForm.quotationNotes,
                    approvedBy: editOrderForm.quotationApprovedBy,
                    approvedAt: editOrderForm.quotationApprovedAt,
                },
            };

            const response = await axios.put(`${API_BASE_URL}/api/orders/${editOrderId}`, payload, {
                headers: { Authorization: `Bearer ${token}` },
            });

            alert(response.data.message || "Order updated successfully");
            setShowEditOrderModal(false);
            setEditOrderId(null);
            setEditOrderForm(EMPTY_ORDER_FORM);
            await fetchOrders();
        } catch (error) {
            console.error("Update order error:", error);
            alert(error.response?.data?.message || error.message || "Failed to update order");
        } finally {
            setUpdatingOrder(false);
        }
    };

    //     
    // DERIVED LISTS FOR FILTER DROPDOWNS
    //     
    const dealerOptions = [
        ...new Map(
            orders.filter((order) => order.dealer).map((order) => [order.dealer._id, order.dealer])
        ).values(),
    ];

    const salesExecutiveOptions = [
        ...new Map(
            orders
                .filter((order) => order.salesExecutive)
                .map((order) => [order.salesExecutive._id, order.salesExecutive])
        ).values(),
    ];

    //     
    // TOP SELLING PRODUCTS (derived from orders)
    //     
    const topProducts = (() => {
        const productMap = {};

        orders.filter((order) => order.status !== "Cancelled" && order.status !== "Draft").forEach((order) => {
            order.items?.forEach((item) => {
                const productId = item.product?._id || item.product?.sku || "unknown";
                const productName =
                    item.product?.name || item.product?.productName || item.product?.sku || "Product";

                if (!productMap[productId]) {
                    productMap[productId] = { name: productName, quantity: 0 };
                }

                productMap[productId].quantity += Number(item.quantity || 0);
            });
        });

        return Object.values(productMap)
            .sort((a, b) => b.quantity - a.quantity);
    })();

    //     
    // RECENT ORDERS (derived from orders)
    //     
    const recentOrders = [...orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    //     
    // ORDER SUMMARY (this month donut)
    //     
    const statusSummary = {
        Draft: draftOrders,
        Submitted: submittedOrders,
        "Under Review": reviewOrders,
        New: newOrders,
        Processing: processingOrders,
        Approved: approvedOrders,
        Dispatched: dispatchedOrders,
        Delivered: deliveredOrders,
        Cancelled: cancelledOrders,
    };

    const summaryTotal = Object.values(statusSummary).reduce((sum, value) => sum + value, 0);

    const summaryItems = [
        { label: "Draft", value: statusSummary.Draft, className: "draft" },
        { label: "Submitted", value: statusSummary.Submitted, className: "submitted" },
        { label: "Under Review", value: statusSummary["Under Review"], className: "review" },
        { label: "New", value: statusSummary.New, className: "new" },
        { label: "Processing", value: statusSummary.Processing, className: "processing" },
        { label: "Approved", value: statusSummary.Approved, className: "approved" },
        { label: "Dispatched", value: statusSummary.Dispatched, className: "dispatched" },
        { label: "Delivered", value: statusSummary.Delivered, className: "delivered" },
        { label: "Cancelled", value: statusSummary.Cancelled, className: "cancelled" },
    ].map((item) => ({
        ...item,
        percentage: summaryTotal > 0 ? (item.value / summaryTotal) * 100 : 0,
    }));

    const donutColors = {
        draft: "#667085",
        submitted: "#3b82f6",
        review: "#fdb022",
        new: "#1570ef",
        processing: "#f79009",
        approved: "#12b8a6",
        dispatched: "#7f56d9",
        delivered: "#12b76a",
        cancelled: "#f04438",
    };

    let cumulativePercentage = 0;
    const donutStops = summaryItems
        .map((item) => {
            const start = cumulativePercentage;
            const end = cumulativePercentage + item.percentage;
            cumulativePercentage = end;
            return `${donutColors[item.className]} ${start}% ${end}%`;
        })
        .join(", ");

    const donutStyle = { background: `conic-gradient(${donutStops})` };

    return (
        <div className="order-management-page">
            {/*                HEADER            */}
            <div className="order-management-header">
                <div>
                    <h1>Order Management</h1>
                    <p>Manage and track sales orders</p>
                </div>

                <div className="order-management-actions">
                    <input ref={importInput} type="file" accept=".csv" hidden onChange={handleImportOrders} />
                    <button type="button" className="order-header-btn" disabled={importing} onClick={() => importInput.current?.click()}>
                        <Upload size={15} />
                        <span>{importing ? "Importing..." : "Import CSV"}</span>
                    </button>
                    <button type="button" className="order-header-btn" onClick={downloadImportTemplate}>
                        CSV Template
                    </button>
                    <button type="button" className="order-header-btn" onClick={downloadImportReferences}>
                        Import IDs
                    </button>

                    <button type="button" className="order-header-btn" onClick={() => downloadOrderReportCSV(filteredOrders)} disabled={filteredOrders.length === 0}>
                        <Download size={15} />
                        <span>Export</span>
                    </button>

                    <button
                        type="button"
                        className="order-header-btn create-order-btn"
                        onClick={openCreateOrderModal}
                    >
                        + Create Order
                    </button>
                </div>
            </div>
            {orderFetchWarning && <div role="alert" className="purchase-error">{orderFetchWarning}</div>}
            <p className="sales-import-help">CSV import: download the template and IDs, then use one row per item. Rows with the same orderKey form one order; unitPrice is optional.</p>

            {/*               ORDER SUMMARY CARDS                */}
            <section className="order-stats-grid">
                <div className="order-stat-card">
                    <div className="order-stat-icon total">
                        <ShoppingCart size={20} />
                    </div>
                    <div className="order-stat-content">
                        <span>Total Orders</span>
                        <strong>{totalOrders}</strong>
                        <small className="stat-neutral">Current orders</small>
                    </div>
                </div>

                <div className="order-stat-card">
                    <div className="order-stat-icon new">
                        <PackageCheck size={20} />
                    </div>
                    <div className="order-stat-content">
                        <span>New Orders</span>
                        <strong>{newOrders}</strong>
                        <small className="stat-positive">Current status</small>
                    </div>
                </div>

                <div className="order-stat-card">
                    <div className="order-stat-icon processing">
                        <UserRound size={20} />
                    </div>
                    <div className="order-stat-content">
                        <span>Processing</span>
                        <strong>{processingOrders}</strong>
                        <small className="stat-neutral">Current status</small>
                    </div>
                </div>

                <div className="order-stat-card">
                    <div className="order-stat-icon dispatched">
                        <Truck size={20} />
                    </div>
                    <div className="order-stat-content">
                        <span>Dispatched</span>
                        <strong>{dispatchedOrders}</strong>
                        <small className="stat-neutral">Current status</small>
                    </div>
                </div>

                <div className="order-stat-card">
                    <div className="order-stat-icon delivered">
                        <CheckCircle size={20} />
                    </div>
                    <div className="order-stat-content">
                        <span>Delivered</span>
                        <strong>{deliveredOrders}</strong>
                        <small className="stat-positive">Current status</small>
                    </div>
                </div>

                <div className="order-stat-card">
                    <div className="order-stat-icon cancelled">
                        <XCircle size={20} />
                    </div>
                    <div className="order-stat-content">
                        <span>Cancelled</span>
                        <strong>{cancelledOrders}</strong>
                        <small className="stat-negative">Current status</small>
                    </div>
                </div>
            </section>

            {/*                     SEARCH & FILTERS                */}
            <section className="order-filter-card">
                <div className="order-search-box">
                    <Search size={17} />
                    <input
                        type="text"
                        placeholder="Search by order no., dealer or executive..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>

                <div className="order-filter-field">
                    <label>Order Status</label>
                    <select value={status} onChange={(e) => setStatus(e.target.value)}>
                        <option value="">All Status</option>
                        <option value="Draft">Draft</option>
                        <option value="Submitted">Submitted</option>
                        <option value="Under Review">Under Review</option>
                        <option value="New">New</option>
                        <option value="Processing">Processing</option>
                        <option value="Approved">Approved</option>
                        <option value="Dispatched">Dispatched</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Cancelled">Cancelled</option>
                    </select>
                </div>

                <div className="order-filter-field">
                    <label>Order Type</label>
                    <select value={orderType} onChange={(e) => setOrderType(e.target.value)}>
                        <option value="">All Types</option>
                        <option value="Dealer Order">Dealer Order</option>
                        <option value="Project Order">Project Order</option>
                        <option value="Retail Order">Retail Order</option>
                        <option value="Shop Order">Shop Order</option>
                        <option value="Shop Order">Shop Order</option>
                    </select>
                </div>

                <div className="order-filter-field">
                    <label>Dealer / Shop</label>
                    <select value={dealer} onChange={(e) => setDealer(e.target.value)}>
                        <option value="">All Dealers</option>
                        {dealerOptions.map((item) => (
                            <option key={item._id} value={item._id}>
                                {item.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="order-filter-field">
                    <label>Sales Executive</label>
                    <select value={salesExecutive} onChange={(e) => setSalesExecutive(e.target.value)}>
                        <option value="">All Executives</option>
                        {salesExecutiveOptions.map((item) => (
                            <option key={item._id} value={item._id}>
                                {item.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="order-date-filter">
                    <label>Date Range</label>
                    <div className="order-date-inputs">
                        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                        <span>-</span>
                        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                    </div>
                </div>

                <button
                    type="button"
                    className="order-reset-button"
                    onClick={() => {
                        setSearch("");
                        setStatus("");
                        setOrderType("");
                        setDealer("");
                        setSalesExecutive("");
                        setStartDate("");
                        setEndDate("");
                    }}
                >
                    Reset
                </button>
            </section>

            {/*                 ORDER LIST             */}
            <section className="order-list-card">
                <div className="order-list-header">
                    <h3>Order Status Overview</h3>

                    <div className="order-status-overview">
                        <div className="status-overview-card">
                            <div className="status-overview-icon new"><FileText size={20} /></div>
                            <div className="status-overview-content"><strong>{draftOrders}</strong><span>Draft</span></div>
                        </div>
                        <div className="status-overview-card">
                            <div className="status-overview-icon new"><ShoppingCart size={20} /></div>
                            <div className="status-overview-content"><strong>{submittedOrders}</strong><span>Submitted</span></div>
                        </div>
                        <div className="status-overview-card">
                            <div className="status-overview-icon processing"><FileText size={20} /></div>
                            <div className="status-overview-content"><strong>{reviewOrders}</strong><span>Under Review</span></div>
                        </div>
                        <div className="status-overview-card">
                            <div className="status-overview-icon new">
                                <ShoppingCart size={20} />
                            </div>
                            <div className="status-overview-content">
                                <strong>{newOrders}</strong>
                                <span>New</span>
                            </div>
                        </div>

                        <ChevronRight className="status-overview-arrow" size={22} />

                        <div className="status-overview-card">
                            <div className="status-overview-icon processing">
                                <PackageCheck size={20} />
                            </div>
                            <div className="status-overview-content">
                                <strong>{processingOrders}</strong>
                                <span>Processing</span>
                            </div>
                        </div>

                        <ChevronRight className="status-overview-arrow" size={22} />

                        <div className="status-overview-card">
                            <div className="status-overview-icon approved">
                                <CheckCircle size={20} />
                            </div>
                            <div className="status-overview-content">
                                <strong>{approvedOrders}</strong>
                                <span>Approved</span>
                            </div>
                        </div>

                        <ChevronRight className="status-overview-arrow" size={22} />

                        <div className="status-overview-card">
                            <div className="status-overview-icon dispatched">
                                <Truck size={20} />
                            </div>
                            <div className="status-overview-content">
                                <strong>{dispatchedOrders}</strong>
                                <span>Dispatched</span>
                            </div>
                        </div>

                        <ChevronRight className="status-overview-arrow" size={22} />

                        <div className="status-overview-card">
                            <div className="status-overview-icon delivered">
                                <CheckCircle size={20} />
                            </div>
                            <div className="status-overview-content">
                                <strong>{deliveredOrders}</strong>
                                <span>Delivered</span>
                            </div>
                        </div>

                        <ChevronRight className="status-overview-arrow" size={22} />

                        <div className="status-overview-card">
                            <div className="status-overview-icon cancelled">
                                <XCircle size={20} />
                            </div>
                            <div className="status-overview-content">
                                <strong>{cancelledOrders}</strong>
                                <span>Cancelled</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="order-table-wrapper">
                    <table className="order-table">
                        <thead>
                            <tr>
                                <th>Order No.</th>
                                <th>Date & Time</th>
                                <th>Dealer</th>
                                <th>Sales Executive</th>
                                <th>Order Type</th>
                                <th>Source</th>
                                <th>Items</th>
                                <th>Amount</th>
                                <th>Status</th>
                                <th>Payment</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="11" className="order-empty">
                                        Loading orders...
                                    </td>
                                </tr>
                            ) : currentOrders.length === 0 ? (
                                <tr>
                                    <td colSpan="11" className="order-empty">
                                        No orders found
                                    </td>
                                </tr>
                            ) : (
                                currentOrders.map((order) => (
                                    <tr key={order._id}>
                                        <td>
                                            <div className="order-details">
                                                <strong>{order.orderNumber}</strong>
                                                <span>{new Date(order.orderDate).toLocaleDateString()}</span>
                                            </div>
                                        </td>

                                        <td>
                                            <div className="order-date-time">
                                                <strong>
                                                    {new Date(order.createdAt).toLocaleDateString("en-IN")}
                                                </strong>
                                                <span>
                                                    {new Date(order.createdAt).toLocaleTimeString("en-IN", {
                                                        hour: "2-digit",
                                                        minute: "2-digit",
                                                    })}
                                                </span>
                                            </div>
                                        </td>

                                        <td>
                                            <div className="order-person">
                                                <strong>{order.dealer?.name || "N/A"}</strong>
                                                <span>{order.dealer?.email || ""}</span>
                                            </div>
                                        </td>

                                        <td>
                                            <div className="order-person">
                                                <strong>{order.salesExecutive?.name || "N/A"}</strong>
                                            </div>
                                        </td>

                                        <td>{order.orderType}</td>
                                        <td>{order.source === "admin" ? "Superadmin" : order.source === "dealer" ? "Dealer" : "Sales Executive"}</td>

                                        <td>
                                            <span className="order-items-count">{order.items?.length || 0}</span>
                                        </td>

                                        <td>
                                            <strong className="order-amount">
                                                {formatOrderAmount(order.totalAmount ?? order.grandTotal)}
                                            </strong>
                                        </td>

                                        <td>
                                            <select className={`${getStatusClass(order.status)} order-status-select`} aria-label={`Status for ${order.orderNumber}`} value={order.status}
                                                onChange={(e) => order.source === "admin" ? handleOrderStatus(order, e.target.value) : handleExternalStatus(order, e.target.value)}>
                                                {[order.status, ...((order.source === "admin" ? ADMIN_TRANSITIONS : EXTERNAL_TRANSITIONS)[order.status] || []).filter((value) => order.source === "dealer" || value !== "Under Review")].map((value) => <option key={value} value={value}>{value}</option>)}
                                            </select>
                                            <small className="order-approval-status">Approval: {approvalLabel(order)}</small>
                                        </td>

                                        <td>
                                            <span className="payment-status">{order.paymentStatus || "Not recorded"}</span>
                                        </td>

                                        <td>
                                            <div className="order-actions">
                                                <button
                                                    type="button"
                                                    title="View Order"
                                                    aria-label={`View order ${order.orderNumber}`}
                                                    className="order-action"
                                                    onClick={() => openViewOrderModal(order)}
                                                >
                                                    <Eye size={17} />
                                                </button>

                                                {order.source === "admin" && <button
                                                    type="button"
                                                    title="Edit Order"
                                                    aria-label={`Edit order ${order.orderNumber}`}
                                                    className="order-action"
                                                    onClick={() => openEditOrderModal(order)}
                                                >
                                                    <Pencil size={17} />
                                                </button>}

                                                {order.source === "admin" && <button
                                                    type="button"
                                                    title="Delete Order"
                                                    aria-label={`Delete order ${order.orderNumber}`}
                                                    className="order-action delete"
                                                    onClick={() => handleDelete(order._id)}
                                                >
                                                    <Trash2 size={17} />
                                                </button>}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/*                    PAGINATION           */}
                {filteredOrders.length > 0 && (
                    <div className="order-pagination">
                        <span>
                            Showing {startIndex + 1}–{Math.min(startIndex + ORDERS_PER_PAGE, filteredOrders.length)}{" "}
                            of {filteredOrders.length}
                        </span>

                        <div className="pagination-buttonss">
                            <button
                                type="button"
                                disabled={currentPage === 1}
                                onClick={() => setCurrentPage((prev) => prev - 1)}
                            >
                                <ChevronLeft size={16} />
                            </button>

                            {Array.from(
                                { length: totalPages },
                                (_, index) => index + 1
                            ).map((page) => (
                                <button
                                    key={page}
                                    type="button"
                                    className={currentPage === page ? "active" : ""}
                                    onClick={() => setCurrentPage(page)}
                                >
                                    {page}
                                </button>
                            ))}

                            <button
                                type="button"
                                disabled={currentPage === totalPages || totalPages === 0}
                                onClick={() => setCurrentPage((prev) => prev + 1)}
                            >
                                <ChevronRight size={16} />
                            </button>
                        </div>
                    </div>
                )}
            </section>

            {/*                      BOTTOM ORDER DASHBOARD                 */}
            <div className="order-bottom-dashboard">
                {/* TOP SELLING PRODUCTS */}
                <div className="order-bottom-card">
                    <div className="order-bottom-card-header">
                        <h3>Top Selling Products</h3>
                        <button type="button" className="view-all-btn" onClick={() => setShowAllProducts((value) => !value)}>
                            {showAllProducts ? "Show Less" : "View All"}
                        </button>
                    </div>

                    <div className="top-products-list">
                        {topProducts.length === 0 ? (
                            <div className="bottom-empty">No product data available</div>
                        ) : (
                            (showAllProducts ? topProducts : topProducts.slice(0, 5)).map((product, index) => (
                                <div className="top-product-row" key={`${product.name}-${index}`}>
                                    <span className="product-rank">{index + 1}</span>
                                    <div className="product-small-icon">
                                        <Package size={15} />
                                    </div>
                                    <span className="product-name">{product.name}</span>
                                    <strong className="product-qty">{product.quantity} Qty</strong>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* RECENT ORDERS */}
                <div className="order-bottom-card">
                    <div className="order-bottom-card-header">
                        <h3>Recent Orders</h3>
                        <button type="button" className="view-all-btn" onClick={() => setShowAllRecent((value) => !value)}>
                            {showAllRecent ? "Show Less" : "View All"}
                        </button>
                    </div>

                    <div className="recent-orders-list">
                        {recentOrders.length === 0 ? (
                            <div className="bottom-empty">No recent orders</div>
                        ) : (
                            (showAllRecent ? recentOrders : recentOrders.slice(0, 5)).map((order) => (
                                <div className="recent-order-row" key={order._id}>
                                    <div className="recent-order-icon">
                                        <ShoppingCart size={14} />
                                    </div>

                                    <div className="recent-order-info">
                                        <strong>{order.orderNumber}</strong>
                                        <span>{order.dealer?.name || "N/A"}</span>
                                    </div>

                                    <span className={getStatusClass(order.status)}>{order.status}</span>

                                    <span className="recent-order-time">
                                        {order.orderDate
                                            ? new Date(order.orderDate).toLocaleTimeString("en-IN", {
                                                hour: "2-digit",
                                                minute: "2-digit",
                                            })
                                            : "--"}
                                    </span>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* ORDER SUMMARY */}
                <div className="order-bottom-card">
                    <div className="order-bottom-card-header">
                        <h3>Order Summary (All Time)</h3>
                    </div>

                    <div className="order-summary-content">
                        <div className="order-donut-wrapper">
                            <div className="order-donut" style={donutStyle}>
                                <div className="order-donut-center">
                                    <strong>{summaryTotal.toLocaleString("en-IN")}</strong>
                                    <span>Total Orders</span>
                                </div>
                            </div>
                        </div>

                        <div className="order-summary-legend">
                            {summaryItems.map((item) => (
                                <div className="summary-legend-item" key={item.label}>
                                    <div className="legend-name">
                                        <span className={`legend-dot ${item.className}`} />
                                        <span>{item.label}</span>
                                    </div>

                                    <span className="legend-value">
                                        {item.value.toLocaleString("en-IN")} ({item.percentage.toFixed(1)}%)
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* QUICK ACTIONS */}
                <div className="order-bottom-card">
                    <div className="order-bottom-card-header">
                        <h3>Quick Actions</h3>
                    </div>

                    <div className="quick-actions-grid">
                        <button type="button" className="quick-action-btn" onClick={openCreateOrderModal}>
                            <ShoppingCart size={18} />
                            <span>Create Order</span>
                        </button>

                        <button
                            type="button"
                            className="quick-action-btn"
                            onClick={openReturnsModal}
                        >
                            <Undo2 size={18} />
                            <span>Order Returns</span>
                        </button>

                        <button
                            type="button"
                            className="quick-action-btn"
                            onClick={openTrackOrderModal}
                        >
                            <Navigation size={18} />
                            <span>Track Order</span>
                        </button>
                        <button
                            type="button"
                            className="quick-action-btn"
                            onClick={openCancelledOrdersModal}
                        >
                            <XCircle size={18} />
                            <span>Cancelled Orders</span>
                        </button>

                        <button type="button" className="quick-action-btn" disabled={importing} onClick={() => importInput.current?.click()}>
                            <Upload size={18} />
                            <span>Bulk Upload</span>
                        </button>

                        <button
                            type="button"
                            className="quick-action-btn"
                            onClick={openOrderReportModal}
                        >
                            <FileText size={18} />
                            <span>Order Report</span>
                        </button>
                    </div>
                </div>
            </div>


            {/* ORDER RETURNS MODAL */}
            {showReturnsModal && (
                <div className="order-return-overlay">
                    <div className="order-return-modal">

                        {/* HEADER */}
                        <div className="order-return-header">
                            <div>
                                <h2>Order Returns</h2>
                                <p>Manage and create order returns.</p>
                            </div>

                            <button
                                type="button"
                                className="order-return-close"
                                onClick={() => setShowReturnsModal(false)}
                            >
                                <XCircle size={20} />
                            </button>
                        </div>

                        {/* CONTENT */}
                        <div className="order-return-content">

                            {/* CREATE RETURN FORM */}
                            <form
                                className="order-return-form"
                                onSubmit={handleCreateReturn}
                            >
                                <h3>Create Order Return</h3>
                                <p>Returns are available for superadmin-created orders only.</p>

                                <div className="order-return-form-grid">

                                    <div className="order-return-field">
                                        <label>Select Order</label>

                                        <select
                                            name="order"
                                            value={returnForm.order}
                                            onChange={(e) => {
                                                handleReturnFormChange(e);
                                                setReturnForm((prev) => ({
                                                    ...prev,
                                                    order: e.target.value,
                                                    product: "",
                                                    quantity: 1,
                                                }));
                                            }}
                                        >
                                            <option value="">Select Order</option>

                                            {orders
                                                .filter((order) => order.source === "admin" && order.status !== "Cancelled")
                                                .map((order) => (
                                                    <option key={order._id} value={order._id}>
                                                        {order.orderNumber} - {order.dealer?.name || "N/A"}
                                                    </option>
                                                ))}
                                        </select>
                                    </div>

                                    <div className="order-return-field">
                                        <label>Select Product</label>

                                        <select
                                            name="product"
                                            value={returnForm.product}
                                            onChange={handleReturnFormChange}
                                            disabled={!selectedReturnOrder}
                                        >
                                            <option value="">Select Product</option>

                                            {selectedReturnOrder?.items?.map((item, index) => (
                                                <option
                                                    key={item._id || index}
                                                    value={item.product?._id || item.product}
                                                >
                                                    {item.product?.productName ||
                                                        item.product?.name ||
                                                        item.product?.sku ||
                                                        "Product"}
                                                    {" - Qty: "}{item.quantity}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="order-return-field">
                                        <label>Return Quantity</label>

                                        <input
                                            type="number"
                                            name="quantity"
                                            min="1"
                                            max={
                                                selectedReturnOrder?.items?.find(
                                                    (item) =>
                                                        String(item.product?._id || item.product) ===
                                                        returnForm.product
                                                )?.quantity || 1
                                            }
                                            value={returnForm.quantity}
                                            onChange={handleReturnFormChange}
                                        />
                                    </div>

                                    <div className="order-return-field">
                                        <label>Return Reason</label>

                                        <select
                                            name="returnReason"
                                            value={returnForm.returnReason}
                                            onChange={handleReturnFormChange}
                                        >
                                            <option value="">Select Reason</option>
                                            <option value="Damaged product">Damaged Product</option>
                                            <option value="Wrong product">Wrong Product</option>
                                            <option value="Quality issue">Quality Issue</option>
                                            <option value="Other">Other</option>
                                        </select>
                                    </div>

                                    <div className="order-return-field order-return-full-width">
                                        <label>Remarks</label>

                                        <textarea
                                            name="remarks"
                                            rows="3"
                                            placeholder="Enter remarks..."
                                            value={returnForm.remarks}
                                            onChange={handleReturnFormChange}
                                        />
                                    </div>

                                </div>

                                <div className="order-return-form-footer">
                                    <button
                                        type="submit"
                                        className="order-return-submit"
                                        disabled={creatingReturn}
                                    >
                                        {creatingReturn ? "Submitting..." : "Create Return"}
                                    </button>
                                </div>
                            </form>

                            {/* RETURN HISTORY */}
                            <div className="order-return-history">

                                <div className="order-return-history-header">
                                    <div>
                                        <h3>Return History</h3>
                                        <p>View and manage all order returns.</p>
                                    </div>

                                    <span className="order-return-count">
                                        {orderReturns.length} Returns
                                    </span>
                                </div>

                                {returnsLoading ? (
                                    <div className="order-return-empty">
                                        Loading returns...
                                    </div>
                                ) : orderReturns.length === 0 ? (
                                    <div className="order-return-empty">
                                        No order returns found.
                                    </div>
                                ) : (
                                    <div className="order-return-table-wrapper">
                                        <table className="order-return-table">
                                            <thead>
                                                <tr>
                                                    <th>Order No.</th>
                                                    <th>Dealer</th>
                                                    <th>Product</th>
                                                    <th>Quantity</th>
                                                    <th>Return Amount</th>
                                                    <th>Reason</th>
                                                    <th>Return Status</th>
                                                    <th>Refund Status</th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {orderReturns.map((item) => (
                                                    <tr key={item._id}>
                                                        <td>
                                                            <strong className="order-return-number">
                                                                {item.order?.orderNumber || "N/A"}
                                                            </strong>
                                                        </td>

                                                        <td>
                                                            {item.dealer?.name || "N/A"}
                                                        </td>

                                                        <td>
                                                            {item.items?.map((product) => (
                                                                <div key={product._id}>
                                                                    {product.product?.name ||
                                                                        product.product?.productName ||
                                                                        product.product?.sku ||
                                                                        "Product"}
                                                                </div>
                                                            ))}
                                                        </td>

                                                        <td>
                                                            {item.items?.reduce(
                                                                (total, product) =>
                                                                    total + Number(product.quantity || 0),
                                                                0
                                                            )}
                                                        </td>

                                                        <td>
                                                            <strong className="order-return-amount">
                                                                ₹{Number(item.returnAmount || 0).toLocaleString("en-IN")}
                                                            </strong>
                                                        </td>

                                                        <td>{item.returnReason}</td>

                                                        <td>
                                                            <select
                                                                className="order-return-status-select"
                                                                value={item.returnStatus}
                                                                onChange={(e) =>
                                                                    handleUpdateReturnStatus(
                                                                        item._id,
                                                                        "returnStatus",
                                                                        e.target.value
                                                                    )
                                                                }
                                                            >
                                                                <option value="Pending">Pending</option>
                                                                <option value="Approved">Approved</option>
                                                                <option value="Rejected">Rejected</option>
                                                                <option value="Completed">Completed</option>
                                                            </select>
                                                        </td>

                                                        <td>
                                                            <select
                                                                className="order-return-status-select"
                                                                value={item.refundStatus}
                                                                onChange={(e) =>
                                                                    handleUpdateReturnStatus(
                                                                        item._id,
                                                                        "refundStatus",
                                                                        e.target.value
                                                                    )
                                                                }
                                                            >
                                                                <option value="Pending">Pending</option>
                                                                <option value="Refunded">Refunded</option>
                                                                <option value="Not Applicable">Not Applicable</option>
                                                            </select>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}

                            </div>
                        </div>
                    </div>
                </div>
            )}


            {/* ORDER REPORT MODAL */}
            {showOrderReportModal && (
                <div className="order-report-overlay">
                    <div className="order-report-modal">

                        {/* HEADER */}
                        <div className="order-report-header">
                            <div>
                                <h2>Order Report</h2>
                                <p>View overall order performance and details.</p>
                            </div>

                            <button
                                type="button"
                                className="order-report-close"
                                onClick={() => setShowOrderReportModal(false)}
                            >
                                <XCircle size={20} />
                            </button>
                        </div>

                        {/* CONTENT */}
                        <div className="order-report-content">

                            {/* SUMMARY CARDS */}
                            <div className="order-report-summary">

                                <div className="order-report-card">
                                    <span>Total Orders</span>
                                    <h3>{orders.length}</h3>
                                </div>

                                <div className="order-report-card">
                                    <span>Delivered Orders</span>
                                    <h3>
                                        {orders.filter((o) => o.status === "Delivered").length}
                                    </h3>
                                </div>

                                <div className="order-report-card">
                                    <span>Pending Orders</span>
                                    <h3>
                                        {orders.filter((o) =>
                                            ["Draft", "Submitted", "Under Review", "New", "Processing", "Approved"].includes(o.status)
                                        ).length}
                                    </h3>
                                </div>

                                <div className="order-report-card">
                                    <span>Cancelled Orders</span>
                                    <h3>
                                        {orders.filter((o) => o.status === "Cancelled").length}
                                    </h3>
                                </div>

                                <div className="order-report-card">
                                    <span>Priced Order Amount</span>
                                    <h3>
                                        ₹{orders.reduce(
                                            (total, order) =>
                                                total + Number(
                                                    order.totalAmount ?? order.grandTotal ?? 0
                                                ),
                                            0
                                        ).toLocaleString("en-IN")}
                                    </h3>
                                    {orders.some((order) => order.totalAmount == null && order.grandTotal == null) && (
                                        <small>Excludes orders that are not fully priced</small>
                                    )}
                                </div>

                            </div>

                            {/* SEARCH */}

                            <div className="order-report-toolbar">
                                <input
                                    type="text"
                                    placeholder="Search order number, dealer or status..."
                                    value={orderReportSearch}
                                    onChange={(e) => setOrderReportSearch(e.target.value)}
                                />

                                <div className="order-report-toolbar-actions">
                                    <span className="order-report-count">
                                        {filteredOrderReport.length} Orders
                                    </span>

                                    <button
                                        type="button"
                                        className="order-report-download"
                                        onClick={() => downloadOrderReportCSV()}
                                        disabled={filteredOrderReport.length === 0}
                                    >
                                        <Download size={16} />
                                        Download CSV
                                    </button>
                                </div>
                            </div>

                            {/* REPORT TABLE */}
                            {filteredOrderReport.length === 0 ? (
                                <div className="order-report-empty">
                                    No orders found.
                                </div>
                            ) : (
                                <div className="order-report-table-wrapper">
                                    <table className="order-report-table">
                                        <thead>
                                            <tr>
                                                <th>Order No.</th>
                                                <th>Dealer</th>
                                                <th>Order Date</th>
                                                <th>Products</th>
                                                <th>Total Amount</th>
                                                <th>Payment Status</th>
                                                <th>Order Status</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {filteredOrderReport.map((order) => (
                                                <tr key={order._id}>
                                                    <td>
                                                        <strong>
                                                            {order.orderNumber || "N/A"}
                                                        </strong>
                                                    </td>

                                                    <td>{order.dealer?.name || "N/A"}</td>

                                                    <td>
                                                        {order.createdAt
                                                            ? new Date(order.createdAt).toLocaleDateString("en-IN")
                                                            : "N/A"}
                                                    </td>

                                                    <td>{order.items?.length || 0} Items</td>

                                                    <td>
                                                        {formatOrderAmount(order.totalAmount ?? order.grandTotal)}
                                                    </td>

                                                    <td>{order.paymentStatus || "N/A"}</td>

                                                    <td>
                                                        <span className="order-report-status">
                                                            {order.status || "N/A"}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                        </div>

                        {/* FOOTER */}
                        <div className="order-report-footer">
                            <button
                                type="button"
                                onClick={() => setShowOrderReportModal(false)}
                            >
                                Close
                            </button>
                        </div>

                    </div>
                </div>
            )}


            {/* CANCELLED ORDERS MODAL */}
            {showCancelledOrdersModal && (
                <div className="cancelled-orders-overlay">
                    <div className="cancelled-orders-modal">

                        {/* HEADER */}
                        <div className="cancelled-orders-header">
                            <div>
                                <h2>Cancelled Orders</h2>
                                <p>View all cancelled orders.</p>
                            </div>

                            <button
                                type="button"
                                className="cancelled-orders-close"
                                onClick={() => setShowCancelledOrdersModal(false)}
                            >
                                <XCircle size={20} />
                            </button>
                        </div>

                        {/* CONTENT */}
                        <div className="cancelled-orders-content">

                            {/* SEARCH AND COUNT */}
                            <div className="cancelled-orders-toolbar">
                                <input
                                    type="text"
                                    placeholder="Search by order number or dealer..."
                                    value={cancelledOrderSearch}
                                    onChange={(e) => setCancelledOrderSearch(e.target.value)}
                                />

                                <span className="cancelled-orders-count">
                                    {filteredCancelledOrders.length} Cancelled Orders
                                </span>
                            </div>

                            {/* TABLE */}
                            {filteredCancelledOrders.length === 0 ? (
                                <div className="cancelled-orders-empty">
                                    No cancelled orders found.
                                </div>
                            ) : (
                                <div className="cancelled-orders-table-wrapper">
                                    <table className="cancelled-orders-table">
                                        <thead>
                                            <tr>
                                                <th>Order No.</th>
                                                <th>Dealer</th>
                                                <th>Order Date</th>
                                                <th>Products</th>
                                                <th>Total Amount</th>
                                                <th>Payment Status</th>
                                                <th>Status</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {filteredCancelledOrders.map((order) => (
                                                <tr key={order._id}>
                                                    <td>
                                                        <strong>
                                                            {order.orderNumber || "N/A"}
                                                        </strong>
                                                    </td>

                                                    <td>
                                                        {order.dealer?.name || "N/A"}
                                                    </td>

                                                    <td>
                                                        {order.createdAt
                                                            ? new Date(order.createdAt).toLocaleDateString("en-IN")
                                                            : "N/A"}
                                                    </td>

                                                    <td>
                                                        {order.items?.length || 0} Items
                                                    </td>

                                                    <td>
                                                        {formatOrderAmount(order.totalAmount ?? order.grandTotal)}
                                                    </td>

                                                    <td>
                                                        {order.paymentStatus || "N/A"}
                                                    </td>

                                                    <td>
                                                        <span className="cancelled-orders-status">
                                                            Cancelled
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        {/* FOOTER */}
                        <div className="cancelled-orders-footer">
                            <button
                                type="button"
                                onClick={() => setShowCancelledOrdersModal(false)}
                            >
                                Close
                            </button>
                        </div>

                    </div>
                </div>
            )}

            {/* TRACK ORDER MODAL */}
            {showTrackOrderModal && (
                <div className="track-order-overlay">
                    <div className="track-order-modal">

                        {/* HEADER */}
                        <div className="track-order-header">
                            <div>
                                <h2>Track Order</h2>
                                <p>Track order status and delivery progress.</p>
                            </div>

                            <button
                                type="button"
                                className="track-order-close"
                                onClick={() => setShowTrackOrderModal(false)}
                            >
                                <XCircle size={20} />
                            </button>
                        </div>

                        {/* BODY */}
                        <div className="track-order-content">

                            <div className="track-order-select-group">
                                <label>Select Order</label>

                                <select
                                    value={selectedTrackOrder}
                                    onChange={(e) =>
                                        setSelectedTrackOrder(e.target.value)
                                    }
                                >
                                    <option value="">Select Order</option>

                                    {orders.map((order) => (
                                        <option key={order._id} value={order._id}>
                                            {order.orderNumber} - {order.dealer?.name || "N/A"}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {trackOrder ? (
                                <>
                                    {/* ORDER INFORMATION */}
                                    <div className="track-order-info">
                                        <div className="track-order-info-item">
                                            <span>Order Number</span>
                                            <strong>{trackOrder.orderNumber}</strong>
                                        </div>

                                        <div className="track-order-info-item">
                                            <span>Dealer Name</span>
                                            <strong>{trackOrder.dealer?.name || "N/A"}</strong>
                                        </div>

                                        <div className="track-order-info-item">
                                            <span>Order Date</span>
                                            <strong>
                                                {trackOrder.orderDate
                                                    ? new Date(trackOrder.orderDate).toLocaleDateString("en-IN")
                                                    : "N/A"}
                                            </strong>
                                        </div>

                                        <div className="track-order-info-item">
                                            <span>Order Amount</span>
                                            <strong>
                                                {formatOrderAmount(trackOrder.totalAmount ?? trackOrder.grandTotal)}
                                            </strong>
                                        </div>

                                        <div className="track-order-info-item">
                                            <span>Current Status</span>
                                            <span className={getStatusClass(trackOrder.status)}>
                                                {trackOrder.status}
                                            </span>
                                        </div>
                                    </div>

                                    {/* CANCELLED ORDER */}
                                    {trackOrder.source !== "admin" ? (
                                        <div className="track-order-timeline-section">
                                            <h3>Status History</h3>
                                            {trackOrder.trackingHistory?.length ? (
                                                <ul>{trackOrder.trackingHistory.map((entry, index) => (
                                                    <li key={index}>{entry.status} — {new Date(entry.date).toLocaleString("en-IN")}</li>
                                                ))}</ul>
                                            ) : <p>No status history recorded.</p>}
                                        </div>
                                    ) : trackOrder.status === "Cancelled" ? (
                                        <div className="track-order-cancelled">
                                            <XCircle size={24} />
                                            <div>
                                                <strong>Order Cancelled</strong>
                                                <p>This order has been cancelled.</p>
                                            </div>
                                        </div>
                                    ) : (
                                        /* ORDER TIMELINE */
                                        <div className="track-order-timeline-section">
                                            <h3>Order Progress</h3>

                                            {(() => {
                                                const steps = trackOrder.source === "admin"
                                                    ? ["Draft", "New", "Processing", "Approved", "Dispatched", "Delivered"]
                                                    : trackOrder.source === "dealer"
                                                        ? ["Submitted", "Under Review", "Approved", "Processing", "Dispatched", "Delivered"]
                                                        : ["Draft", "Submitted", "Approved", "Processing", "Dispatched", "Delivered"];

                                                const currentIndex = steps.indexOf(trackOrder.status);

                                                return (
                                                    <div className="track-order-timeline">
                                                        {steps.map((step, index) => {
                                                            const current = currentIndex === index;

                                                            return (
                                                                <div
                                                                    key={step}
                                                                    className={`track-order-step ${current ? "is-current" : ""}`}
                                                                >
                                                                    <div className="track-order-step-marker">
                                                                        {current ? (
                                                                            <CheckCircle size={19} />
                                                                        ) : (
                                                                            index + 1
                                                                        )}
                                                                    </div>

                                                                    <div className="track-order-step-info">
                                                                        <strong>{step}</strong>
                                                                        <span>
                                                                            {current
                                                                                ? "Current Status"
                                                                                : "Not recorded"}
                                                                        </span>
                                                                    </div>

                                                                    {index !== steps.length - 1 && (
                                                                        <div className="track-order-step-line" />
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="track-order-empty">
                                    <Navigation size={32} />
                                    <strong>No Order Selected</strong>
                                    <p>Select an order to view its tracking details.</p>
                                </div>
                            )}
                        </div>

                        {/* FOOTER */}
                        <div className="track-order-footer">
                            <button
                                type="button"
                                className="track-order-footer-close"
                                onClick={() => setShowTrackOrderModal(false)}
                            >
                                Close
                            </button>
                        </div>

                    </div>
                </div>
            )}



            {/*                     CREATE ORDER MODAL                 */}
            {showCreateOrderModal && (
                <div className="order-modal-overlay">
                    <div className="order-create-modal">
                        <div className="order-modal-header">
                            <div>
                                <h2>Create New Order</h2>
                                <p>Create a new dealer order.</p>
                            </div>
                        </div>

                        <form className="order-create-form" onSubmit={handleCreateOrder}>
                            <div className="order-form-grid">
                                <div className="order-form-group">
                                    <label>Order No.</label>
                                    <input type="text" value="Auto Generated" disabled />
                                </div>

                                <div className="order-form-group">
                                    <label>Date & Time</label>
                                    <input type="text" value={new Date().toLocaleString("en-IN")} disabled />
                                </div>

                                <div className="order-form-group">
                                    <label>Dealer</label>
                                    <select name="dealer" value={orderForm.dealer} onChange={handleOrderFormChange}>
                                        <option value="">Select Dealer</option>
                                        {dealers.map((user) => (
                                            <option key={user._id} value={user._id}>
                                                {user.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="order-form-group">
                                    <label>Sales Executive</label>
                                    <select
                                        name="salesExecutive"
                                        value={orderForm.salesExecutive}
                                        onChange={handleOrderFormChange}
                                    >
                                        <option value="">Select Sales Executive</option>
                                        {salesExecutives.map((user) => (
                                            <option key={user._id} value={user._id}>
                                                {user.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="order-form-group">
                                    <label>Order Type</label>
                                    <select
                                        name="orderType"
                                        value={orderForm.orderType}
                                        onChange={handleOrderFormChange}
                                    >
                                        <option value="Dealer Order">Dealer Order</option>
                                        <option value="Project Order">Project Order</option>
                                        <option value="Retail Order">Retail Order</option>
                                    </select>
                                </div>
                                {["Retail Order", "Shop Order"].includes(orderForm.orderType) && (
                                    <div className="order-form-group">
                                        <label>Store *</label>
                                        <select name="storeId" required value={orderForm.storeId} onChange={handleOrderFormChange}>
                                            <option value="">Select store</option>
                                            {stores.map((store) => <option key={store._id} value={store._id}>{store.storeName}</option>)}
                                        </select>
                                    </div>
                                )}

                                <OrderItems items={orderForm.items} products={products} setForm={setOrderForm} showPricing={orderForm.showPricing} />

                                <section className="order-action-panel order-entry-actions" aria-labelledby="order-item-tools-heading">
                                    <h3 id="order-item-tools-heading">Item Tools</h3>
                                    <input ref={itemImportInput} type="file" accept=".xlsx,.xls,.csv" hidden onChange={importOrderItems} />
                                    <div className="order-action-panel-grid">
                                        <button type="button" className="order-item-add order-panel-button" disabled={checkingOrderStock} onClick={checkOrderStock}>
                                            {checkingOrderStock ? "Checking Stock..." : "Check Stock"}
                                        </button>
                                        <button type="button" className="order-item-add order-panel-button" onClick={() => itemImportInput.current?.click()}>Import Excel Items</button>
                                        <button type="button" className="order-item-add order-panel-button" onClick={downloadItemImportTemplate}>Download Item Template</button>
                                    </div>
                                </section>

                                <div className="order-form-group">
                                    <label>Status</label>
                                    <select name="status" value={orderForm.status} onChange={handleOrderFormChange}>
                                        <option value="Draft">Draft</option>
                                        <option value="New">New</option>
                                    </select>
                                </div>

                                <div className="order-form-group">
                                    <label>Payment Status</label>
                                    <select
                                        name="paymentStatus"
                                        value={orderForm.paymentStatus}
                                        onChange={handleOrderFormChange}
                                    >
                                        <option value="Pending">Pending</option>
                                        <option value="Partially Paid">Partially Paid</option>
                                        <option value="Paid">Paid</option>
                                        <option value="Refunded">Refunded</option>
                                    </select>
                                </div>
                                <div className="order-form-group">
                                    <label>Quotation Payment Terms</label>
                                    <textarea name="paymentTerms" value={orderForm.paymentTerms} onChange={handleOrderFormChange} placeholder="Example: 50% advance, 50% on delivery" rows="3" />
                                </div>
                                <div className="order-form-group">
                                    <label>Quotation Delivery Terms</label>
                                    <input name="deliveryTerms" value={orderForm.deliveryTerms} onChange={handleOrderFormChange} placeholder="Example: Delivery within 7 working days" />
                                </div>
                                <div className="order-form-group">
                                    <label>Quotation Validity (Days)</label>
                                    <input type="number" min="0" name="quotationValidityDays" value={orderForm.quotationValidityDays} onChange={handleOrderFormChange} />
                                </div>
                                <div className="order-form-group">
                                    <label>Quotation Review Status</label>
                                    <select name="quotationReviewStatus" value={orderForm.quotationReviewStatus} onChange={handleOrderFormChange}>
                                        <option value="Draft">Draft</option>
                                        <option value="Under Review">Under Review</option>
                                        <option value="Approved">Approved</option>
                                        <option value="Rejected">Rejected</option>
                                    </select>
                                </div>
                                <div className="order-form-group">
                                    <label>Quotation Notes</label>
                                    <textarea name="quotationNotes" value={orderForm.quotationNotes} onChange={handleOrderFormChange} placeholder="Review remarks or special terms" rows="3" />
                                </div>
                            </div>

                            <div className="order-modal-footer">
                                <button type="button" className="order-modal-cancel" onClick={closeCreateOrderModal}>
                                    Cancel
                                </button>

                                <button type="submit" name="action" value="draft" className="order-modal-cancel" disabled={creatingOrder}>
                                    Save as Draft
                                </button>
                                <button type="submit" className="order-modal-submit" disabled={creatingOrder}>
                                    {creatingOrder ? "Creating..." : "Create Order"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/*                     VIEW ORDER MODAL                 */}
            {viewOrder && (
                <div className="order-modal-overlay">
                    <div className="order-view-modal">
                        <div className="order-view-header">
                            <h2>Order Details</h2>
                        </div>

                        <div className="order-view-body">
                            <div className="order-view-grid">
                                <div className="order-view-item">
                                    <span>Order No.</span>
                                    <strong>{viewOrder.orderNumber || "N/A"}</strong>
                                </div>

                                <div className="order-view-item">
                                    <span>Order Date</span>
                                    <strong>
                                        {viewOrder.orderDate
                                            ? new Date(viewOrder.orderDate).toLocaleDateString("en-IN")
                                            : "N/A"}
                                    </strong>
                                </div>

                                <div className="order-view-item">
                                    <span>Dealer</span>
                                    <strong>{viewOrder.dealer?.name || "N/A"}</strong>
                                </div>

                                <div className="order-view-item">
                                    <span>Sales Executive</span>
                                    <strong>{viewOrder.salesExecutive?.name || "N/A"}</strong>
                                </div>

                                <div className="order-view-item">
                                    <span>Order Type</span>
                                    <strong>{viewOrder.orderType || "N/A"}</strong>
                                </div>

                                {viewOrder.items?.map((item, index) => (
                                    <div className="order-view-item" key={item._id || index}>
                                        <span>Product {index + 1}</span>
                                        <strong>{orderProductLabel(item.product, item.productName)} — {item.quantity}</strong>
                                    </div>
                                ))}

                                <div className="order-view-item">
                                    <span>Amount</span>
                                    <strong>{formatOrderAmount(viewOrder.totalAmount ?? viewOrder.grandTotal)}</strong>
                                </div>

                                <div className="order-view-item">
                                    <span>Status</span>
                                    <strong>{viewOrder.status || "N/A"}</strong>
                                </div>
                                <div className="order-view-item">
                                    <span>Order Approval</span>
                                    <strong>{approvalLabel(viewOrder)}</strong>
                                </div>
                                {viewOrder.approval?.approvedAt && (
                                    <div className="order-view-item">
                                        <span>Approved By</span>
                                        <strong>{viewOrder.approval.approvedBy?.name || "User unavailable"} — {new Date(viewOrder.approval.approvedAt).toLocaleString("en-IN")}</strong>
                                    </div>
                                )}

                                <div className="order-view-item">
                                    <span>Payment Status</span>
                                    <strong>{viewOrder.paymentStatus || "N/A"}</strong>
                                </div>
                                <div className="order-view-item">
                                    <span>Payment Terms</span>
                                    <strong>{viewOrder.quotationTerms?.paymentTerms || "N/A"}</strong>
                                </div>
                                <div className="order-view-item">
                                    <span>Delivery Terms</span>
                                    <strong>{viewOrder.quotationTerms?.deliveryTerms || "N/A"}</strong>
                                </div>
                                <div className="order-view-item">
                                    <span>Quotation Validity</span>
                                    <strong>{viewOrder.quotationTerms?.validityDays ? `${viewOrder.quotationTerms.validityDays} days` : "N/A"}</strong>
                                </div>
                                <div className="order-view-item">
                                    <span>Quotation Review</span>
                                    <strong>{viewOrder.quotationTerms?.reviewStatus || "Draft"}</strong>
                                </div>
                                <div className="order-view-item">
                                    <span>Quotation Notes</span>
                                    <strong>{viewOrder.quotationTerms?.notes || "N/A"}</strong>
                                </div>
                            </div>

                            <section className="order-action-panel order-view-actions" aria-labelledby="saved-order-actions-heading">
                                <h3 id="saved-order-actions-heading">Order Actions</h3>
                                <div className="order-action-panel-grid">
                                    {(viewOrder.source === "admin" ? ["Draft", "New"] : viewOrder.source === "dealer" ? ["Submitted", "Under Review"] : ["Submitted"]).includes(viewOrder.status) && (
                                        <>
                                            {(!viewOrder.approval || viewOrder.approval.state === "Not Requested") && <button type="button" className="order-modal-cancel order-panel-button" disabled={approvalActionLoading} onClick={() => handleApprovalAction(viewOrder, "request-approval")}>Request Approval</button>}
                                            {viewOrder.approval?.state === "Pending" && canApproveOrders && <button type="button" className="order-modal-cancel order-panel-button" disabled={approvalActionLoading} onClick={() => handleApprovalAction(viewOrder, "approve")}>Approve Order</button>}
                                            {viewOrder.approval?.state === "Approved" && <button type="button" className="order-modal-cancel order-panel-button" disabled={approvalActionLoading} onClick={() => handleApprovalAction(viewOrder, "confirm")}>Confirm Sales Order</button>}
                                        </>
                                    )}
                                    <button type="button" className="order-modal-cancel order-panel-button" onClick={() => printOrder(viewOrder)}>Print Order</button>
                                    <a className="order-modal-cancel order-share-link order-panel-button" href={getWhatsAppOrderUrl(viewOrder)} target="_blank" rel="noopener noreferrer">
                                        Share via WhatsApp
                                    </a>
                                    {viewOrder.source === "admin" && (
                                        <button type="button" className="order-modal-cancel order-panel-button" onClick={() => duplicateOrder(viewOrder)}>
                                            Duplicate Order
                                        </button>
                                    )}
                                </div>
                            </section>
                        </div>

                        <div className="order-view-footer">
                            <button type="button" className="order-modal-om-close" onClick={closeViewOrderModal}>
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/*                     EDIT ORDER MODAL                 */}
            {showEditOrderModal && (
                <div className="order-modal-overlay">
                    <div className="order-create-modal">
                        <div className="order-modal-header">
                            <div>
                                <h2>Edit Order</h2>
                                <p>Update the dealer order details.</p>
                            </div>

                            <button type="button" className="order-modal-close" onClick={closeEditOrderModal}>
                                <XCircle size={20} />
                            </button>
                        </div>

                        <form className="order-create-form" onSubmit={handleUpdateOrder}>
                            <div className="order-form-grid">
                                <div className="order-form-group">
                                    <label>Order No.</label>
                                    <input type="text" value={editOrderForm.orderNumber} disabled />
                                </div>

                                <div className="order-form-group">
                                    <label>Date & Time</label>
                                    <input
                                        type="text"
                                        value={
                                            editOrderForm.orderDate
                                                ? new Date(editOrderForm.orderDate).toLocaleString("en-IN")
                                                : ""
                                        }
                                        disabled
                                    />
                                </div>

                                <div className="order-form-group">
                                    <label>Dealer</label>
                                    <select
                                        name="dealer"
                                        value={editOrderForm.dealer}
                                        onChange={handleEditOrderFormChange}
                                    >
                                        <option value="">Select Dealer</option>
                                        {dealers.map((user) => (
                                            <option key={user._id} value={user._id}>
                                                {user.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="order-form-group">
                                    <label>Sales Executive</label>
                                    <select
                                        name="salesExecutive"
                                        value={editOrderForm.salesExecutive}
                                        onChange={handleEditOrderFormChange}
                                    >
                                        <option value="">Select Sales Executive</option>
                                        {salesExecutives.map((user) => (
                                            <option key={user._id} value={user._id}>
                                                {user.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="order-form-group">
                                    <label>Order Type</label>
                                    <select
                                        name="orderType"
                                        value={editOrderForm.orderType}
                                        onChange={handleEditOrderFormChange}
                                    >
                                        <option value="Dealer Order">Dealer Order</option>
                                        <option value="Project Order">Project Order</option>
                                        <option value="Retail Order">Retail Order</option>
                                        {editOrderForm.orderType === "Shop Order" && <option value="Shop Order">Shop Order (legacy)</option>}
                                    </select>
                                </div>
                                {["Retail Order", "Shop Order"].includes(editOrderForm.orderType) && (
                                    <div className="order-form-group">
                                        <label>Store *</label>
                                        <select name="storeId" required value={editOrderForm.storeId} onChange={handleEditOrderFormChange}>
                                            <option value="">Select store</option>
                                            {stores.map((store) => <option key={store._id} value={store._id}>{store.storeName}</option>)}
                                        </select>
                                    </div>
                                )}

                                <OrderItems items={editOrderForm.items} products={products} setForm={setEditOrderForm} showPricing={editOrderForm.showPricing} />

                                <div className="order-form-group">
                                    <label>Status</label>
                                    <select
                                        name="status"
                                        value={editOrderForm.status}
                                        onChange={handleEditOrderFormChange}
                                        disabled
                                    >
                                        <option value="Draft">Draft</option>
                                        <option value="New">New</option>
                                        <option value="Processing">Processing</option>
                                        <option value="Approved">Approved</option>
                                        <option value="Dispatched">Dispatched</option>
                                        <option value="Delivered">Delivered</option>
                                        <option value="Cancelled">Cancelled</option>
                                    </select>
                                </div>

                                <div className="order-form-group">
                                    <label>Payment Status</label>
                                    <select
                                        name="paymentStatus"
                                        value={editOrderForm.paymentStatus}
                                        onChange={handleEditOrderFormChange}
                                    >
                                        <option value="Pending">Pending</option>
                                        <option value="Partially Paid">Partially Paid</option>
                                        <option value="Paid">Paid</option>
                                        <option value="Refunded">Refunded</option>
                                    </select>
                                </div>
                                <div className="order-form-group">
                                    <label>Quotation Payment Terms</label>
                                    <textarea name="paymentTerms" value={editOrderForm.paymentTerms} onChange={handleEditOrderFormChange} rows="3" />
                                </div>
                                <div className="order-form-group">
                                    <label>Quotation Delivery Terms</label>
                                    <input name="deliveryTerms" value={editOrderForm.deliveryTerms} onChange={handleEditOrderFormChange} />
                                </div>
                                <div className="order-form-group">
                                    <label>Quotation Validity (Days)</label>
                                    <input type="number" min="0" name="quotationValidityDays" value={editOrderForm.quotationValidityDays} onChange={handleEditOrderFormChange} />
                                </div>
                                <div className="order-form-group">
                                    <label>Quotation Review Status</label>
                                    <select name="quotationReviewStatus" value={editOrderForm.quotationReviewStatus} onChange={handleEditOrderFormChange}>
                                        <option value="Draft">Draft</option>
                                        <option value="Under Review">Under Review</option>
                                        <option value="Approved">Approved</option>
                                        <option value="Rejected">Rejected</option>
                                    </select>
                                </div>
                                <div className="order-form-group">
                                    <label>Quotation Notes</label>
                                    <textarea name="quotationNotes" value={editOrderForm.quotationNotes} onChange={handleEditOrderFormChange} rows="3" />
                                </div>
                            </div>

                            <div className="order-modal-footer">
                                <button type="button" className="order-modal-cancel" onClick={closeEditOrderModal}>
                                    Cancel
                                </button>

                                <button type="submit" className="order-modal-submit" disabled={updatingOrder}>
                                    {updatingOrder ? "Updating..." : "Update Order"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

const OrderManagement = () => {
    const [activeTab, setActiveTab] = useState("sales");
    return (
        <div className="order-management-page">
            <div className="order-tabs" role="tablist" aria-label="Order type">
                <button type="button" role="tab" aria-selected={activeTab === "sales"} onClick={() => setActiveTab("sales")}>Sales Orders</button>
                <button type="button" role="tab" aria-selected={activeTab === "purchase"} onClick={() => setActiveTab("purchase")}>Purchase Orders</button>
            </div>
            {activeTab === "sales" ? <SalesOrders /> : <PurchaseOrders />}
        </div>
    );
};

export default OrderManagement;