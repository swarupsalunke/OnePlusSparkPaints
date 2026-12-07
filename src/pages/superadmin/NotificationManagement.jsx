import React, { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import {
    CartesianGrid,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import {
    Bell,
    CheckCircle2,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Download,
    Eye,
    Filter,
    Mail,
    MessageSquare,
    Pencil,
    Plus,
    RefreshCw,
    Search,
    Send,
    Trash2,
    X,
} from "lucide-react";

import "../../css/superadmin/notificationmanagement.css";

const API_BASE_URL = "https://oneplussparkpaintsserver.onrender.com/api";
const APPROVALS_API_URL = `${API_BASE_URL}/approvals`;

const CUSTOM_FILTER_FIELDS = {
    title: {
        label: "Title",
        type: "text",
        operators: [
            { value: "contains", label: "contains" },
            { value: "equals", label: "is" },
            { value: "notEquals", label: "is not" },
        ],
    },
    notificationId: {
        label: "Notification ID",
        type: "text",
        operators: [
            { value: "contains", label: "contains" },
            { value: "equals", label: "is" },
        ],
    },
    channel: {
        label: "Channel",
        type: "select",
        options: [
            ["PUSH", "Push"],
            ["EMAIL", "Email"],
            ["SMS", "SMS"],
        ],
        operators: [
            { value: "equals", label: "is" },
            { value: "notEquals", label: "is not" },
        ],
    },
    userType: {
        label: "User Type",
        type: "select",
        options: [
            ["ALL_USERS", "All Users"],
            ["SUPER_ADMIN", "Admin"],
            ["DEALERS", "Dealers"],
            ["PAINTERS", "Painters"],
            ["SALES_EXECUTIVES", "Sales Executives"],
            ["REFERRERS", "Referrers"],
            ["STORE_STAFF", "Store Staff"],
            ["SUBSCRIBERS", "Subscribers"],
        ],
        operators: [
            { value: "equals", label: "is" },
            { value: "notEquals", label: "is not" },
        ],
    },
    territory: {
        label: "Territory",
        type: "text",
        operators: [
            { value: "contains", label: "contains" },
            { value: "equals", label: "is" },
        ],
    },
    status: {
        label: "Status",
        type: "select",
        options: [
            ["SENT", "Sent"],
            ["PENDING", "Pending"],
            ["FAILED", "Failed"],
            ["DRAFT", "Draft"],
            ["SCHEDULED", "Scheduled"],
        ],
        operators: [
            { value: "equals", label: "is" },
            { value: "notEquals", label: "is not" },
        ],
    },
    sentTo: {
        label: "Recipients",
        type: "number",
        operators: [
            { value: "equals", label: "is" },
            { value: "greaterThan", label: "is greater than" },
            { value: "lessThan", label: "is less than" },
        ],
    },
    sentOn: {
        label: "Sent Date",
        type: "date",
        operators: [
            { value: "on", label: "is on" },
            { value: "before", label: "is before" },
            { value: "after", label: "is after" },
        ],
    },
};

const emptyNotification = {
    title: "",
    channel: "PUSH",
    userType: "ALL_USERS",
    message: "",
    territory: "",
    status: "PENDING",
};

const channelLabel = (value) => {
    const map = {
        PUSH: "Push",
        EMAIL: "Email",
        SMS: "SMS",
    };
    return map[value] || value || "-";
};

const userTypeLabel = (value) => {
    const map = {
        ALL_USERS: "All Users",
        SUPER_ADMIN: "Admin",
        DEALERS: "Dealers",
        PAINTERS: "Painters",
        SALES_EXECUTIVES: "Sales Executives",
        REFERRERS: "Referrers",
        STORE_STAFF: "Store Staff",
        SUBSCRIBERS: "Subscribers",
    };
    return map[value] || value || "-";
};

const statusLabel = (value) => {
    const map = {
        SENT: "Sent",
        PENDING: "Pending",
        FAILED: "Failed",
        DRAFT: "Draft",
        SCHEDULED: "Scheduled",
    };
    return map[value] || value || "-";
};

const formatNumber = (value) =>
    Number(value || 0).toLocaleString("en-IN");

const formatDateTime = (value) => {
    if (!value) return "-";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const getDateKey = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

const parseDateInput = (value) => {
    if (!value) return null;
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return getDateKey(date) === value ? date : null;
};

const getAuthConfig = () => {
    const token = localStorage.getItem("token");
    return token
        ? { headers: { Authorization: `Bearer ${token}` } }
        : {};
};

const StatCard = ({ icon, title, value, subtitle, iconClass }) => (
    <div className="notification-stat-card">
        <div className={`notification-stat-icon ${iconClass || ""}`}>
            {icon}
        </div>
        <div>
            <span>{title}</span>
            <strong>{value}</strong>
            <small>{subtitle}</small>
        </div>
    </div>
);

const NotificationManagement = () => {
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState([]);
    const [approvalRequests, setApprovalRequests] = useState([]);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [approvalError, setApprovalError] = useState("");
    const [approvalsLoading, setApprovalsLoading] = useState(false);

    const [search, setSearch] = useState("");
    const [dateRange, setDateRange] = useState("");
    const [channel, setChannel] = useState("ALL");
    const [userType, setUserType] = useState("ALL_USERS");
    const [territory, setTerritory] = useState("ALL");
    const [status, setStatus] = useState("ALL_STATUS");
    const [trendRange, setTrendRange] = useState("This Week");
    const [trendStartDate, setTrendStartDate] = useState(
        getDateKey(new Date())
    );
    const [trendEndDate, setTrendEndDate] = useState(
        getDateKey(new Date())
    );
    const [attentionFilter, setAttentionFilter] = useState("");
    const [showCustomFilters, setShowCustomFilters] = useState(false);
    const [customFilterDraft, setCustomFilterDraft] = useState([]);
    const [customFilters, setCustomFilters] = useState([]);
    const [customFilterError, setCustomFilterError] = useState("");

    const [currentPage, setCurrentPage] = useState(1);
    const rowsPerPage = 10;

    const [showAddModal, setShowAddModal] = useState(false);
    const [showViewModal, setShowViewModal] = useState(false);
    const [showReportMenu, setShowReportMenu] = useState(false);

    const [editingNotification, setEditingNotification] = useState(null);
    const [selectedNotification, setSelectedNotification] = useState(null);
    const [form, setForm] = useState(emptyNotification);

    const notificationListRef = useRef(null);

    const fetchNotifications = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await axios.get(
                `${API_BASE_URL}/notifications`,
                getAuthConfig()
            );

            const data =
                response.data?.notifications ||
                response.data?.data ||
                [];

            setNotifications(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Fetch notifications error:", err);
            setNotifications([]);
            setError(
                err.response?.data?.message ||
                "Failed to load notification data."
            );
        } finally {
            setLoading(false);
        }
    };

    const fetchApprovalRequests = async () => {
        try {
            setApprovalsLoading(true);
            setApprovalError("");
            const response = await axios.get(
                APPROVALS_API_URL,
                getAuthConfig()
            );
            const data = response.data?.requests || [];
            setApprovalRequests(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Fetch pending approvals error:", err);
            setApprovalRequests([]);
            setApprovalError(
                err.response?.data?.message ||
                "Failed to load pending approvals."
            );
        } finally {
            setApprovalsLoading(false);
        }
    };


    useEffect(() => {
        fetchNotifications();
        fetchApprovalRequests();
    }, []);

    const normalizedNotifications = useMemo(
        () =>
            notifications.map((item) => ({
                ...item,
                notificationId:
                    item.notificationId ||
                    item.notificationNumber ||
                    item._id ||
                    "-",
                title: item.title || item.notificationTitle || "-",
                channel: item.channel || "PUSH",
                userType: item.userType || "ALL_USERS",
                targetAudience:
                    item.targetAudience || item.audience || "-",
                sentOn: item.sentOn || item.sentAt || item.createdAt,
                sentTo: item.sentTo ?? item.recipientCount ?? 0,
                status: item.status || "SENT",
                openRate: item.openRate ?? "-",
                clickRate: item.clickRate ?? "-",
                territory: item.territory || "",
            })),
        [notifications]
    );

    const filteredNotifications = useMemo(() => {
        const value = search.toLowerCase().trim();

        return normalizedNotifications.filter((item) => {
            const matchesSearch =
                !value ||
                String(item.notificationId).toLowerCase().includes(value) ||
                String(item.title).toLowerCase().includes(value) ||
                String(item.userType).toLowerCase().includes(value) ||
                String(item.targetAudience).toLowerCase().includes(value);

            const matchesChannel =
                channel === "ALL" || item.channel === channel;

            const matchesUserType =
                userType === "ALL_USERS" || item.userType === userType;

            const matchesTerritory =
                territory === "ALL" ||
                !territory ||
                item.territory === territory;

            const matchesStatus =
                status === "ALL_STATUS" || item.status === status;

            const matchesAttention =
                attentionFilter === "FAILED"
                    ? item.status === "FAILED"
                    : attentionFilter === "SCHEDULED_ZERO_RECIPIENTS"
                        ? (item.status === "SCHEDULED" ||
                            item.scheduledAt ||
                            item.scheduledFor ||
                            item.scheduledOn) &&
                        Number(item.sentTo || 0) === 0
                        : true;

            const matchesCustomFilters = customFilters.every((rule) => {
                const config = CUSTOM_FILTER_FIELDS[rule.field];
                if (!config || rule.value === "") return true;

                if (config.type === "text") {
                    const actual = String(item[rule.field] || "").toLowerCase();
                    const expected = String(rule.value).toLowerCase();
                    if (rule.operator === "contains") {
                        return actual.includes(expected);
                    }
                    return rule.operator === "notEquals"
                        ? actual !== expected
                        : actual === expected;
                }

                if (config.type === "number") {
                    const actual = Number(item[rule.field] || 0);
                    const expected = Number(rule.value);
                    if (!Number.isFinite(expected)) return false;
                    if (rule.operator === "greaterThan") return actual > expected;
                    if (rule.operator === "lessThan") return actual < expected;
                    return actual === expected;
                }

                if (config.type === "date") {
                    const actualDate = new Date(item.sentOn);
                    if (Number.isNaN(actualDate.getTime())) return false;
                    const actual = getDateKey(actualDate);
                    if (rule.operator === "before") return actual < rule.value;
                    if (rule.operator === "after") return actual > rule.value;
                    return actual === rule.value;
                }

                return rule.operator === "notEquals"
                    ? item[rule.field] !== rule.value
                    : item[rule.field] === rule.value;
            });

            let matchesDate = true;
            if (dateRange) {
                const itemDate = new Date(item.sentOn);
                const selectedDate = new Date(dateRange);
                matchesDate =
                    !Number.isNaN(itemDate.getTime()) &&
                    !Number.isNaN(selectedDate.getTime()) &&
                    itemDate.toDateString() === selectedDate.toDateString();
            }

            return (
                matchesSearch &&
                matchesChannel &&
                matchesUserType &&
                matchesTerritory &&
                matchesStatus &&
                matchesAttention &&
                matchesCustomFilters &&
                matchesDate
            );
        });
    }, [
        normalizedNotifications,
        search,
        channel,
        userType,
        territory,
        status,
        dateRange,
        attentionFilter,
        customFilters,
    ]);

    const totalPages = Math.max(
        1,
        Math.ceil(filteredNotifications.length / rowsPerPage)
    );

    const paginatedNotifications = filteredNotifications.slice(
        (currentPage - 1) * rowsPerPage,
        currentPage * rowsPerPage
    );

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    const stats = useMemo(() => {
        const total = normalizedNotifications.length;

        const push = normalizedNotifications.filter(
            (x) => x.channel === "PUSH"
        ).length;

        const email = normalizedNotifications.filter(
            (x) => x.channel === "EMAIL"
        ).length;

        const sms = normalizedNotifications.filter(
            (x) => x.channel === "SMS"
        ).length;

        const sentTo = normalizedNotifications.reduce(
            (sum, item) => sum + Number(item.sentTo || 0),
            0
        );
        const sent = normalizedNotifications.filter(
            (item) => item.status === "SENT"
        ).length;
        const failed = normalizedNotifications.filter(
            (item) => item.status === "FAILED"
        ).length;

        return {
            total,
            push,
            email,
            sms,
            sentTo,
            sent,
            failed,
        };
    }, [normalizedNotifications]);

    const resetFilters = () => {
        setSearch("");
        setDateRange("");
        setChannel("ALL");
        setUserType("ALL_USERS");
        setTerritory("ALL");
        setStatus("ALL_STATUS");
        setAttentionFilter("");
        setCustomFilters([]);
        setCustomFilterDraft([]);
        setShowCustomFilters(false);
        setCustomFilterError("");
        setCurrentPage(1);
    };

    const createCustomFilterRule = () => ({
        id: `${Date.now()}-${Math.random()}`,
        field: "title",
        operator: CUSTOM_FILTER_FIELDS.title.operators[0].value,
        value: "",
    });

    const openCustomFilterPanel = () => {
        if (showCustomFilters) {
            setShowCustomFilters(false);
            return;
        }

        setCustomFilterDraft(
            customFilters.length
                ? customFilters.map((rule) => ({ ...rule }))
                : [createCustomFilterRule()]
        );
        setCustomFilterError("");
        setShowCustomFilters((visible) => !visible);
    };

    const updateCustomFilter = (id, updates) => {
        setCustomFilterDraft((rules) =>
            rules.map((rule) => rule.id === id ? { ...rule, ...updates } : rule)
        );
    };

    const applyCustomFilters = () => {
        const incompleteRule = customFilterDraft.some((rule) => {
            const config = CUSTOM_FILTER_FIELDS[rule.field];
            const emptyText =
                typeof rule.value === "string" && !rule.value.trim();
            const invalidNumber =
                config?.type === "number" &&
                (!Number.isFinite(Number(rule.value)) ||
                    Number(rule.value) < 0);

            return !config || emptyText || rule.value === null || invalidNumber;
        });
        if (incompleteRule) {
            setCustomFilterError("Complete each condition before applying it.");
            return;
        }

        setCustomFilters(customFilterDraft);
        setCustomFilterError("");
        setShowCustomFilters(false);
        setAttentionFilter("");
        setCurrentPage(1);
    };

    const clearCustomFilters = () => {
        setCustomFilters([]);
        setCustomFilterDraft([]);
        setCustomFilterError("");
        setCurrentPage(1);
    };

    const openNotificationList = (filter) => {
        setSearch("");
        setDateRange("");
        setChannel("ALL");
        setUserType("ALL_USERS");
        setTerritory("ALL");
        setStatus(filter === "FAILED" ? "FAILED" : "ALL_STATUS");
        setAttentionFilter(filter);
        setCustomFilters([]);
        setCustomFilterDraft([]);
        setShowCustomFilters(false);
        setCurrentPage(1);
        notificationListRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
        });
    };

    const attentionItems = useMemo(() => {
        const failed = normalizedNotifications.filter(
            (item) => item.status === "FAILED"
        ).length;
        const scheduledWithoutRecipients = normalizedNotifications.filter(
            (item) =>
                (item.status === "SCHEDULED" ||
                    item.scheduledAt ||
                    item.scheduledFor ||
                    item.scheduledOn) &&
                Number(item.sentTo || 0) === 0
        ).length;
        const pendingApprovals = approvalRequests.filter(
            (request) => request.status?.toLowerCase() === "pending"
        ).length;

        return [
            {
                key: "FAILED",
                label: "Failed deliveries",
                value: failed,
                action: () => openNotificationList("FAILED"),
            },
            {
                key: "SCHEDULED_ZERO_RECIPIENTS",
                label: "Scheduled messages with zero recipients",
                value: scheduledWithoutRecipients,
                action: () => openNotificationList("SCHEDULED_ZERO_RECIPIENTS"),
            },
            {
                key: "PENDING_APPROVALS",
                label: "Pending approvals",
                value: pendingApprovals,
                action: () => navigate("/approval-workflow?status=Pending"),
                loading: approvalsLoading,
                error: approvalError,
            },
        ];
    }, [
        normalizedNotifications,
        approvalRequests,
        approvalsLoading,
        approvalError,
        navigate,
    ]);

    const trendDateError = useMemo(() => {
        if (trendRange !== "Custom Range") return "";
        const startDate = parseDateInput(trendStartDate);
        const endDate = parseDateInput(trendEndDate);
        if (!startDate || !endDate) return "Choose both start and end dates.";
        if (startDate > endDate) {
            return "Start date must be on or before the end date.";
        }
        return "";
    }, [trendRange, trendStartDate, trendEndDate]);

    const trendData = useMemo(() => {
        let startDate;
        let endDate;
        if (trendRange === "Custom Range") {
            startDate = parseDateInput(trendStartDate);
            endDate = parseDateInput(trendEndDate);
            if (!startDate || !endDate || startDate > endDate) return [];
        } else {
            const days = trendRange === "This Month"
                ? 30
                : trendRange === "Last 3 Months"
                    ? 90
                    : 7;
            endDate = new Date();
            endDate.setHours(0, 0, 0, 0);
            startDate = new Date(endDate);
            startDate.setDate(startDate.getDate() - days + 1);
        }

        const days =
            Math.floor((endDate - startDate) / (24 * 60 * 60 * 1000)) + 1;
        const dailyCounts = new Map();

        for (let offset = 0; offset < days; offset += 1) {
            const date = new Date(startDate);
            date.setDate(startDate.getDate() + offset);
            dailyCounts.set(getDateKey(date), {
                date: getDateKey(date),
                label: date.toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                }),
                PUSH: 0,
                EMAIL: 0,
                SMS: 0,
            });
        }

        normalizedNotifications.forEach((item) => {
            if (item.status !== "SENT" || !item.sentOn) return;
            const sentDate = new Date(item.sentOn);
            const point = dailyCounts.get(getDateKey(sentDate));
            if (point && point[item.channel] !== undefined) {
                point[item.channel] += 1;
            }
        });

        return Array.from(dailyCounts.values());
    }, [
        normalizedNotifications,
        trendRange,
        trendStartDate,
        trendEndDate,
    ]);

    const maxTrendValue = Math.max(
        1,
        ...trendData.map((item) => item.PUSH + item.EMAIL + item.SMS)
    );
    const trendTickInterval = Math.max(
        0,
        Math.ceil(trendData.length / 7) - 1
    );

    const openAddModal = () => {
        setEditingNotification(null);
        setForm(emptyNotification);
        setShowAddModal(true);
    };

    const openEditModal = (notification) => {
        setEditingNotification(notification);
        setForm({
            title: notification.title || "",
            channel: notification.channel || "PUSH",
            userType: notification.userType || "ALL_USERS",
            message: notification.message || "",
            territory: notification.territory || "",
            status: notification.status || "SENT",
        });
        setShowAddModal(true);
    };

    const saveNotification = async (e) => {
        e.preventDefault();

        try {
            if (editingNotification?._id) {
                await axios.put(
                    `${API_BASE_URL}/notifications/${editingNotification._id}`,
                    form,
                    getAuthConfig()
                );
                alert("Notification updated successfully");
            } else {
                await axios.post(
                    `${API_BASE_URL}/notifications`,
                    form,
                    getAuthConfig()
                );
                alert("Notification created successfully");
            }

            setShowAddModal(false);
            setEditingNotification(null);
            setForm(emptyNotification);
            fetchNotifications();
            window.dispatchEvent(new Event("notifications:updated"));
        } catch (err) {
            console.error("Save notification error:", err);
            if (err.response?.data?.notification) {
                fetchNotifications();
                window.dispatchEvent(new Event("notifications:updated"));
            }
            alert(
                err.response?.data?.message ||
                "Failed to save notification"
            );
        }
    };

    const deleteNotification = async (item) => {
        if (!item?._id) return;

        if (!window.confirm("Delete this notification?")) return;

        try {
            await axios.delete(
                `${API_BASE_URL}/notifications/${item._id}`,
                getAuthConfig()
            );
            fetchNotifications();
        } catch (err) {
            console.error("Delete notification error:", err);
            alert(
                err.response?.data?.message ||
                "Failed to delete notification"
            );
        }
    };

    const viewNotification = (item) => {
        setSelectedNotification(item);
        setShowViewModal(true);
    };

    const exportNotifications = () => {
        if (!filteredNotifications.length) {
            alert("No notification data available to export.");
            return;
        }

        const headers = [
            "Notification ID",
            "Title",
            "Channel",
            "User Type",
            "Sent On",
            "Sent To",
            "Status",
            "Open Rate",
            "Click Rate",
        ];

        const rows = filteredNotifications.map((item) => [
            item.notificationId,
            item.title,
            channelLabel(item.channel),
            userTypeLabel(item.userType),
            formatDateTime(item.sentOn),
            item.sentTo,
            statusLabel(item.status),
            item.openRate,
            item.clickRate,
        ]);

        const csv = [headers, ...rows]
            .map((row) =>
                row
                    .map(
                        (cell) =>
                            `"${String(cell ?? "").replace(/"/g, '""')}"`
                    )
                    .join(",")
            )
            .join("\n");

        const blob = new Blob([csv], {
            type: "text/csv;charset=utf-8;",
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "notification-report.csv";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const channelData = [
        { label: "Push", value: stats.push, className: "push" },
        { label: "Email", value: stats.email, className: "email" },
        { label: "SMS", value: stats.sms, className: "sms" },
    ];

    const channelTotal = channelData.reduce(
        (sum, item) => sum + item.value,
        0
    );

    const getPercent = (value, total) =>
        total ? ((value / total) * 100).toFixed(1) : "0.0";
    const channelDonutBackground = channelTotal
        ? `conic-gradient(
            #2563eb 0 ${(stats.push / channelTotal) * 100}%,
            #16a34a ${(stats.push / channelTotal) * 100}% ${((stats.push + stats.email) / channelTotal) * 100}%,
            #f59e0b ${((stats.push + stats.email) / channelTotal) * 100}% 100%
        )`
        : "#e9edf5";

    return (
        <div className="notification-management-page">
            {/* PAGE HEADER */}
            <div className="notification-page-header">
                <div>
                    <h1>Notification Management</h1>

                    <div className="notification-breadcrumb">
                        <span>Dashboard</span>
                        <span>›</span>
                        <span>Notification Management</span>
                        <span>›</span>
                        <span>Overview</span>
                    </div>
                </div>

                <div className="notification-header-actions">
                    <div className="notification-dropdown-wrap">
                        <button
                            className="notification-outline-btn"
                            onClick={() =>
                                setShowReportMenu((prev) => !prev)
                            }
                        >
                            <Download size={15} />
                            Notification Reports
                            <ChevronDown size={14} />
                        </button>

                        {showReportMenu && (
                            <div className="notification-dropdown-menu">
                                <button onClick={exportNotifications}>
                                    Export Notification Report
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="notification-dropdown-wrap">
                        <button
                            className="notification-primary-btn"
                            onClick={openAddModal}
                        >
                            <Plus size={17} />
                            Create Notification
                        </button>
                    </div>
                </div>

            </div>

            <section className="notification-panel needs-attention-panel">
                <div className="notification-panel-header">
                    <div>
                        <h3>Needs Attention</h3>
                        <p>Only items that need follow-up are shown.</p>
                    </div>
                    <button
                        type="button"
                        className="notification-refresh-btn"
                        onClick={() => {
                            fetchNotifications();
                            fetchApprovalRequests();
                        }}
                        disabled={loading || approvalsLoading}
                        aria-label="Refresh notification and approval data"
                    >
                        <RefreshCw size={15} />
                        Refresh
                    </button>
                </div>

                <div className="notification-attention-grid">
                    {attentionItems
                        .filter((item) => item.loading || item.error || item.value > 0)
                        .map((item) => (
                            <button
                                type="button"
                                className="notification-attention-item"
                                key={item.key}
                                onClick={item.action}
                                disabled={item.loading || Boolean(item.error)}
                            >
                                <span>{item.label}</span>
                                <strong>
                                    {item.loading
                                        ? "…"
                                        : item.error
                                            ? "—"
                                            : formatNumber(item.value)}
                                </strong>
                                {item.error && <small>{item.error}</small>}
                            </button>
                        ))}
                    {!attentionItems.some(
                        (item) => item.loading || item.error || item.value > 0
                    ) && (
                        <p className="notification-no-attention">
                            No items need attention.
                        </p>
                    )}
                </div>
            </section>

            {/* STATS */}
            <div className="notification-stats-grid">
                <StatCard
                    icon={<Send size={21} />}
                    iconClass="blue"
                    title="Notifications"
                    value={formatNumber(stats.total)}
                    subtitle="Total notification records"
                />

                <StatCard
                    icon={<CheckCircle2 size={21} />}
                    iconClass="purple"
                    title="Delivered"
                    value={formatNumber(stats.sent)}
                    subtitle="Successfully sent"
                />

                <StatCard
                    icon={<Mail size={21} />}
                    iconClass="red"
                    title="Failed"
                    value={formatNumber(stats.failed)}
                    subtitle="Failed deliveries"
                />

                <StatCard
                    icon={<MessageSquare size={21} />}
                    iconClass="orange"
                    title="Recipients"
                    value={formatNumber(stats.sentTo)}
                    subtitle="Total recipients reached"
                />
            </div>

            {/* FILTERS */}
            <div className="notification-filter-section">
                <div className="notification-filter-grid">
                    <div className="notification-filter-field">
                        <label htmlFor="notification-date-filter">Date Range</label>
                        <div className="notification-input-icon">
                            <input
                                id="notification-date-filter"
                                type="date"
                                value={dateRange}
                                onChange={(e) => {
                                    setDateRange(e.target.value);
                                    setAttentionFilter("");
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                    </div>

                    <div className="notification-filter-field">
                        <label htmlFor="notification-channel-filter">Channel</label>
                        <select
                            id="notification-channel-filter"
                            value={channel}
                            onChange={(e) => {
                                setChannel(e.target.value);
                                setAttentionFilter("");
                                setCurrentPage(1);
                            }}
                        >
                            <option value="ALL">All Channels</option>
                            <option value="PUSH">Push</option>
                            <option value="EMAIL">Email</option>
                            <option value="SMS">SMS</option>
                        </select>
                    </div>

                    <div className="notification-filter-field">
                        <label htmlFor="notification-user-type-filter">User Type</label>
                        <select
                            id="notification-user-type-filter"
                            value={userType}
                            onChange={(e) => {
                                setUserType(e.target.value);
                                setAttentionFilter("");
                                setCurrentPage(1);
                            }}
                        >
                            <option value="ALL_USERS">All User Types</option>
                            <option value="SUPER_ADMIN">Admin</option>
                            <option value="DEALERS">Dealers</option>
                            <option value="PAINTERS">Painters</option>
                            <option value="SALES_EXECUTIVES">Sales Executives</option>
                            <option value="REFERRERS">Referrers</option>
                            <option value="STORE_STAFF">Store Staff</option>
                            <option value="SUBSCRIBERS">Subscribers</option>
                        </select>
                    </div>

                    <div className="notification-filter-field">
                        <label htmlFor="notification-territory-filter">Territory</label>
                        <select
                            id="notification-territory-filter"
                            value={territory}
                            onChange={(e) => {
                                setTerritory(e.target.value);
                                setAttentionFilter("");
                                setCurrentPage(1);
                            }}
                        >
                            <option value="ALL">All Territories</option>
                            <option value="North">North</option>
                            <option value="South">South</option>
                            <option value="East">East</option>
                            <option value="West">West</option>
                        </select>
                    </div>

                    <div className="notification-filter-field">
                        <label htmlFor="notification-status-filter">Status</label>
                        <select
                            id="notification-status-filter"
                            value={status}
                            onChange={(e) => {
                                setStatus(e.target.value);
                                setAttentionFilter("");
                                setCurrentPage(1);
                            }}
                        >
                            <option value="ALL_STATUS">All Status</option>
                            <option value="SENT">Sent</option>
                            <option value="PENDING">Pending</option>
                            <option value="FAILED">Failed</option>
                            <option value="DRAFT">Draft</option>
                            <option value="SCHEDULED">Scheduled</option>
                        </select>
                    </div>

                    <div className="notification-filter-buttons">
                        <button
                            className="notification-reset-btn"
                            type="button"
                            onClick={resetFilters}
                            title="Reset"
                        >
                            <RefreshCw size={15} />
                        </button>
                    </div>
                </div>
                <div className="notification-custom-filter-toolbar">
                    <button
                        type="button"
                        className="notification-custom-filter-toggle"
                        aria-expanded={showCustomFilters}
                        onClick={openCustomFilterPanel}
                    >
                        <Filter size={15} />
                        Custom Filter
                        {customFilters.length > 0 && (
                            <span>{customFilters.length}</span>
                        )}
                    </button>
                    {customFilters.length > 0 && (
                        <button
                            type="button"
                            className="notification-custom-filter-clear"
                            onClick={clearCustomFilters}
                        >
                            Clear custom filters
                        </button>
                    )}
                </div>

                {showCustomFilters && (
                    <div className="notification-custom-filter-builder">
                        <div className="notification-custom-filter-heading">
                            <div>
                                <h4>Custom filter conditions</h4>
                                <p>Every condition must match.</p>
                            </div>
                            <button
                                type="button"
                                className="notification-custom-filter-add"
                                onClick={() =>
                                    setCustomFilterDraft((rules) => [
                                        ...rules,
                                        createCustomFilterRule(),
                                    ])
                                }
                            >
                                <Plus size={14} />
                                Add condition
                            </button>
                        </div>

                        {customFilterDraft.length === 0 ? (
                            <p className="notification-custom-filter-empty">
                                No conditions. Add one or apply to clear the active custom filters.
                            </p>
                        ) : (
                            <div className="notification-custom-filter-rules">
                                {customFilterDraft.map((rule) => {
                                    const fieldConfig =
                                        CUSTOM_FILTER_FIELDS[rule.field];
                                    return (
                                        <div
                                            className="notification-custom-filter-rule"
                                            key={rule.id}
                                        >
                                            <select
                                                aria-label="Custom filter field"
                                                value={rule.field}
                                                onChange={(e) => {
                                                    const nextField =
                                                        e.target.value;
                                                    const nextConfig =
                                                        CUSTOM_FILTER_FIELDS[nextField];
                                                    updateCustomFilter(rule.id, {
                                                        field: nextField,
                                                        operator:
                                                            nextConfig.operators[0].value,
                                                        value: "",
                                                    });
                                                    setCustomFilterError("");
                                                }}
                                            >
                                                {Object.entries(
                                                    CUSTOM_FILTER_FIELDS
                                                ).map(([value, field]) => (
                                                    <option
                                                        key={value}
                                                        value={value}
                                                    >
                                                        {field.label}
                                                    </option>
                                                ))}
                                            </select>

                                            <select
                                                aria-label="Custom filter operator"
                                                value={rule.operator}
                                                onChange={(e) => {
                                                    updateCustomFilter(
                                                        rule.id,
                                                        { operator: e.target.value }
                                                    );
                                                    setCustomFilterError("");
                                                }}
                                            >
                                                {fieldConfig.operators.map(
                                                    (operator) => (
                                                        <option
                                                            key={operator.value}
                                                            value={operator.value}
                                                        >
                                                            {operator.label}
                                                        </option>
                                                    )
                                                )}
                                            </select>

                                            {fieldConfig.type === "select" ? (
                                                <select
                                                    aria-label={`Custom filter value for ${fieldConfig.label}`}
                                                    value={rule.value}
                                                    onChange={(e) => {
                                                        updateCustomFilter(
                                                            rule.id,
                                                            { value: e.target.value }
                                                        );
                                                        setCustomFilterError("");
                                                    }}
                                                >
                                                    <option value="">
                                                        Choose {fieldConfig.label.toLowerCase()}
                                                    </option>
                                                    {fieldConfig.options.map(
                                                        ([value, label]) => (
                                                            <option
                                                                key={value}
                                                                value={value}
                                                            >
                                                                {label}
                                                            </option>
                                                        )
                                                    )}
                                                </select>
                                            ) : (
                                                <input
                                                    aria-label={`Custom filter value for ${fieldConfig.label}`}
                                                    type={fieldConfig.type}
                                                    min={
                                                        fieldConfig.type === "number"
                                                            ? "0"
                                                            : undefined
                                                    }
                                                    value={rule.value}
                                                    onChange={(e) => {
                                                        updateCustomFilter(
                                                            rule.id,
                                                            { value: e.target.value }
                                                        );
                                                        setCustomFilterError("");
                                                    }}
                                                    placeholder={`Enter ${fieldConfig.label.toLowerCase()}`}
                                                />
                                            )}

                                            <button
                                                type="button"
                                                className="notification-custom-filter-remove"
                                                aria-label="Remove condition"
                                                onClick={() => {
                                                    setCustomFilterDraft(
                                                        (rules) =>
                                                            rules.filter(
                                                                (item) =>
                                                                    item.id !==
                                                                    rule.id
                                                            )
                                                    );
                                                    setCustomFilterError("");
                                                }}
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {customFilterError && (
                            <p className="notification-custom-filter-error">
                                {customFilterError}
                            </p>
                        )}

                        <div className="notification-custom-filter-actions">
                            <button
                                type="button"
                                className="notification-custom-filter-cancel"
                                onClick={() => setShowCustomFilters(false)}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="notification-custom-filter-apply"
                                onClick={applyCustomFilters}
                            >
                                Apply custom filters
                            </button>
                        </div>
                    </div>
                )}

            </div>

            {/* MAIN DASHBOARD GRID */}
            <div className="notification-main-dashboard-grid">

                {/* =====================================================
        NOTIFICATION OVERVIEW - BY CHANNEL
    ===================================================== */}

                <section className="notification-panel notification-channel-panel">

                    <div className="notification-panel-header">
                        <div>
                            <h3>Notification Overview (By Channel)</h3>
                        </div>
                    </div>

                    <div className="notification-donut-layout">

                        <div
                            className="notification-donut"
                            style={{
                                background: channelDonutBackground,
                            }}
                        >
                            <div>
                                <strong>
                                    {formatNumber(stats.total)}
                                </strong>

                                <span>Total</span>
                            </div>
                        </div>


                        <div className="notification-chart-legend">

                            {channelData.map((item) => (
                                <div
                                    className="notification-legend-row"
                                    key={item.label}
                                >

                                    <span
                                        className={`legend-dot ${item.className}`}
                                    />

                                    <span className="legend-label">
                                        {item.label}
                                    </span>

                                    <strong>
                                        {formatNumber(item.value)}
                                    </strong>

                                    <small>
                                        (
                                        {getPercent(
                                            item.value,
                                            channelTotal
                                        )}
                                        %)
                                    </small>

                                </div>
                            ))}

                        </div>

                    </div>

                </section>


                {/* =====================================================
        NOTIFICATION TREND
    ===================================================== */}

                <section className="notification-panel notification-trend-panel">

                    <div className="notification-panel-header">

                        <h3>Notification Trend</h3>

                        <select
                            aria-label="Notification trend range"
                            value={trendRange}
                            onChange={(e) => {
                                const nextRange = e.target.value;
                                setTrendRange(nextRange);
                                if (nextRange === "Custom Range") {
                                    const today = getDateKey(new Date());
                                    setTrendStartDate(today);
                                    setTrendEndDate(today);
                                }
                            }}
                        >
                            <option>This Week</option>
                            <option>This Month</option>
                            <option>Last 3 Months</option>
                            <option>Custom Range</option>
                        </select>

                    </div>

                    {trendRange === "Custom Range" && (
                        <div className="notification-trend-date-filter">
                            <label>
                                From
                                <input
                                    type="date"
                                    aria-label="Trend start date"
                                    value={trendStartDate}
                                    onChange={(e) =>
                                        setTrendStartDate(e.target.value)
                                    }
                                />
                            </label>
                            <label>
                                To
                                <input
                                    type="date"
                                    aria-label="Trend end date"
                                    value={trendEndDate}
                                    onChange={(e) =>
                                        setTrendEndDate(e.target.value)
                                    }
                                />
                            </label>
                        </div>
                    )}

                    <div className="notification-trend-legend">
                        <span>
                            <i className="trend-dot push" />
                            Push
                        </span>

                        <span>
                            <i className="trend-dot email" />
                            Email
                        </span>

                        <span>
                            <i className="trend-dot sms" />
                            SMS
                        </span>
                    </div>

                    <div className="notification-trend-chart">
                        {trendData.some(
                            (item) => item.PUSH + item.EMAIL + item.SMS > 0
                        ) ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart
                                    data={trendData}
                                    margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
                                >
                                    <CartesianGrid stroke="#edf0f5" vertical={false} />
                                    <XAxis
                                        dataKey="label"
                                        interval={trendTickInterval}
                                        tick={{ fontSize: 9, fill: "#7f899d" }}
                                        tickLine={false}
                                        axisLine={false}
                                    />
                                    <YAxis
                                        allowDecimals={false}
                                        domain={[0, maxTrendValue]}
                                        width={32}
                                        tick={{ fontSize: 9, fill: "#7f899d" }}
                                        tickLine={false}
                                        axisLine={false}
                                    />
                                    <Tooltip />
                                    <Line
                                        type="monotone"
                                        dataKey="PUSH"
                                        name="Push"
                                        stroke="#5138ee"
                                        strokeWidth={2}
                                        dot={
                                            trendData.length === 1
                                                ? { r: 3 }
                                                : false
                                        }
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="EMAIL"
                                        name="Email"
                                        stroke="#16a36d"
                                        strokeWidth={2}
                                        dot={
                                            trendData.length === 1
                                                ? { r: 3 }
                                                : false
                                        }
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="SMS"
                                        name="SMS"
                                        stroke="#f59e0b"
                                        strokeWidth={2}
                                        dot={
                                            trendData.length === 1
                                                ? { r: 3 }
                                                : false
                                        }
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="notification-chart-empty">
                                {trendDateError ||
                                    "No sent notifications in this period."}
                            </div>
                        )}
                    </div>

                </section>


                {/* =====================================================
        RECENT NOTIFICATIONS
        IMPORTANT:
        This is grid columns 1-3 only.
        It will NOT go below Quick Actions.
    ===================================================== */}

                <section
                    className="notification-panel recent-notifications-panel"
                    ref={notificationListRef}
                >


                    <div className="notification-panel-header">

                        <div>
                            <h3>Recent Notifications</h3>
                        </div>
                        <div className="notification-table-search">
                            <input
                                value={search}
                                onChange={(e) => {
                                    setSearch(e.target.value);
                                    setAttentionFilter("");
                                    setCurrentPage(1);
                                }}
                                placeholder="Search notifications..."
                            />
                            <Search size={15} />
                        </div>

                    </div>


                    {error && (
                        <div className="notification-inline-message">
                            {error}
                        </div>
                    )}


                    <div className="notification-table-wrapper">

                        <table className="notification-table">

                            <thead>

                                <tr>

                                    <th>
                                        Notification ID
                                    </th>

                                    <th>
                                        Title
                                    </th>

                                    <th>
                                        Channel
                                    </th>

                                    <th>
                                        User Type
                                    </th>

                                    <th>
                                        Sent On
                                    </th>

                                    <th>
                                        Sent To
                                    </th>

                                    <th>
                                        Status
                                    </th>

                                    <th>
                                        Open Rate
                                    </th>

                                    <th>
                                        Click Rate
                                    </th>

                                    <th>
                                        Actions
                                    </th>

                                </tr>

                            </thead>


                            <tbody>

                                {loading ? (

                                    <tr>

                                        <td
                                            colSpan="10"
                                            className="notification-empty"
                                        >
                                            Loading notification data...
                                        </td>

                                    </tr>

                                ) : paginatedNotifications.length === 0 ? (

                                    <tr>

                                        <td
                                            colSpan="10"
                                            className="notification-empty"
                                        >
                                            No notification data available
                                        </td>

                                    </tr>

                                ) : (

                                    paginatedNotifications.map(
                                        (item) => (

                                            <tr
                                                key={
                                                    item._id ||
                                                    item.notificationId
                                                }
                                            >

                                                <td>
                                                    {item.notificationId}
                                                </td>


                                                <td>
                                                    <strong>
                                                        {item.title}
                                                    </strong>
                                                </td>


                                                <td>

                                                    <span
                                                        className={`channel-badge ${String(
                                                            item.channel
                                                        ).toLowerCase()}`}
                                                    >
                                                        {channelLabel(
                                                            item.channel
                                                        )}
                                                    </span>

                                                </td>


                                                <td>
                                                    {userTypeLabel(
                                                        item.userType
                                                    )}
                                                </td>


                                                <td>
                                                    {formatDateTime(
                                                        item.sentOn
                                                    )}
                                                </td>


                                                <td>
                                                    {formatNumber(
                                                        item.sentTo
                                                    )}
                                                </td>


                                                <td>

                                                    <span
                                                        className={`notification-status-badge ${String(
                                                            item.status
                                                        ).toLowerCase()}`}
                                                    >
                                                        {statusLabel(
                                                            item.status
                                                        )}
                                                    </span>

                                                </td>


                                                <td>
                                                    {item.openRate}
                                                </td>


                                                <td>
                                                    {item.clickRate}
                                                </td>


                                                <td>

                                                    <div className="notification-action-buttons">

                                                        <button
                                                            type="button"
                                                            title="View"
                                                            onClick={() =>
                                                                viewNotification(
                                                                    item
                                                                )
                                                            }
                                                        >
                                                            <Eye size={15} />
                                                        </button>


                                                        <button
                                                            type="button"
                                                            title="Edit"
                                                            onClick={() =>
                                                                openEditModal(
                                                                    item
                                                                )
                                                            }
                                                        >
                                                            <Pencil size={15} />
                                                        </button>


                                                        <button className="notification-delete"
                                                            type="button"
                                                            title="Delete"
                                                            onClick={() =>
                                                                deleteNotification(
                                                                    item
                                                                )
                                                            }
                                                        >
                                                            <Trash2 size={15} />
                                                        </button>


                                                    </div>

                                                </td>

                                            </tr>

                                        )
                                    )

                                )}

                            </tbody>

                        </table>

                    </div>


                    {/* ================= TABLE FOOTER ================= */}

                    <div className="notification-table-footer">

                        <span>

                            Showing{" "}

                            {filteredNotifications.length
                                ? (currentPage - 1) *
                                rowsPerPage +
                                1
                                : 0}

                            {" "}to{" "}

                            {Math.min(
                                currentPage * rowsPerPage,
                                filteredNotifications.length
                            )}

                            {" "}of{" "}

                            {filteredNotifications.length}

                            {" "}entries

                        </span>


                        <div className="notification-pagination">

                            <button
                                type="button"
                                disabled={currentPage === 1}
                                onClick={() =>
                                    setCurrentPage((p) =>
                                        Math.max(1, p - 1)
                                    )
                                }
                            >
                                <ChevronLeft size={15} />
                            </button>


                            {Array.from(
                                {
                                    length: Math.min(
                                        totalPages,
                                        5
                                    ),
                                },
                                (_, index) => index + 1
                            ).map((page) => (

                                <button
                                    type="button"
                                    key={page}
                                    className={
                                        currentPage === page
                                            ? "active"
                                            : ""
                                    }
                                    onClick={() =>
                                        setCurrentPage(page)
                                    }
                                >
                                    {page}
                                </button>

                            ))}


                            <button
                                type="button"
                                disabled={
                                    currentPage === totalPages
                                }
                                onClick={() =>
                                    setCurrentPage((p) =>
                                        Math.min(
                                            totalPages,
                                            p + 1
                                        )
                                    )
                                }
                            >
                                <ChevronRight size={15} />
                            </button>
                        </div>

                    </div>

                </section>

            </div>

            {/* ADD / EDIT MODAL */}
            {showAddModal && (
                <div
                    className="notification-modal-overlay"
                    onClick={() => setShowAddModal(false)}
                >
                    <div
                        className="notification-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="notification-modal-header">
                            <div>
                                <h2>
                                    {editingNotification
                                        ? "Edit Notification"
                                        : "Create Notification"}
                                </h2>
                                <p>
                                    Send notifications through multiple
                                    channels
                                </p>
                            </div>

                            <button
                                onClick={() => setShowAddModal(false)}
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <form
                            onSubmit={saveNotification}
                            className="notification-form"
                        >
                            <div className="notification-form-grid">
                                <div className="notification-form-group">
                                    <label htmlFor="notification-title">Notification Title *</label>
                                    <input
                                        id="notification-title"
                                        value={form.title}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                title: e.target.value,
                                            })
                                        }
                                        placeholder="Enter notification title"
                                        required
                                    />
                                </div>

                                <div className="notification-form-group">
                                    <label htmlFor="notification-channel">Channel *</label>
                                    <select
                                        id="notification-channel"
                                        value={form.channel}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                channel: e.target.value,
                                            })
                                        }
                                    >
                                        <option value="PUSH">Push</option>
                                        <option value="EMAIL">Email</option>
                                        <option value="SMS">SMS</option>
                                    </select>
                                </div>

                                <div className="notification-form-group">
                                    <label htmlFor="notification-user-type">User Type *</label>
                                    <select
                                        id="notification-user-type"
                                        value={form.userType}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                userType: e.target.value,
                                            })
                                        }
                                    >
                                        <option value="ALL_USERS">
                                            All Users
                                        </option>
                                        <option value="SUPER_ADMIN">
                                            Admin
                                        </option>
                                        <option value="DEALERS">Dealers</option>
                                        <option value="PAINTERS">Painters</option>
                                        <option value="SALES_EXECUTIVES">
                                            Sales Executives
                                        </option>
                                        <option value="REFERRERS">
                                            Referrers
                                        </option>
                                        <option value="STORE_STAFF">
                                            Store Staff
                                        </option>
                                        <option value="SUBSCRIBERS">
                                            Subscribers
                                        </option>
                                    </select>
                                </div>

                                <div className="notification-form-group">
                                    <label htmlFor="notification-territory">Territory</label>
                                    <input
                                        id="notification-territory"
                                        value={form.territory}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                territory: e.target.value,
                                            })
                                        }
                                        placeholder="Enter territory"
                                    />
                                </div>

                                <p className="notification-delivery-hint full">
                                    Delivery status updates automatically: Push is marked Sent when published in-app, Email after the mail provider accepts it, and SMS stays Pending until an SMS provider is connected.
                                </p>

                                <div className="notification-form-group full">
                                    <label htmlFor="notification-message">Message *</label>
                                    <textarea
                                        id="notification-message"
                                        rows="5"
                                        value={form.message}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                message: e.target.value,
                                            })
                                        }
                                        placeholder="Enter notification message"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="notification-modal-footern">
                                <button
                                    type="button"
                                    className="notification-cancel-btn"
                                    onClick={() =>
                                        setShowAddModal(false)
                                    }
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="notification-primary-btn"
                                >
                                    <Send size={15} />
                                    {editingNotification
                                        ? "Save Changes"
                                        : "Create Notification"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* VIEW MODAL */}
            {showViewModal && selectedNotification && (
                <div
                    className="notification-modal-overlay"
                    onClick={() => setShowViewModal(false)}
                >
                    <div
                        className="notification-modal notification-view-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="notification-modal-header">
                            <div>
                                <h2>Notification Details</h2>
                                <p>Complete notification information</p>
                            </div>
                        </div>

                        <div className="notification-detail-grid">
                            <div>
                                <span>Notification ID</span>
                                <strong>
                                    {selectedNotification.notificationId}
                                </strong>
                            </div>

                            <div>
                                <span>Title</span>
                                <strong>
                                    {selectedNotification.title}
                                </strong>
                            </div>

                            <div>
                                <span>Channel</span>
                                <strong>
                                    {channelLabel(
                                        selectedNotification.channel
                                    )}
                                </strong>
                            </div>

                            <div>
                                <span>User Type</span>
                                <strong>
                                    {userTypeLabel(
                                        selectedNotification.userType
                                    )}
                                </strong>
                            </div>

                            <div>
                                <span>Target Audience</span>
                                <strong>
                                    {selectedNotification.targetAudience}
                                </strong>
                            </div>

                            <div>
                                <span>Sent On</span>
                                <strong>
                                    {formatDateTime(
                                        selectedNotification.sentOn
                                    )}
                                </strong>
                            </div>

                            <div>
                                <span>Sent To</span>
                                <strong>
                                    {formatNumber(
                                        selectedNotification.sentTo
                                    )}
                                </strong>
                            </div>

                            <div>
                                <span>Status</span>
                                <strong>
                                    {statusLabel(
                                        selectedNotification.status
                                    )}
                                </strong>
                            </div>

                            <div>
                                <span>Open Rate</span>
                                <strong>
                                    {selectedNotification.openRate}
                                </strong>
                            </div>

                            <div>
                                <span>Click Rate</span>
                                <strong>
                                    {selectedNotification.clickRate}
                                </strong>
                            </div>

                            <div className="full">
                                <span>Message</span>
                                <strong>
                                    {selectedNotification.message || "-"}
                                </strong>
                            </div>
                        </div>

                        <div className="notification-modal-footern">
                            <button
                                className="notification-cancel-btn"
                                onClick={() =>
                                    setShowViewModal(false)
                                }
                            >
                                Close
                            </button>

                            <button
                                className="notification-primary-btn"
                                onClick={() => {
                                    setShowViewModal(false);
                                    openEditModal(selectedNotification);
                                }}
                            >
                                <Pencil size={15} />
                                Edit Notification
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default NotificationManagement;