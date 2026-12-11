
import React, { useCallback, useEffect, useState } from "react";
import {
    IndianRupee,
    TrendingUp,
    Target,
    Users,
    UserPlus,
    ShoppingCart,
    Wallet,
    CreditCard,
    UserCheck,
    ClipboardList,
    MapPinned,
    Package,
    AlertCircle,
    CalendarDays,
    ArrowUpRight,
    RefreshCw,
} from "lucide-react";
import "../../css/salesExecutive/AnalyticsDashboard.css";
import { API_BASE_URL as configuredApiBaseUrl } from "../../config/api";
import { summarizeProductSales } from "../../utils/salesExecutiveReporting";
const API_BASE_URL = configuredApiBaseUrl.replace(/\/+$/, "");

const AnalyticsDashboard = () => {
    const [dashboardData, setDashboardData] = useState(null);
    const [targetData, setTargetData] = useState(null);
    const [visits, setVisits] = useState(null);
    const [orders, setOrders] = useState(null);
    const [leads, setLeads] = useState(null);
    const [dealerRegistrations, setDealerRegistrations] = useState(null);
    const [painterRegistrations, setPainterRegistrations] = useState(null);
    const [collections, setCollections] = useState(null);
    const [complaints, setComplaints] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchAnalytics = useCallback(async () => {
            try {
                setLoading(true);
                setError("");

                const token =
                    localStorage.getItem("token") ||
                    localStorage.getItem("authToken") ||
                    localStorage.getItem("accessToken");
                if (!token) throw new Error("Please log in again.");

                const headers = {
                    Accept: "application/json",
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                };

                const fetchJSON = async (path) => {
                    const response = await fetch(`${API_BASE_URL}${path}`, {
                        method: "GET",
                        headers,
                    });

                    const contentType = response.headers.get("content-type") || "";
                    const text = await response.text();

                    if (!contentType.includes("application/json")) {
                        throw new Error(`Non-JSON response from ${path}`);
                    }

                    const result = JSON.parse(text);

                    if (!response.ok || result.success === false) {
                        throw new Error(result.message || `Request failed: ${path}`);
                    }

                    return result;
                };

                const sources = [
                    ["Dashboard", "/api/sales-executive/dashboard", "dashboard", false],
                    ["Targets", "/api/sales-executive/targets/dashboard", "dashboard", true],
                    ["Visits", "/api/sales-executive/beat/my-visits", "data", true],
                    ["Orders", "/api/sales-executive/orders", "orders", true],
                    ["Leads", "/api/sales-executive/leads", "leads", true],
                    ["Dealer registrations", "/api/sales-executive/dealer-registrations", "registrations", true],
                    ["Painter registrations", "/api/sales-executive/painter-registrations", "data", true],
                    ["Collections", "/api/sales-executive/collections", "collections", true],
                    ["Complaints", "/api/sales-executive/complaints", "complaints", true],
                ];

                const results = await Promise.allSettled(sources.map(async ([name, path, key, list]) => {
                    const result = await fetchJSON(path);
                    if (list ? !Array.isArray(result[key]) : !result[key] || typeof result[key] !== "object") {
                        throw new Error(`Invalid ${name.toLowerCase()} response.`);
                    }
                    if (name === "Orders" && result.orders.some((order) =>
                        order.totalAmount == null || !Number.isFinite(Number(order.totalAmount)))) {
                        throw new Error("Order totals are incomplete.");
                    }
                    return result;
                }));
                const getResult = (index) => results[index].status === "fulfilled" ? results[index].value : null;
                setDashboardData(getResult(0)?.dashboard ?? null);
                setTargetData(getResult(1));
                setVisits(getResult(2)?.data ?? null);
                setOrders(getResult(3)?.orders ?? null);
                setLeads(getResult(4)?.leads ?? null);
                setDealerRegistrations(getResult(5)?.registrations ?? null);
                setPainterRegistrations(getResult(6)?.data ?? null);
                setCollections(getResult(7)?.collections ?? null);
                setComplaints(getResult(8)?.complaints ?? null);
                const failures = results.flatMap((result, index) =>
                    result.status === "rejected" ? [`${sources[index][0]}: ${result.reason?.message || "Request failed"}`] : []
                );
                const visitWarning = getResult(2)?.warning;
                if (visitWarning) failures.push(`Visits: ${visitWarning}`);
                if (failures.length) setError(`Some analytics are unavailable. ${failures.join(" | ")}`);
            } catch (err) {
                console.error("Analytics dashboard error:", err);
                setError(err.message || "Analytics data load nahi ho paya.");
            } finally {
                setLoading(false);
            }
    }, []);
    useEffect(() => {
        fetchAnalytics();
    }, [fetchAnalytics]);

    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const tomorrowStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const nextMonthStart = new Date(today.getFullYear(), today.getMonth() + 1, 1);

    const isToday = (date) => {
        if (!date) return false;
        const parsed = new Date(date);
        return parsed >= todayStart && parsed < tomorrowStart;
    };

    const isThisMonth = (date) => {
        if (!date) return false;
        const parsed = new Date(date);
        return parsed >= monthStart && parsed < nextMonthStart;
    };

    const formatCurrency = (value) =>
        value == null
            ? "—"
            : `₹${Number(value).toLocaleString("en-IN", {
                maximumFractionDigits: 2,
            })}`;

    const monthlyTarget = targetData?.dashboard?.find(
        (item) => item.periodType === "MONTHLY"
    );

    const todayOrders = orders?.filter((order) => isToday(order.createdAt));
    const monthlyOrders = orders?.filter((order) => isThisMonth(order.createdAt));

    const deliveredToday = todayOrders?.filter(
        (order) => order.status === "Delivered"
    );

    const deliveredThisMonth = monthlyOrders?.filter(
        (order) => order.status === "Delivered"
    );

    const getOrderAmount = (order) =>
        Number(order.totalAmount ?? order.grandTotal ?? order.total ?? 0);

    const todaySales = dashboardData?.todaySales ??
        deliveredToday?.reduce((sum, order) => sum + getOrderAmount(order), 0) ?? null;

    const monthlySales = monthlyTarget?.achievedAmount ??
        dashboardData?.monthlySales ??
        deliveredThisMonth?.reduce((sum, order) => sum + getOrderAmount(order), 0) ?? null;

    const targetAmount = (monthlyTarget?.targetAssigned ? monthlyTarget.targetAmount : null) ??
        dashboardData?.monthlyTarget;

    const achievement = (monthlyTarget?.targetAssigned ? monthlyTarget.achievementPercent : null) ??
        (monthlySales != null && Number(targetAmount) > 0
            ? Number(((Number(monthlySales) / Number(targetAmount)) * 100).toFixed(1))
            : null);

    const todayVisits = visits?.filter((visit) => isToday(visit.visitDate));
    const dealerVisits = todayVisits?.filter(
        (visit) => String(visit.visitType || "").toUpperCase().includes("DEALER")
    ).length ?? null;
    const painterVisits = todayVisits?.filter(
        (visit) => String(visit.visitType || "").toUpperCase().includes("PAINTER")
    ).length ?? null;

    const activeLeads = leads?.filter((lead) =>
        !["CONVERTED", "LOST"].includes(String(lead.status || "").toUpperCase())
    ).length ?? null;

    const convertedLeads = leads?.filter(
        (lead) => String(lead.status || "").toUpperCase() === "CONVERTED"
    ).length ?? null;

    const leadConversionRate = leads == null ? "—" : leads.length
        ? `${((convertedLeads / leads.length) * 100).toFixed(1)}%`
        : "0%";

    const outstandingAmount = dashboardData?.pendingCollections ?? null;

    const pendingComplaints = complaints?.filter((complaint) =>
        ["NEW", "ASSIGNED", "UNDER_REVIEW"].includes(
            String(complaint.status || "").toUpperCase()
        )
    ).length ?? null;
    const productSales = summarizeProductSales(deliveredThisMonth);

    const salesMetrics = [
        {
            title: "Today's Sales",
            value: formatCurrency(todaySales),
            subtitle: "Delivered orders created today",
            icon: IndianRupee,
        },
        {
            title: "Monthly Sales",
            value: formatCurrency(monthlySales),
            subtitle: "Delivered orders created this month",
            icon: TrendingUp,
        },
        {
            title: "Sales vs Target",
            value: achievement == null ? "—" : `${achievement}%`,
            subtitle: `Target: ${formatCurrency(targetAmount)}`,
            icon: Target,
        },
        {
            title: "Orders Booked",
            value: orders?.length ?? "—",
            subtitle: "Orders available to your account",
            icon: ShoppingCart,
        },
    ];

    const activityMetrics = [
        { title: "Dealer Visits", value: dealerVisits ?? "—", icon: Users, description: "Assigned visits today" },
        { title: "Painter Visits", value: painterVisits ?? "—", icon: UserCheck, description: "Assigned visits today" },
        { title: "New Dealer Registrations", value: dealerRegistrations?.filter((item) => isThisMonth(item.createdAt)).length ?? "—", icon: UserPlus, description: "Submitted this month" },
        { title: "New Painter Registrations", value: painterRegistrations?.filter((item) => isThisMonth(item.createdAt)).length ?? "—", icon: UserPlus, description: "Submitted this month" },
        { title: "Lead Conversion Rate", value: leadConversionRate, icon: TrendingUp },
        { title: "Active Leads", value: activeLeads ?? "—", icon: ClipboardList },
    ];

    const financeMetrics = [
        {
            title: "Collection Performance",
            value: collections?.length ?? "—",
            icon: Wallet,
            description: "Collection entries recorded",
        },
        {
            title: "Outstanding Amount",
            value: formatCurrency(outstandingAmount),
            icon: CreditCard,
            description: "Order balances after verified payments",
        },
        {
            title: "Pending Complaints",
            value: pendingComplaints ?? "—",
            icon: AlertCircle,
            description: "Complaints awaiting resolution",
        },
    ];

    return (
        <div className="analytics-dashboard">
            <div className="ad-header">
                <div className="ad-header-content">
                    <h1>Analytics Dashboard</h1>
                    <p>Monitor sales, visits, registrations and business performance.</p>
                </div>

                <div className="ad-date-badge">
                    <CalendarDays size={17} />
                    <span>
                        {today.toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                        })}
                    </span>
                </div>
                <button type="button" className="ad-refresh-btn" onClick={fetchAnalytics} disabled={loading}>
                    <RefreshCw size={17} /> {loading ? "Loading..." : "Refresh"}
                </button>
            </div>

            {error && (
                <p
                    role="alert"
                    style={{
                        color: "#dc2626",
                        background: "#fef2f2",
                        border: "1px solid #fecaca",
                        borderRadius: 8,
                        padding: 12,
                        marginBottom: 16,
                        overflowWrap: "anywhere",
                    }}
                >
                    {error}
                </p>
            )}

            <section className="ad-section">
                <div className="ad-section-heading">
                    <div>
                        <h2>Sales Overview</h2>
                        <p>Your sales and order performance</p>
                    </div>
                </div>

                <div className="ad-metric-grid ad-sales-grid">
                    {salesMetrics.map((metric) => {
                        const Icon = metric.icon;

                        return (
                            <article className="ad-metric-card" key={metric.title}>
                                <div className="ad-metric-top">
                                    <div className="ad-icon-box">
                                        <Icon size={21} />
                                    </div>
                                    <ArrowUpRight size={17} className="ad-muted-icon" />
                                </div>
                                <p className="ad-metric-title">{metric.title}</p>
                                <h3 className="ad-metric-value">
                                    {loading ? "..." : metric.value}
                                </h3>
                                <span className="ad-metric-subtitle">{metric.subtitle}</span>
                            </article>
                        );
                    })}
                </div>
            </section>

            <section className="ad-section">
                <div className="ad-section-heading">
                    <div>
                        <h2>Field Activity & Leads</h2>
                        <p>Visits, registrations and lead management</p>
                    </div>
                </div>

                <div className="ad-metric-grid ad-activity-grid">
                    {activityMetrics.map((metric) => {
                        const Icon = metric.icon;

                        return (
                            <article className="ad-activity-card" key={metric.title}>
                                <div className="ad-icon-box">
                                    <Icon size={20} />
                                </div>
                                <div className="ad-activity-info">
                                    <p>{metric.title}</p>
                                    <strong>{loading ? "..." : metric.value}</strong>
                                    <span>{metric.description || "Based on available records"}</span>
                                </div>
                            </article>
                        );
                    })}
                </div>
            </section>

            <section className="ad-section">
                <div className="ad-section-heading">
                    <div>
                        <h2>Collections & Complaints</h2>
                        <p>Financial status and pending actions</p>
                    </div>
                </div>

                <div className="ad-metric-grid ad-finance-grid">
                    {financeMetrics.map((metric) => {
                        const Icon = metric.icon;

                        return (
                            <article className="ad-finance-card" key={metric.title}>
                                <div className="ad-icon-box">
                                    <Icon size={21} />
                                </div>
                                <div>
                                    <p>{metric.title}</p>
                                    <h3>{loading ? "..." : metric.value}</h3>
                                    <span>{metric.description}</span>
                                </div>
                            </article>
                        );
                    })}
                </div>
            </section>

            <section className="ad-section">
                <div className="ad-section-heading">
                    <div>
                        <h2>Business Performance</h2>
                        <p>Delivered orders created this month</p>
                    </div>
                </div>

                <div className="ad-insights-grid">
                    <article className="ad-insight-card">
                        <div className="ad-insight-heading">
                            <div className="ad-icon-box">
                                <MapPinned size={21} />
                            </div>
                            <div>
                                <h3>Territory Performance</h3>
                                <p>Sales and activity by territory</p>
                            </div>
                        </div>

                        <div className="ad-placeholder">
                            <MapPinned size={30} />
                            <strong>Territory analytics</strong>
                            <span>
                                Territory-wise sales data requires territory mapping in the API.
                            </span>
                        </div>
                    </article>

                    <article className="ad-insight-card">
                        <div className="ad-insight-heading">
                            <div className="ad-icon-box">
                                <Package size={21} />
                            </div>
                            <div>
                                <h3>Product-wise Sales</h3>
                                <p>Product sales distribution</p>
                            </div>
                        </div>

                        {productSales == null ? (
                            <div className="ad-placeholder"><span>Product sales data is unavailable.</span></div>
                        ) : productSales.length === 0 ? (
                            <div className="ad-placeholder"><span>No delivered product sales this month.</span></div>
                        ) : (
                            <ul className="ad-product-list">
                                {productSales.map((product, index) => (
                                    <li key={`${product.name}-${index}`}><span>{product.name} · {product.quantity} units</span><strong>{formatCurrency(product.amount)}</strong></li>
                                ))}
                            </ul>
                        )}
                    </article>

                    <article className="ad-insight-card ad-best-selling">
                        <div className="ad-insight-heading">
                            <div className="ad-icon-box">
                                <TrendingUp size={21} />
                            </div>
                            <div>
                                <h3>Best Selling Products</h3>
                                <p>Top five products by sales value</p>
                            </div>
                        </div>

                        {productSales == null ? (
                            <div className="ad-placeholder"><span>Product ranking is unavailable.</span></div>
                        ) : productSales.length === 0 ? (
                            <div className="ad-placeholder"><span>No delivered product sales this month.</span></div>
                        ) : (
                            <ol className="ad-product-list">
                                {productSales.slice(0, 5).map((product, index) => (
                                    <li key={`${product.name}-${index}`}><span>{index + 1}. {product.name}</span><strong>{formatCurrency(product.amount)}</strong></li>
                                ))}
                            </ol>
                        )}
                    </article>
                </div>
            </section>
        </div>
    );
};

export default AnalyticsDashboard;
