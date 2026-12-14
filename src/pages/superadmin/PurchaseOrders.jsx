import { useEffect, useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../config/api";

const blankItem = () => ({ product: "", quantity: "", unit: "", unitPrice: "" });
const emptyForm = () => ({ supplier: "", purchaseOwner: "", storeId: "", items: [blankItem()] });
const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const currency = (amount) => `₹${Number(amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const pendingQuantity = (item) => Number((item.quantity - item.receivedQuantity).toFixed(6));

export default function PurchaseOrders() {
    const [orders, setOrders] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [users, setUsers] = useState([]);
    const [products, setProducts] = useState([]);
    const [stocks, setStocks] = useState([]);
    const [stores, setStores] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [search, setSearch] = useState("");
    const [creating, setCreating] = useState(false);
    const [editId, setEditId] = useState("");
    const [form, setForm] = useState(emptyForm);
    const [selectedId, setSelectedId] = useState("");
    const [receipt, setReceipt] = useState({ itemId: "", grnNumber: "", quantity: "", stockId: "" });
    const [bill, setBill] = useState({ billNumber: "", billDate: "", amount: "", account: "" });

    const load = async () => {
        setLoading(true);
        setError("");
        try {
            const config = auth();
            const [ordersResponse, supplierResponse, userResponse, productResponse, stockResponse, storeResponse] = await Promise.all([
                axios.get(`${API_BASE_URL}/api/purchase-orders`, config),
                axios.get(`${API_BASE_URL}/api/suppliers-vendors`, config),
                axios.get(`${API_BASE_URL}/api/users`, config),
                axios.get(`${API_BASE_URL}/api/products`, config),
                axios.get(`${API_BASE_URL}/api/inventory/stock`, config),
                axios.get(`${API_BASE_URL}/api/stores`, config),
            ]);
            const lists = [ordersResponse.data.orders, supplierResponse.data.suppliers, userResponse.data.users,
                productResponse.data.products, stockResponse.data.stocks, storeResponse.data.stores];
            if (lists.some((list) => !Array.isArray(list))) throw new Error("Invalid purchase data response");
            setOrders(lists[0]);
            setSuppliers(lists[1]);
            setUsers(lists[2].filter((user) => !["DEALER", "PAINTER"].includes(String(user.role).toUpperCase())));
            setProducts(lists[3]);
            setStocks(lists[4]);
            setStores(lists[5].filter((store) => store.status === "ACTIVE"));
        } catch (err) {
            console.error("Load purchase orders error:", err);
            setError(err.response?.data?.message || err.message || "Failed to load purchase orders");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, []);

    const selected = orders.find((order) => order._id === selectedId);
    const selectedItem = selected?.items.find((item) => item._id === receipt.itemId);
    const availableStocks = stocks.filter((stock) =>
        (stock.product?._id || stock.product) === selectedItem?.product?._id && stock.unit === selectedItem?.unit
    );
    const filtered = orders.filter((order) =>
        [order.orderNumber, order.supplier?.supplierCompanyName, order.purchaseOwner?.name]
            .some((value) => value?.toLowerCase().includes(search.toLowerCase().trim()))
    );
    const total = (order) => order.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

    const submit = async (action, success) => {
        setBusy(true);
        try {
            await action();
            success();
            await load();
        } catch (err) {
            console.error("Purchase order operation failed:", err);
            alert(err.response?.data?.message || err.message || "Purchase operation failed");
        } finally {
            setBusy(false);
        }
    };
    const updateItem = (index, field, value) => setForm((previous) => ({
        ...previous,
        items: previous.items.map((item, i) => i === index ? { ...item, [field]: value } : item),
    }));

    const createOrder = (event) => {
        event.preventDefault();
        submit(() => editId
            ? axios.put(`${API_BASE_URL}/api/purchase-orders/${editId}`, form, auth())
            : axios.post(`${API_BASE_URL}/api/purchase-orders`, form, auth()), () => {
            setForm(emptyForm());
            setCreating(false);
            setEditId("");
        });
    };
    const editOrder = (order) => {
        if (!order.supplier?._id || !order.purchaseOwner?._id || order.items.some((item) => !item.product?._id)) {
            return alert("This order references unavailable records and cannot be edited");
        }
        setForm({
            supplier: order.supplier._id,
            purchaseOwner: order.purchaseOwner._id,
            storeId: order.storeId?._id || order.storeId || "",
            items: order.items.map((item) => ({ product: item.product._id, quantity: item.quantity, unit: item.unit, unitPrice: item.unitPrice })),
        });
        setEditId(order._id);
        setCreating(true);
    };
    const cancelOrder = (order) => {
        if (!window.confirm(`Cancel purchase order ${order.orderNumber}?`)) return;
        submit(() => axios.patch(`${API_BASE_URL}/api/purchase-orders/${order._id}/cancel`, {}, auth()), () => setSelectedId(""));
    };
    const exportOrders = () => {
        const rows = [
            ["Order", "Date", "Supplier", "Purchase Owner", "Status", "Order Value", "Pending Items"],
            ...filtered.map((order) => [order.orderNumber, order.orderDate, order.supplier?.supplierCompanyName,
                order.purchaseOwner?.name, order.status, total(order),
                order.items.filter((item) => pendingQuantity(item) > 0).length]),
        ];
        const csv = rows.map((row) => row.map((value) => {
            const text = String(value ?? "");
            return `"${(/^[\s]*[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
        }).join(",")).join("\n");
        const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = "purchase_orders.csv";
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    const createReceipt = (event) => {
        event.preventDefault();
        const stock = availableStocks.find((item) => item._id === receipt.stockId);
        if (!stock) return alert("Select a matching inventory stock record");
        submit(() => axios.post(`${API_BASE_URL}/api/purchase-orders/${selectedId}/receipts`, {
            itemId: receipt.itemId, grnNumber: receipt.grnNumber, quantity: receipt.quantity, warehouse: stock.warehouse,
        }, auth()), () => setReceipt({ itemId: "", grnNumber: "", quantity: "", stockId: "" }));
    };
    const createBill = (event) => {
        event.preventDefault();
        submit(() => axios.post(`${API_BASE_URL}/api/purchase-orders/${selectedId}/bills`, bill, auth()),
            () => setBill({ billNumber: "", billDate: "", amount: "", account: "" }));
    };
    const setBillStatus = (entry, status) => {
        if (status === entry.financeTransaction?.status || !window.confirm(`Mark bill ${entry.billNumber} ${status}?`)) return;
        submit(() => axios.patch(`${API_BASE_URL}/api/purchase-orders/${selectedId}/bills/${entry._id}/status`, { status }, auth()), () => {});
    };

    return (
        <div className="purchase-orders">
            <div className="order-management-header">
                <div><h1>Purchase Orders</h1><p>Supplier orders, material receipts and purchase bills</p></div>
                <div className="order-management-actions">
                    <button className="order-header-btn" type="button" disabled={!filtered.length} onClick={exportOrders}>Export CSV</button>
                    <button className="order-header-btn create-order-btn" type="button" onClick={() => { setForm(emptyForm()); setEditId(""); setCreating(true); }}>+ Create Purchase Order</button>
                </div>
            </div>
            {error && <div role="alert" className="purchase-error">{error} <button className="purchase-button" type="button" onClick={load}>Retry</button></div>}
            <section className="purchase-summary">
                <div><strong>{orders.length}</strong><span>Purchase orders</span></div>
                <div><strong>{orders.filter((order) => order.status !== "Cancelled" && order.items.some((item) => pendingQuantity(item) > 0)).length}</strong><span>Pending receipts</span></div>
                <div><strong>{currency(orders.reduce((sum, order) => sum + order.bills.filter((entry) => entry.financeTransaction?.status === "PENDING").reduce((n, entry) => n + entry.amount, 0), 0))}</strong><span>Pending bills</span></div>
            </section>
            <section className="order-list-card purchase-section">
                <label className="purchase-search">Search supplier, owner or order number <input value={search} onChange={(e) => setSearch(e.target.value)} /></label>
                {loading ? <p>Loading purchase orders...</p> : (
                    <div className="order-table-wrapper"><table className="order-table">
                        <thead><tr><th>Order</th><th>Supplier</th><th>Purchase Owner</th><th>Status</th><th>Receipt progress</th><th>Order value</th><th>Actions</th></tr></thead>
                        <tbody>{filtered.map((order) => (
                            <tr key={order._id}>
                                <td>{order.orderNumber}</td><td>{order.supplier?.supplierCompanyName || "Unavailable"}</td>
                                <td>{order.purchaseOwner?.name || "Unavailable"}</td><td>{order.status}</td>
                                <td>{order.items.filter((item) => item.receivedQuantity >= item.quantity).length}/{order.items.length} items received</td>
                                <td>{currency(total(order))}</td>
                                <td><div className="purchase-actions">
                                    <button className="purchase-button" type="button" onClick={() => { setSelectedId(order._id); setReceipt({ itemId: "", grnNumber: "", quantity: "", stockId: "" }); setBill({ billNumber: "", billDate: "", amount: "", account: "" }); }}>Manage</button>
                                    {order.status === "Open" && !order.receipts.length && !order.bills.length && <>
                                        <button className="purchase-button" type="button" onClick={() => editOrder(order)}>Edit</button>
                                        <button className="purchase-button purchase-button-danger" type="button" disabled={busy} onClick={() => cancelOrder(order)}>Cancel Order</button>
                                    </>}
                                </div></td>
                            </tr>
                        ))}</tbody>
                    </table>{filtered.length === 0 && <p>No purchase orders found.</p>}</div>
                )}
            </section>
            {creating && <div className="order-modal-overlay"><div className="order-create-modal">
                <div className="order-modal-header"><h2>{editId ? "Edit Purchase Order" : "Create Purchase Order"}</h2></div>
                <form className="order-create-form" onSubmit={createOrder}>
                    <div className="order-form-grid">
                        <div className="order-form-group"><label>Supplier</label><select required value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })}><option value="">Select supplier</option>{suppliers.map((supplier) => <option key={supplier._id} value={supplier._id}>{supplier.supplierCompanyName}</option>)}</select></div>
                        <div className="order-form-group"><label>Purchase Owner</label><select required value={form.purchaseOwner} onChange={(e) => setForm({ ...form, purchaseOwner: e.target.value })}><option value="">Select staff member</option>{users.map((user) => <option key={user._id} value={user._id}>{user.name}</option>)}</select></div>
                        <div className="order-form-group"><label>Store (optional)</label><select value={form.storeId} onChange={(e) => setForm({ ...form, storeId: e.target.value })}><option value="">Not store-specific</option>{stores.map((store) => <option key={store._id} value={store._id}>{store.storeName}</option>)}</select></div>
                    </div>
                    {form.items.map((item, index) => <div className="purchase-item-row" key={index}>
                        <label>Product<select required value={item.product} onChange={(e) => updateItem(index, "product", e.target.value)}><option value="">Select product</option>{products.map((product) => <option key={product._id} value={product._id}>{product.productName} ({product.sku})</option>)}</select></label>
                        <label>Quantity<input required type="number" min="0.000001" step="0.000001" value={item.quantity} onChange={(e) => updateItem(index, "quantity", e.target.value)} /></label>
                        <label>Unit<input required value={item.unit} onChange={(e) => updateItem(index, "unit", e.target.value)} /></label>
                        <label>Unit price<input required type="number" min="0" step="0.01" value={item.unitPrice} onChange={(e) => updateItem(index, "unitPrice", e.target.value)} /></label>
                        <button className="purchase-button purchase-button-danger" type="button" disabled={form.items.length === 1} onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== index) })}>Remove</button>
                    </div>)}
                    <button className="purchase-button" type="button" onClick={() => setForm({ ...form, items: [...form.items, blankItem()] })}>+ Add item</button>
                    <div className="order-modal-footer"><button className="order-modal-cancel" type="button" disabled={busy} onClick={() => setCreating(false)}>Cancel</button><button className="order-modal-submit" type="submit" disabled={busy}>{editId ? "Save Changes" : "Create Order"}</button></div>
                </form>
            </div></div>}
            {selected && <div className="order-modal-overlay"><div className="order-create-modal purchase-detail">
                <div className="order-modal-header"><div><h2>{selected.orderNumber}</h2><p>{selected.supplier?.supplierCompanyName} · {selected.purchaseOwner?.name}</p></div><button className="purchase-button" type="button" disabled={busy} onClick={() => setSelectedId("")}>Close</button></div>
                <div className="purchase-section">
                    <h3>Items and pending receipts</h3>
                    <div className="order-table-wrapper"><table className="order-table"><thead><tr><th>Product</th><th>Ordered</th><th>Received</th><th>Pending</th><th>Unit price</th></tr></thead>
                        <tbody>{selected.items.map((item) => <tr key={item._id}><td>{item.product?.productName || "Unavailable"}</td><td>{item.quantity} {item.unit}</td><td>{item.receivedQuantity} {item.unit}</td><td>{pendingQuantity(item)} {item.unit}</td><td>{currency(item.unitPrice)}</td></tr>)}</tbody></table></div>
                    {selected.status !== "Cancelled" && <>
                    <h3>Record GRN and post stock</h3>
                    <p>A matching product, warehouse and unit stock record must already exist in Inventory.</p>
                    <form className="purchase-form" onSubmit={createReceipt}>
                        <label>Item<select required value={receipt.itemId} onChange={(e) => setReceipt({ ...receipt, itemId: e.target.value, stockId: "" })}><option value="">Select item</option>{selected.items.filter((item) => pendingQuantity(item) > 0).map((item) => <option key={item._id} value={item._id}>{item.product?.productName} ({pendingQuantity(item)} {item.unit} pending)</option>)}</select></label>
                        <label>Warehouse<select required value={receipt.stockId} onChange={(e) => setReceipt({ ...receipt, stockId: e.target.value })}><option value="">Select matching stock</option>{availableStocks.map((stock) => <option key={stock._id} value={stock._id}>{stock.warehouse} ({stock.unit})</option>)}</select></label>
                        <label>GRN number<input required value={receipt.grnNumber} onChange={(e) => setReceipt({ ...receipt, grnNumber: e.target.value })} /></label>
                        <label>Received quantity<input required type="number" min="0.000001" step="0.000001" max={selectedItem ? Number((selectedItem.quantity - selectedItem.receivedQuantity).toFixed(6)) : undefined} value={receipt.quantity} onChange={(e) => setReceipt({ ...receipt, quantity: e.target.value })} /></label>
                        <button className="purchase-button purchase-button-primary" type="submit" disabled={busy}>Record Receipt</button>
                    </form>
                    <h3>Receipts</h3>
                    {selected.receipts.length ? <ul>{selected.receipts.map((entry) => <li key={entry._id}>{entry.grnNumber}: {entry.material}, {entry.receivedQuantity} at {entry.warehouse}</li>)}</ul> : <p>No receipts yet.</p>}
                    <h3>Add purchase bill and payable</h3>
                    <form className="purchase-form" onSubmit={createBill}>
                        <label>Bill number<input required value={bill.billNumber} onChange={(e) => setBill({ ...bill, billNumber: e.target.value })} /></label>
                        <label>Bill date<input required type="date" value={bill.billDate} onChange={(e) => setBill({ ...bill, billDate: e.target.value })} /></label>
                        <label>Amount<input required type="number" min="0.01" step="0.01" value={bill.amount} onChange={(e) => setBill({ ...bill, amount: e.target.value })} /></label>
                        <label>Account<input required value={bill.account} onChange={(e) => setBill({ ...bill, account: e.target.value })} /></label>
                        <button className="purchase-button purchase-button-primary" type="submit" disabled={busy}>Add Bill</button>
                    </form>
                    </>}
                    <h3>Purchase bills</h3>
                    {selected.bills.length ? <ul>{selected.bills.map((entry) => <li key={entry._id}>{entry.billNumber}: {currency(entry.amount)}{" "}
                        {entry.financeTransaction ? <select aria-label={`Payment status for ${entry.billNumber}`} value={entry.financeTransaction.status} disabled={busy} onChange={(e) => setBillStatus(entry, e.target.value)}><option value="PENDING">Pending</option><option value="PAID">Paid</option></select> : <strong>Finance transaction missing</strong>}
                    </li>)}</ul> : <p>No bills yet.</p>}
                </div>
            </div></div>}
        </div>
    );
}
