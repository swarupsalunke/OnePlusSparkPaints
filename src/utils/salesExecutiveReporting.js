export const getVisitRows = (visits, reportType) => {
    const status = {
        "Planned Visits": "PLANNED",
        "Completed Visits": "COMPLETED",
        "Missed Visits": "MISSED",
    }[reportType];
    if (status) return visits.filter((visit) => String(visit.visitStatus || "").toUpperCase() === status);
    if (reportType === "GPS Report") {
        return visits.filter((visit) => visit.gpsTracking?.lastLatitude != null && visit.gpsTracking?.lastLongitude != null);
    }
    return visits;
};

export const summarizeProductSales = (orders) => {
    if (!orders) return null;
    const products = new Map();
    for (const order of orders) {
        if (!Array.isArray(order.items)) return null;
        for (const item of order.items) {
            const quantity = Number(item.quantity);
            const amount = Number(item.lineTotal);
            if (item.quantity == null || item.lineTotal == null || !Number.isFinite(quantity) || !Number.isFinite(amount)) return null;
            const key = String(item.product?._id || item.product || item.sku || item.productName || "");
            if (!key) return null;
            const current = products.get(key) || { name: item.productName || "Unnamed product", quantity: 0, amount: 0 };
            current.quantity += quantity;
            current.amount += amount;
            products.set(key, current);
        }
    }
    return [...products.values()].sort((a, b) => b.amount - a.amount);
};

export const buildSalesBreakdown = (orders, reportType, start, end, keyword) => {
    const groups = new Map();
    const add = (key, name, amount, quantity) => {
        const row = groups.get(key) || { Name: name, "Sales Value": 0, ...(reportType === "Product-wise" ? { Quantity: 0 } : { Orders: 0 }) };
        row["Sales Value"] += amount;
        if (reportType === "Product-wise") row.Quantity += quantity;
        else row.Orders += 1;
        groups.set(key, row);
    };
    for (const order of orders) {
        if (order.status !== "Delivered" || !order.createdAt) continue;
        const date = new Date(order.createdAt);
        if (Number.isNaN(date.getTime()) || (start && date < start) || (end && date > end)) continue;
        if (reportType === "Product-wise") {
            for (const item of order.items) {
                const name = item.productName || item.sku || "Unnamed product";
                const key = String(item.product?._id || item.product || item.sku || name);
                add(key, name, Number(item.lineTotal), Number(item.quantity));
            }
        } else if (reportType === "Dealer-wise") {
            const name = order.dealer?.name || "Unknown dealer";
            add(String(order.dealer?._id || name), name, Number(order.totalAmount), 0);
        } else {
            add("executive", "Your delivered orders", Number(order.totalAmount), 0);
        }
    }
    return [...groups.values()]
        .map((row) => ({ ...row, "Sales Value": Number(row["Sales Value"].toFixed(2)) }))
        .filter((row) => !keyword || row.Name.toLowerCase().includes(keyword))
        .sort((a, b) => b["Sales Value"] - a["Sales Value"]);
};
