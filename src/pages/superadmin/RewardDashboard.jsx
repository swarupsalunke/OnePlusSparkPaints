import React, { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
    Search,
    Filter,
    Eye,
    Pencil,
    Plus,
    Wallet,
    Coins,
    Banknote,
    Gift,
    Clock,
    Hourglass,
    CalendarDays,
    X,
    Save,
    ArrowUpCircle,
    ArrowDownCircle,
    Download,
    Trash2,
    ChevronRight,
    ChevronLeft,
    RotateCcw,
} from "lucide-react";

import "../../css/superadmin/rewardDashboard.css";

const API_BASE_URL = import.meta.env.VITE_API_URL || "https://oneplussparkpaintsserver.onrender.com";

const RewardDashboard = () => {
    const [loading, setLoading] = useState(false);
    const [dashboardError, setDashboardError] = useState("");
    const transactionsTableRef = useRef(null);

    const [dashboardData, setDashboardData] = useState({
        summary: {
            totalPoints: 0,
            totalCash: 0,
            lifetimeEarnings: 0,
            redeemedAmount: 0,
            pendingRewards: 0,
            pointsIssued: 0,
            cashIssued: 0,
        },
        wallets: [],
        transactions: [],
    });

    const [search, setSearch] = useState("");
    const [userType, setUserType] = useState("All");
    const [selectedUser, setSelectedUser] = useState("All Users");
    const [territory, setTerritory] = useState("All Territories");
    const [status, setStatus] = useState("All Status");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");

    const [activeTab, setActiveTab] = useState("points");

    const [viewTransaction, setViewTransaction] = useState(null);
    const [editTransaction, setEditTransaction] = useState(null);

    const [showAddPointsModal, setShowAddPointsModal] = useState(false);
    const [showCashRewardModal, setShowCashRewardModal] = useState(false);
    const [walletTab, setWalletTab] = useState("DEALER");
    const [showWalletsModal, setShowWalletsModal] = useState(false);
    const [showRedemptionsModal, setShowRedemptionsModal] = useState(false);

    const [rewardUsers, setRewardUsers] = useState([]);
    const [usersLoading, setUsersLoading] = useState(false);
    const [redemptionRequests, setRedemptionRequests] = useState([]);
    const [redemptionsLoading, setRedemptionsLoading] = useState(false);
    const [redemptionSaving, setRedemptionSaving] = useState(false);
    const [redemptionsError, setRedemptionsError] = useState("");

    const [scanRewardProducts, setScanRewardProducts] = useState([]);
    const [productScanRewards, setProductScanRewards] = useState([]);
    const [scanRewardLoading, setScanRewardLoading] = useState(false);
    const [scanRewardSaving, setScanRewardSaving] = useState(false);
    const [scanRewardError, setScanRewardError] = useState("");
    const [editingScanRewardId, setEditingScanRewardId] = useState(null);
    const [scanRewardForm, setScanRewardForm] = useState({
        productId: "",
        cashbackAmount: "",
    });

    const [addPointsUserType, setAddPointsUserType] = useState("DEALER");
    const [addCashUserType, setAddCashUserType] = useState("DEALER");

    const [currentPage, setCurrentPage] = useState(1);
    const TRANSACTIONS_PER_PAGE = 10;

    /* ========================= FETCH DASHBOARD ========================= */

    const fetchDashboard = async () => {
        try {
            setLoading(true);
            setDashboardError("");

            const response = await axios.get(`${API_BASE_URL}/api/rewards/dashboard`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });

            if (!response.data?.success) {
                throw new Error(response.data?.message || "Failed to fetch reward dashboard");
            }

            setDashboardData({
                summary: response.data.summary || {},
                wallets: response.data.wallets || [],
                transactions: response.data.transactions || [],
            });
        } catch (error) {
            console.error("Reward dashboard error:", error.response?.data || error.message);
            setDashboardError(error.response?.data?.message || error.message || "Failed to load rewards");
        } finally {
            setLoading(false);
        }
    };

    const fetchRewardUsers = async () => {
        try {
            setUsersLoading(true);

            const token = localStorage.getItem("token");

            const response = await axios.get(
                `${API_BASE_URL}/api/users`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (response.data?.success) {
                setRewardUsers(response.data.users || []);
            }
        } catch (error) {
            console.error(
                "Reward users fetch error:",
                error.response?.data || error.message
            );
        } finally {
            setUsersLoading(false);
        }
    };

    const fetchProductScanRewards = async () => {
        try {
            setScanRewardLoading(true);
            setScanRewardError("");

            const token = localStorage.getItem("token");
            const config = {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            };
            const [productsResponse, rewardsResponse] = await Promise.all([
                axios.get(`${API_BASE_URL}/api/products`, config),
                axios.get(`${API_BASE_URL}/api/rewards/product-scan`, config),
            ]);

            if (!productsResponse.data?.success || !rewardsResponse.data?.success) {
                throw new Error("The product scan reward data could not be loaded");
            }

            setScanRewardProducts(productsResponse.data.products || []);
            setProductScanRewards(rewardsResponse.data.rewards || []);
        } catch (error) {
            console.error(
                "Product scan rewards fetch error:",
                error.response?.data || error.message
            );
            setScanRewardError(
                error.response?.data?.message || error.message || "Failed to load product scan rewards"
            );
        } finally {
            setScanRewardLoading(false);
        }
    };

    const fetchRedemptionRequests = async () => {
        try {
            setRedemptionsLoading(true);
            setRedemptionsError("");
            const token = localStorage.getItem("token");
            const response = await axios.get(`${API_BASE_URL}/api/rewards/redemptions`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            if (!response.data?.success) {
                throw new Error(response.data?.message || "Failed to load redemption requests");
            }

            setRedemptionRequests(response.data.requests || []);
        } catch (error) {
            console.error(
                "Reward redemption requests fetch error:",
                error.response?.data || error.message
            );
            setRedemptionsError(
                error.response?.data?.message || error.message || "Failed to load redemption requests"
            );
        } finally {
            setRedemptionsLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboard();
        fetchRewardUsers();
        fetchProductScanRewards();
        fetchRedemptionRequests();
    }, []);

    /* ========================= HELPERS ========================= */

    const formatNumber = (value) => Number(value || 0).toLocaleString("en-IN");

    const formatCurrency = (value) => `₹ ${Number(value || 0).toLocaleString("en-IN")}`;

    const formatDate = (date) => {
        if (!date) return "-";
        return new Date(date).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    };

    const getUserName = (transaction) =>
        transaction?.user?.name || transaction?.user?.fullName || "Unknown User";

    /* ========================= FILTER OPTIONS ========================= */

    const filterUsers = useMemo(() => {
        if (userType === "All") return rewardUsers;
        return rewardUsers.filter((user) => user.role === userType);
    }, [rewardUsers, userType]);

    /* ========================= FILTER TRANSACTIONS ========================= */

    const filteredTransactions = useMemo(() => {
        return dashboardData.transactions.filter((item) => {
            const name = getUserName(item).toLowerCase();
            const mobile = item.user?.mobile?.toLowerCase() || "";
            const email = item.user?.email?.toLowerCase() || "";
            const reference = item.reference?.toLowerCase() || "";
            const searchValue = search.toLowerCase().trim();

            const matchesSearch =
                !searchValue ||
                name.includes(searchValue) ||
                mobile.includes(searchValue) ||
                email.includes(searchValue) ||
                reference.includes(searchValue);

            const matchesUserType = userType === "All" || item.userType === userType;
            const matchesUser = selectedUser === "All Users" || item.user?._id === selectedUser;
            const matchesStatus = status === "All Status" || item.status === status;
            const matchesTab =
                activeTab === "points"
                    ? item.rewardType === "POINTS"
                    : activeTab === "cash"
                        ? item.rewardType === "CASH"
                        : item.transactionType === "DEDUCT" || item.transactionType === "REVERSE";

            let matchesDate = true;

            if (fromDate) {
                matchesDate = matchesDate && new Date(item.createdAt) >= new Date(`${fromDate}T00:00:00`);
            }

            if (toDate) {
                matchesDate = matchesDate && new Date(item.createdAt) <= new Date(`${toDate}T23:59:59`);
            }

            // Territory filter — works automatically if backend provides it
            const matchesTerritory =
                territory === "All Territories" ||
                item.territory === territory ||
                item.user?.territory === territory;

            return (
                matchesSearch &&
                matchesUserType &&
                matchesUser &&
                matchesStatus &&
                matchesTab &&
                matchesDate &&
                matchesTerritory
            );
        });
    }, [dashboardData.transactions, search, userType, selectedUser, status, territory, fromDate, toDate, activeTab]);

    const totalPages = Math.ceil(
        filteredTransactions.length / TRANSACTIONS_PER_PAGE
    );

    const startIndex =
        (currentPage - 1) * TRANSACTIONS_PER_PAGE;

    const currentTransactions = filteredTransactions.slice(
        startIndex,
        startIndex + TRANSACTIONS_PER_PAGE
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [search, userType, selectedUser, territory, status, fromDate, toDate, activeTab]);

    useEffect(() => {
        if (totalPages === 0) {
            setCurrentPage(1);
        } else if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    const thisMonthTransactions = useMemo(() => {
        const now = new Date();
        return dashboardData.transactions.filter((transaction) => {
            const createdAt = new Date(transaction.createdAt);
            return (
                createdAt.getFullYear() === now.getFullYear() &&
                createdAt.getMonth() === now.getMonth()
            );
        });
    }, [dashboardData.transactions]);

    /* ========================= RESET ========================= */
    const handleReset = () => {
        setSearch("");
        setUserType("All");
        setSelectedUser("All Users");
        setTerritory("All Territories");
        setStatus("All Status");
        setFromDate("");
        setToDate("");
        setActiveTab("points");
        setCurrentPage(1);
    };

    /* ========================= TOP EARNERS / REDEEMERS ========================= */

    const topEarners = useMemo(() => {
        const map = {};

        thisMonthTransactions.forEach((item) => {
            if (!item.user?._id) return;

            const id = item.user._id;

            if (!map[id]) {
                map[id] = { id, name: getUserName(item), points: 0 };
            }

            if (
                item.rewardType === "POINTS" &&
                item.transactionType === "ADD" &&
                ["COMPLETED", "RELEASED"].includes(item.status)
            ) {
                map[id].points += Number(item.points || 0);
            }
        });

        return Object.values(map).sort((a, b) => b.points - a.points).slice(0, 3);
    }, [thisMonthTransactions]);

    const topRedeemers = useMemo(() => {
        const map = {};

        thisMonthTransactions.forEach((item) => {
            if (!item.user?._id) return;

            const id = item.user._id;

            if (!map[id]) {
                map[id] = { id, name: getUserName(item), points: 0 };
            }

            if (
                item.rewardType === "POINTS" &&
                item.transactionType === "DEDUCT" &&
                item.status === "COMPLETED"
            ) {
                map[id].points += Number(item.points || 0);
            }
        });

        return Object.values(map).sort((a, b) => b.points - a.points).slice(0, 3);
    }, [thisMonthTransactions]);

    /* ========================= SUMMARY ========================= */

    const summary = dashboardData.summary || {};

    const totalPoints = Number(summary.totalPoints || 0);
    const pointsIssued = Number(summary.pointsIssued || 0);

    const totalCash = Number(summary.totalCash || 0);
    const cashIssued = Number(summary.cashIssued || 0);

    const pointsRedeemed = Number(summary.pointsRedeemed || 0);
    const cashRedeemed = Number(summary.cashRedeemed || 0);

    const pointsIssuedPercentage =
        pointsIssued + pointsRedeemed > 0
            ? Math.round((pointsIssued / (pointsIssued + pointsRedeemed)) * 100)
            : 0;
    const pointsRedeemedPercentage = 100 - pointsIssuedPercentage;

    const cashIssuedPercentage =
        cashIssued + cashRedeemed > 0
            ? Math.round((cashIssued / (cashIssued + cashRedeemed)) * 100)
            : 0;
    const cashRedeemedPercentage = 100 - cashIssuedPercentage;
    const walletUsers = dashboardData.wallets.filter((wallet) => wallet.userType === walletTab);
    const selectedWalletTotals = walletUsers.reduce(
        (totals, wallet) => ({
            points: totals.points + Number(wallet.currentPoints || 0),
            cash: totals.cash + Number(wallet.currentCashBalance || 0),
        }),
        { points: 0, cash: 0 }
    );
    const pendingRedemptionCount = redemptionRequests.filter((request) =>
        ["PENDING", "UNDER_VERIFICATION"].includes(request.status)
    ).length;

    const handleApplyFilters = () => {
        setCurrentPage(1);
        fetchDashboard();
    };

    const focusTransactions = (nextTab, nextStatus = "All Status") => {
        setSearch("");
        setUserType("All");
        setSelectedUser("All Users");
        setTerritory("All Territories");
        setFromDate("");
        setToDate("");
        setActiveTab(nextTab);
        setStatus(nextStatus);
        setCurrentPage(1);
        window.setTimeout(() => {
            transactionsTableRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "start",
            });
        }, 0);
    };

    const handleExportReport = () => {
        const columns = [
            "Transaction ID",
            "Date",
            "User",
            "User Type",
            "Reward Type",
            "Transaction Type",
            "Points",
            "Cash Amount",
            "Status",
            "Reference",
            "Remarks",
        ];
        const csvValue = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
        const rows = [
            columns,
            ...filteredTransactions.map((item) => [
                item.transactionId || item.txnId || item._id,
                item.createdAt ? new Date(item.createdAt).toISOString() : "",
                getUserName(item),
                item.userType,
                item.rewardType,
                item.transactionType,
                item.points,
                item.cashAmount,
                item.status,
                item.reference,
                item.description,
            ]),
        ];
        const blob = new Blob(
            [`\uFEFF${rows.map((row) => row.map(csvValue).join(",")).join("\r\n")}`],
            { type: "text/csv;charset=utf-8;" }
        );
        const downloadUrl = URL.createObjectURL(blob);
        const downloadLink = document.createElement("a");
        downloadLink.href = downloadUrl;
        downloadLink.download = "reward-transactions.csv";
        downloadLink.click();
        window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    };

    const handleRedemptionAction = async (request, action) => {
        const actionMessages = {
            APPROVE: "Approve this redemption request?",
            REJECT: "Reject this redemption request?",
            PROCESS: "Mark this request as processed? The requested amount will be deducted from the user's wallet.",
            COMPLETE: "Mark this processed request as completed?",
        };
        if (!window.confirm(actionMessages[action])) {
            return;
        }

        try {
            setRedemptionSaving(true);
            setRedemptionsError("");
            const token = localStorage.getItem("token");
            await axios.patch(
                `${API_BASE_URL}/api/rewards/redemptions/${request.source}/${request._id}/action`,
                { action },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            await Promise.all([fetchDashboard(), fetchRedemptionRequests()]);
        } catch (error) {
            console.error(
                "Reward redemption action error:",
                error.response?.data || error.message
            );
            const message =
                error.response?.data?.message || "Failed to update redemption request";
            setRedemptionsError(message);
            alert(message);
        } finally {
            setRedemptionSaving(false);
        }
    };

    /* ========================= EDIT TRANSACTION ========================= */

    const handleRewardTransactionAction = async (id, action) => {
        const actionLabels = {
            approve: "approve points",
            release: "release this reward",
        };
        if (!window.confirm(`Are you sure you want to ${actionLabels[action]}?`)) {
            return;
        }

        try {
            setLoading(true);
            const token = localStorage.getItem("token");
            await axios.post(
                `${API_BASE_URL}/api/rewards/transactions/${id}/${action}`,
                {},
                { headers: { Authorization: `Bearer ${token}` } }
            );
            await fetchDashboard();
            alert(action === "approve" ? "Points approved" : "Reward released to wallet");
        } catch (error) {
            console.error(
                `Reward transaction ${action} error:`,
                error.response?.data || error.message
            );
            alert(error.response?.data?.message || `Failed to ${action} reward transaction`);
        } finally {
            setLoading(false);
        }
    };

    const handleReverseTransaction = async (id) => {
        if (!window.confirm("Reverse this transaction and update the user's wallet balance?")) {
            return;
        }

        try {
            setLoading(true);
            const token = localStorage.getItem("token");
            await axios.post(
                `${API_BASE_URL}/api/rewards/transactions/${id}/reverse`,
                {},
                { headers: { Authorization: `Bearer ${token}` } }
            );
            await fetchDashboard();
            alert("Reward transaction reversed");
        } catch (error) {
            console.error("Reverse reward transaction error:", error.response?.data || error.message);
            alert(error.response?.data?.message || "Failed to reverse reward transaction");
        } finally {
            setLoading(false);
        }
    };

    const handleEditSave = async () => {
        if (!editTransaction?._id) return;

        try {
            setLoading(true);

            const payload = {
                description: editTransaction.description || "",
                reference: editTransaction.reference || "",
            };
            const token = localStorage.getItem("token");

            await axios.put(
                `${API_BASE_URL}/api/rewards/transactions/${editTransaction._id}`,
                payload,
                { headers: { Authorization: `Bearer ${token}` } }
            );

            setEditTransaction(null);
            await fetchDashboard();
            alert("Reward transaction details updated");
        } catch (error) {
            console.error(
                "Update reward transaction error:",
                error.response?.data || error.message
            );

            alert(
                error.response?.data?.message ||
                "Failed to update reward transaction"
            );
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteTransaction = async (id) => {
        const confirmDelete = window.confirm(
            "Delete this unreleased reward transaction?"
        );

        if (!confirmDelete) return;

        try {
            setLoading(true);
            const token = localStorage.getItem("token");

            await axios.delete(
                `${API_BASE_URL}/api/rewards/transactions/${id}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );

            await fetchDashboard();
            alert("Reward transaction deleted");
        } catch (error) {
            console.error(
                "Delete reward transaction error:",
                error.response?.data || error.message
            );

            alert(
                error.response?.data?.message ||
                "Failed to delete reward transaction"
            );
        } finally {
            setLoading(false);
        }
    };

    const handleProductScanRewardSubmit = async (event) => {
        event.preventDefault();

        try {
            setScanRewardSaving(true);
            setScanRewardError("");

            const token = localStorage.getItem("token");
            const config = {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            };
            const payload = {
                productId: scanRewardForm.productId,
                cashbackAmount: Number(scanRewardForm.cashbackAmount),
            };

            if (editingScanRewardId) {
                await axios.put(
                    `${API_BASE_URL}/api/rewards/product-scan/${editingScanRewardId}`,
                    payload,
                    config
                );
            } else {
                await axios.post(
                    `${API_BASE_URL}/api/rewards/product-scan`,
                    payload,
                    config
                );
            }

            setEditingScanRewardId(null);
            setScanRewardForm({ productId: "", cashbackAmount: "" });
            await fetchProductScanRewards();
        } catch (error) {
            console.error(
                "Save product scan reward error:",
                error.response?.data || error.message
            );
            setScanRewardError(
                error.response?.data?.message || "Failed to save product scan reward"
            );
        } finally {
            setScanRewardSaving(false);
        }
    };

    const handleEditProductScanReward = (reward) => {
        setEditingScanRewardId(reward._id);
        setScanRewardForm({
            productId: reward.product?._id || "",
            cashbackAmount: String(reward.cashbackAmount ?? ""),
        });
        setScanRewardError("");
    };

    const handleDeleteProductScanReward = async (id) => {
        if (!window.confirm("Are you sure you want to delete this product scan reward?")) {
            return;
        }

        try {
            setScanRewardSaving(true);
            setScanRewardError("");
            const token = localStorage.getItem("token");

            await axios.delete(`${API_BASE_URL}/api/rewards/product-scan/${id}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            if (editingScanRewardId === id) {
                setEditingScanRewardId(null);
                setScanRewardForm({ productId: "", cashbackAmount: "" });
            }
            await fetchProductScanRewards();
        } catch (error) {
            console.error(
                "Delete product scan reward error:",
                error.response?.data || error.message
            );
            setScanRewardError(
                error.response?.data?.message || "Failed to delete product scan reward"
            );
        } finally {
            setScanRewardSaving(false);
        }
    };

    const selectedScanRewardProduct = scanRewardProducts.find(
        (product) => product._id === scanRewardForm.productId
    );
    /* ========================= JSX ========================= */

    return (
        <div className="reward-dashboard-page">
            {/* TOP HEADER */}
            <div className="reward-page-header">
                <div>
                    <h2>Reward Management</h2>
                    <div className="reward-breadcrumb">
                        Dashboard <span>›</span> Reward Management <span>›</span> Reward Dashboard
                    </div>
                </div>

                <div className="reward-header-actions">
                    <button className="reward-action-btn green" onClick={() => setShowAddPointsModal(true)}>
                        <Plus size={15} />
                        Add Points
                    </button>

                    <button className="reward-action-btn blue" onClick={() => setShowCashRewardModal(true)}>
                        <Banknote size={15} />
                        Add Cash Reward
                    </button>

                    <button className="reward-action-btn" onClick={handleExportReport}>
                        <Download size={16} />
                        Export Report
                    </button>
                </div>
            </div>

            {/* SUMMARY CARDS */}
            <div className="reward-summary-grid">
                <div className="reward-summary-card">
                    <div className="reward-summary-icon green">
                        <Coins size={19} />
                    </div>
                    <div>
                        <span>Total Points in System</span>
                        <strong>{formatNumber(totalPoints)}</strong>
                        <small>Current Points</small>
                    </div>
                </div>

                <div className="reward-summary-card">
                    <div className="reward-summary-icon blue">
                        <Wallet size={19} />
                    </div>
                    <div>
                        <span>Total Cash in System</span>
                        <strong>{formatCurrency(totalCash)}</strong>
                        <small>Current Cash Balance</small>
                    </div>
                </div>

                <div className="reward-summary-card">
                    <div className="reward-summary-icon purple">
                        <Gift size={19} />
                    </div>
                    <div>
                        <span>Points Issued (This Month)</span>
                        <strong>{formatNumber(pointsIssued)}</strong>
                        <small>Points Added</small>
                    </div>
                </div>

                <div className="reward-summary-card">
                    <div className="reward-summary-icon orange">
                        <Banknote size={19} />
                    </div>
                    <div>
                        <span>Cash Issued (This Month)</span>
                        <strong>{formatCurrency(cashIssued)}</strong>
                        <small>Cash Added</small>
                    </div>
                </div>

                <div className="reward-summary-card">
                    <div className="reward-summary-icon red">
                        <ArrowDownCircle size={19} />
                    </div>
                    <div>
                        <span>Points Redeemed</span>
                        <strong>{formatNumber(pointsRedeemed)}</strong>
                        <small>Redeemed Points</small>
                    </div>
                </div>

                <div className="reward-summary-card">
                    <div className="reward-summary-icon cyan">
                        <Wallet size={19} />
                    </div>
                    <div>
                        <span>Cash Redeemed</span>
                        <strong>{formatCurrency(cashRedeemed)}</strong>
                        <small>Redeemed Cash</small>
                    </div>
                </div>
            </div>

            {dashboardError && (
                <div className="reward-load-error" role="alert">
                    {dashboardError}
                    <button type="button" onClick={fetchDashboard}>Retry</button>
                </div>
            )}

            {/* MAIN CONTENT */}
            <div className="reward-main-layout">
                <div className="reward-main-content">
                    {/* FILTER */}
                    <div className="reward-filter-card">
                        <div className="reward-search-box">
                            <input
                                type="text"
                                placeholder="Search by name, mobile, email or ID..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                            <Search size={15} />
                        </div>

                        <div className="reward-filter-field">
                            <label>User Type</label>
                            <select value={userType}                             onChange={(e) => {
                                setUserType(e.target.value);
                                setSelectedUser("All Users");
                            }}>
                                <option value="All">All</option>
                                <option value="DEALER">Dealer</option>
                                <option value="PAINTER">Painter</option>
                            </select>
                        </div>

                        <div className="reward-filter-field">
                            <label>User</label>
                            <select value={selectedUser} onChange={(e) => setSelectedUser(e.target.value)}>
                                <option value="All Users">All Users</option>
                                {filterUsers.map((user) => (
                                    <option key={user._id} value={user._id}>
                                        {user.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="reward-filter-field">
                            <label>Territory</label>
                            <select value={territory} onChange={(e) => setTerritory(e.target.value)}>
                                <option value="All Territories">All Territories</option>
                                {[...new Set(
                                    dashboardData.transactions
                                        .map((item) => item.territory || item.user?.territory)
                                        .filter(Boolean)
                                )].map((item) => (
                                    <option key={item} value={item}>
                                        {item}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="reward-filter-field">
                            <label>Status</label>
                            <select value={status} onChange={(e) => setStatus(e.target.value)}>
                                <option value="All Status">All Status</option>
                                <option value="COMPLETED">Completed</option>
                                <option value="PENDING">Pending</option>
                                <option value="APPROVED">Approved</option>
                                <option value="RELEASED">Released</option>
                                <option value="REVERSED">Reversed</option>
                                <option value="REJECTED">Rejected</option>
                            </select>
                        </div>

                        <div className="reward-date-field">
                            <label>Date Range</label>
                            <div className="reward-date-inputs">
                                <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
                                <span>–</span>
                                <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
                            </div>
                        </div>

                        <button type="button" className="reward-filter-btn" onClick={handleApplyFilters}>
                            <Filter size={14} />
                            Filters
                        </button>

                        <button className="reward-reset-btn" onClick={handleReset}>
                            Reset
                        </button>
                    </div>

                    {/* TABS */}
                    <div className="reward-tabs">
                        <button className={activeTab === "points" ? "active" : ""} onClick={() => setActiveTab("points")}>
                            Points Summary
                        </button>
                        <button className={activeTab === "cash" ? "active" : ""} onClick={() => setActiveTab("cash")}>
                            Cash Summary
                        </button>
                        <button
                            className={activeTab === "redemption" ? "active" : ""}
                            onClick={() => setActiveTab("redemption")}
                        >
                            Redemption Summary
                        </button>
                    </div>

                    {/* SMALL SUMMARY */}
                    <div className="reward-mini-summary">
                        <div>
                            <Coins size={18} />
                            <div>
                                <span>Available Points</span>
                                <strong>{formatNumber(totalPoints)}</strong>
                                <small>Total Unused Points</small>
                            </div>
                        </div>

                        <div>
                            <Clock size={18} />
                            <div>
                                <span>Pending Approval</span>
                                <strong>{formatNumber(summary.pendingRewards)}</strong>
                                <small>Points Awaiting Approval</small>
                            </div>
                        </div>

                        <div>
                            <Hourglass size={18} />
                            <div>
                                <span>Pending Redemption</span>
                                <strong>{formatNumber(pendingRedemptionCount)}</strong>
                                <small>Requests awaiting review</small>
                            </div>
                        </div>

                        <div>
                            <CalendarDays size={18} />
                            <div>
                                <span>Expired Points</span>
                                <strong>—</strong>
                                <small>Expiry tracking unavailable</small>
                            </div>
                        </div>
                    </div>

                    {/* TRANSACTIONS TABLE */}
                    <div className="reward-table-card">
                        <div className="reward-section-title">
                            <h3>Recent Reward Transactions</h3>
                        </div>

                        <div className="reward-table-wrapper" ref={transactionsTableRef}>
                            <table className="reward-table reward-transaction-table">
                                <thead>
                                    <tr>
                                        <th>Txn ID</th>
                                        <th>Date & Time</th>
                                        <th>User Details</th>
                                        <th>User Type</th>
                                        <th>Transaction Type</th>
                                        <th>Points</th>
                                        <th>Cash Amount (₹)</th>
                                        <th>Status</th>
                                        <th>Remarks</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {loading ? (
                                        <tr>
                                            <td colSpan="10" className="empty-cell">
                                                Loading...
                                            </td>
                                        </tr>
                                    ) : filteredTransactions.length === 0 ? (
                                        <tr>
                                            <td colSpan="10" className="empty-cell">
                                                No reward transactions found
                                            </td>
                                        </tr>
                                    ) : (
                                        currentTransactions.map((item) => (
                                            <tr key={item._id}>
                                                <td>
                                                    <strong>{item.transactionId || item.txnId || item._id?.slice(-8) || "-"}</strong>
                                                </td>

                                                <td>
                                                    <div className="date-cell">
                                                        {formatDate(item.createdAt)}
                                                        <small>
                                                            {item.createdAt
                                                                ? new Date(item.createdAt).toLocaleTimeString("en-IN", {
                                                                    hour: "2-digit",
                                                                    minute: "2-digit",
                                                                })
                                                                : "-"}
                                                        </small>
                                                    </div>
                                                </td>

                                                <td>
                                                    <div className="user-cell">
                                                        <div className="user-avatar">
                                                            {getUserName(item).charAt(0).toUpperCase()}
                                                        </div>
                                                        <div>
                                                            <strong>{getUserName(item)}</strong>
                                                            <small>{item.user?.mobile || item.user?.email || "-"}</small>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td>{item.userType || "-"}</td>

                                                <td>
                                                    <span
                                                        className={`transaction-badge ${String(
                                                            item.transactionType || ""
                                                        ).toLowerCase()}`}
                                                    >
                                                        {item.transactionType || "-"}
                                                    </span>
                                                </td>

                                                <td>{item.points ? formatNumber(item.points) : "-"}</td>
                                                <td>{item.cashAmount ? formatCurrency(item.cashAmount) : "-"}</td>

                                                <td>
                                                    <span
                                                        className={`status-badge ${String(item.status || "").toLowerCase()}`}
                                                    >
                                                        {item.status || "-"}
                                                    </span>
                                                </td>

                                                <td>{item.description || "-"}</td>

                                                <td>
                                                    <div className="table-actions">
                                                        <button type="button" title="View" onClick={() => setViewTransaction(item)}>
                                                            <Eye size={17} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            title="Edit"
                                                            onClick={() =>
                                                                setEditTransaction({
                                                                    ...item,
                                                                })
                                                            }
                                                        >
                                                            <Pencil size={17} />
                                                        </button>
                                                        {item.rewardType === "POINTS" &&
                                                            item.transactionType === "ADD" &&
                                                            item.status === "PENDING" && (
                                                                <button
                                                                    type="button"
                                                                    title="Approve points"
                                                                    aria-label="Approve points"
                                                                    disabled={loading}
                                                                    onClick={() =>
                                                                        handleRewardTransactionAction(item._id, "approve")
                                                                    }
                                                                >
                                                                    <ArrowUpCircle size={17} />
                                                                </button>
                                                            )}
                                                        {item.transactionType === "ADD" &&
                                                            ((item.rewardType === "POINTS" && item.status === "APPROVED") ||
                                                                (item.rewardType === "CASH" &&
                                                                    ["PENDING", "APPROVED"].includes(item.status))) && (
                                                                <button
                                                                    type="button"
                                                                    title="Release reward"
                                                                    aria-label="Release reward"
                                                                    disabled={loading}
                                                                    onClick={() =>
                                                                        handleRewardTransactionAction(item._id, "release")
                                                                    }
                                                                >
                                                                    <Wallet size={17} />
                                                                </button>
                                                            )}
                                                        {["COMPLETED", "RELEASED"].includes(item.status) &&
                                                            ["ADD", "DEDUCT"].includes(item.transactionType) && (
                                                                <button
                                                                    type="button"
                                                                    title="Reverse transaction"
                                                                    aria-label="Reverse transaction"
                                                                    disabled={loading}
                                                                    onClick={() => handleReverseTransaction(item._id)}
                                                                >
                                                                    <RotateCcw size={17} />
                                                                </button>
                                                            )}
                                                        {["PENDING", "APPROVED"].includes(item.status) &&
                                                            item.transactionType === "ADD" && (
                                                                <button
                                                                    type="button"
                                                                    title="Delete unreleased reward"
                                                                    aria-label="Delete unreleased reward"
                                                                    disabled={loading}
                                                                    onClick={() => handleDeleteTransaction(item._id)}
                                                                >
                                                                    <Trash2 size={17} />
                                                                </button>
                                                            )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="reward-table-footer">
                            <span>
                                Showing{" "}
                                {filteredTransactions.length === 0 ? 0 : startIndex + 1}{" "}
                                to{" "}
                                {Math.min(
                                    startIndex + TRANSACTIONS_PER_PAGE,
                                    filteredTransactions.length
                                )}{" "}
                                of {filteredTransactions.length} entries
                            </span>

                            <div className="reward-pagination">

                                <button
                                    type="button"
                                    disabled={currentPage === 1}
                                    onClick={() =>
                                        setCurrentPage((prev) => Math.max(1, prev - 1))
                                    }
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
                                    onClick={() =>
                                        setCurrentPage((prev) =>
                                            Math.min(totalPages, prev + 1)
                                        )
                                    }
                                >
                                    <ChevronRight size={16} />
                                </button>

                            </div>
                        </div>
                    </div>

                    {/* BOTTOM SECTION */}
                    <div className="reward-bottom-grid">
                        {/* POINTS GRAPH */}
                        <div className="reward-chart-card">
                            <h3>Points Issued vs Redeemed (This Month)</h3>

                            <div className="chart-values">
                                <div>
                                    <strong>{formatNumber(pointsIssued)}</strong>
                                    <span>Issued</span>
                                </div>
                                <div>
                                    <strong>{formatNumber(pointsRedeemed)}</strong>
                                    <span>Redeemed</span>
                                </div>
                            </div>

                            <div className="progress-bar">
                                <div className="issued" style={{ width: `${pointsIssuedPercentage}%` }} />
                                <div className="redeemed" style={{ width: `${pointsRedeemedPercentage}%` }} />
                            </div>

                            <div className="chart-percentages">
                                <span>{pointsIssuedPercentage}%</span>
                                <span>{pointsRedeemedPercentage}%</span>
                            </div>
                        </div>

                        {/* CASH GRAPH */}
                        <div className="reward-chart-card">
                            <h3>Cash Issued vs Redeemed (This Month)</h3>

                            <div className="chart-values">
                                <div>
                                    <strong>{formatCurrency(cashIssued)}</strong>
                                    <span>Issued</span>
                                </div>
                                <div>
                                    <strong>{formatCurrency(cashRedeemed)}</strong>
                                    <span>Redeemed</span>
                                </div>
                            </div>

                            <div className="progress-bar">
                                <div className="issued" style={{ width: `${cashIssuedPercentage}%` }} />
                                <div className="redeemed" style={{ width: `${cashRedeemedPercentage}%` }} />
                            </div>

                            <div className="chart-percentages">
                                <span>{cashIssuedPercentage}%</span>
                                <span>{cashRedeemedPercentage}%</span>
                            </div>
                        </div>

                        {/* TOP EARNERS */}
                        <div className="top-users-card">
                            <div className="card-heading">
                                <h3>Top Earners (This Month)</h3>
                                <button type="button" onClick={() => focusTransactions("points")}>View All</button>
                            </div>

                            {topEarners.length === 0 && <div className="redemption-empty">No earnings this month</div>}
                            {topEarners.map((user, index) => (
                                <div className="top-user-row" key={user.id}>
                                    <b>{index + 1}</b>
                                    <div className="user-avatar">{user.name.charAt(0).toUpperCase()}</div>
                                    <span>{user.name}</span>
                                    <strong>{formatNumber(user.points)} Points</strong>
                                </div>
                            ))}
                        </div>

                        {/* TOP REDEEMERS */}
                        <div className="top-users-card">
                            <div className="card-heading">
                                <h3>Top Redeemers</h3>
                                <button type="button" onClick={() => focusTransactions("redemption")}>View All</button>
                            </div>

                            {topRedeemers.length === 0 && <div className="redemption-empty">No redemptions this month</div>}
                            {topRedeemers.map((user, index) => (
                                <div className="top-user-row" key={user.id}>
                                    <b>{index + 1}</b>
                                    <div className="user-avatar">{user.name.charAt(0).toUpperCase()}</div>
                                    <span>{user.name}</span>
                                    <strong>{formatNumber(user.points)} Points</strong>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* RIGHT SIDEBAR */}
                <aside className="reward-right-sidebar">
                    {/* WALLET SUMMARY */}
                    <div className="reward-side-card">
                        <h3>Reward Wallet Summary</h3>

                        <div className="wallet-tabs">
                            <button
                                type="button"
                                className={walletTab === "DEALER" ? "active" : ""}
                                onClick={() => setWalletTab("DEALER")}
                            >
                                Dealer
                            </button>
                            <button
                                type="button"
                                className={walletTab === "PAINTER" ? "active" : ""}
                                onClick={() => setWalletTab("PAINTER")}
                            >
                                Painter
                            </button>
                        </div>

                        <div className="wallet-counts">
                            <div>
                                <span>{walletTab === "DEALER" ? "Dealer Wallets" : "Painter Wallets"}</span>
                                <strong>{walletUsers.length}</strong>
                            </div>
                            <div>
                                <span>Lifetime Earned</span>
                                <strong>{formatNumber(walletUsers.reduce((sum, wallet) => sum + Number(wallet.lifetimeEarnings || 0), 0))}</strong>
                            </div>
                        </div>

                        <div className="wallet-balance">
                            <div>
                                <span>Points Balance</span>
                                <strong>{formatNumber(selectedWalletTotals.points)}</strong>
                            </div>
                            <div>
                                <span>Cash Balance</span>
                                <strong>{formatCurrency(selectedWalletTotals.cash)}</strong>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="view-wallet-btn"
                            onClick={() => setShowWalletsModal(true)}
                        >
                            View {walletTab === "DEALER" ? "Dealer" : "Painter"} Wallets
                        </button>
                    </div>

                    {/* RECENT REDEMPTION */}
                    <div className="reward-side-card">
                        <div className="side-card-heading">
                            <h3>Recent Redemption Requests</h3>
                            <button
                                type="button"
                                onClick={() => setShowRedemptionsModal(true)}
                            >
                                View All
                            </button>
                        </div>

                        {redemptionsError ? (
                            <div className="redemption-empty redemption-error">
                                {redemptionsError}
                                <button type="button" onClick={fetchRedemptionRequests}>Retry</button>
                            </div>
                        ) : redemptionsLoading ? (
                            <div className="redemption-empty">Loading requests...</div>
                        ) : redemptionRequests.length === 0 ? (
                            <div className="redemption-empty">No redemption requests</div>
                        ) : (
                            <div className="recent-redemption-list">
                                {redemptionRequests.slice(0, 4).map((request) => (
                                    <div className="recent-redemption-row" key={`${request.source}-${request._id}`}>
                                        <div>
                                            <strong>{request.user?.name || "Unknown user"}</strong>
                                            <small>{request.source} · {request.rewardType} · {request.requestId}</small>
                                        </div>
                                        <div className="recent-redemption-amount">
                                            <strong>
                                                {request.rewardType === "POINTS"
                                                    ? `${formatNumber(request.amount)} pts`
                                                    : formatCurrency(request.amount)}
                                            </strong>
                                            <span className={`status-badge ${request.status.toLowerCase()}`}>
                                                {request.status.replace(/_/g, " ")}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* QUICK ACTIONS */}
                    <div className="reward-side-card">
                        <h3>Quick Actions</h3>

                        <div className="quick-actions-grid">
                            <button type="button" onClick={() => setShowAddPointsModal(true)}>
                                <Plus size={17} />
                                <span>Add Points</span>
                            </button>

                            <button type="button" onClick={() => setShowCashRewardModal(true)}>
                                <Banknote size={17} />
                                <span>Add Cash Reward</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => focusTransactions("points", "PENDING")}
                                title={`${formatNumber(Number(summary.pendingRewards || 0))} points pending approval`}
                            >
                                <ArrowUpCircle size={17} />
                                <span>Approve Points</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => focusTransactions("cash")}
                            >
                                <Wallet size={17} />
                                <span>Release Cash</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => focusTransactions("points", "APPROVED")}
                            >
                                <Coins size={17} />
                                <span>Release Points</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => focusTransactions(activeTab)}
                            >
                                <Coins size={17} />
                                <span>Reward Ledger</span>
                            </button>

                            <button type="button" onClick={handleExportReport}>
                                <Gift size={17} />
                                <span>Download Report</span>
                            </button>
                        </div>
                    </div>
                </aside>
            </div>

            <section className="product-scan-rewards">
                <div className="scan-reward-heading">
                    <div>
                        <h3>Product Scan Rewards</h3>
                        <p>Set a fixed cashback amount for each product and pack size.</p>
                    </div>
                </div>

                {scanRewardError && (
                    <div className="scan-reward-error" role="alert">
                        {scanRewardError}
                    </div>
                )}

                <form className="scan-reward-form" onSubmit={handleProductScanRewardSubmit}>
                    <div className="scan-reward-field">
                        <label htmlFor="scan-reward-product">Product</label>
                        <select
                            id="scan-reward-product"
                            value={scanRewardForm.productId}
                            onChange={(event) =>
                                setScanRewardForm((form) => ({
                                    ...form,
                                    productId: event.target.value,
                                }))
                            }
                            required
                            disabled={scanRewardLoading || scanRewardSaving}
                        >
                            <option value="">
                                {scanRewardLoading ? "Loading products..." : "Select product"}
                            </option>
                            {scanRewardProducts.map((product) => (
                                <option key={product._id} value={product._id}>
                                    {product.productName} ({product.packingSize})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="scan-reward-field">
                        <label htmlFor="scan-reward-pack-size">Pack Size</label>
                        <input
                            id="scan-reward-pack-size"
                            type="text"
                            value={selectedScanRewardProduct?.packingSize || ""}
                            placeholder="Select a product"
                            readOnly
                        />
                    </div>

                    <div className="scan-reward-field">
                        <label htmlFor="scan-reward-cashback">Fixed Cashback (₹)</label>
                        <input
                            id="scan-reward-cashback"
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={scanRewardForm.cashbackAmount}
                            onChange={(event) =>
                                setScanRewardForm((form) => ({
                                    ...form,
                                    cashbackAmount: event.target.value,
                                }))
                            }
                            placeholder="Enter cashback"
                            required
                            disabled={scanRewardSaving}
                        />
                    </div>

                    <div className="scan-reward-form-actions">
                        <button
                            type="submit"
                            className="reward-submit-btn"
                            disabled={scanRewardLoading || scanRewardSaving || scanRewardProducts.length === 0}
                        >
                            <Save size={14} />
                            {scanRewardSaving
                                ? "Saving..."
                                : editingScanRewardId
                                    ? "Update Reward"
                                    : "Add Reward"}
                        </button>
                        {editingScanRewardId && (
                            <button
                                type="button"
                                className="reward-cancel-btn"
                                disabled={scanRewardSaving}
                                onClick={() => {
                                    setEditingScanRewardId(null);
                                    setScanRewardForm({ productId: "", cashbackAmount: "" });
                                    setScanRewardError("");
                                }}
                            >
                                Cancel
                            </button>
                        )}
                    </div>
                </form>

                <div className="scan-reward-table-wrapper">
                    <table className="reward-table scan-reward-table">
                        <thead>
                            <tr>
                                <th>Product</th>
                                <th>Pack Size</th>
                                <th>Fixed Cashback (₹)</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {scanRewardLoading ? (
                                <tr>
                                    <td colSpan="4" className="empty-cell">Loading product scan rewards...</td>
                                </tr>
                            ) : productScanRewards.length === 0 ? (
                                <tr>
                                    <td colSpan="4" className="empty-cell">No product scan rewards configured</td>
                                </tr>
                            ) : (
                                productScanRewards.map((reward) => (
                                    <tr key={reward._id}>
                                        <td>
                                            <strong>{reward.product?.productName || "Product unavailable"}</strong>
                                        </td>
                                        <td>{reward.product?.packingSize || "-"}</td>
                                        <td>{formatCurrency(reward.cashbackAmount)}</td>
                                        <td>
                                            <div className="table-actions">
                                                <button
                                                    type="button"
                                                    title="Edit product scan reward"
                                                    aria-label="Edit product scan reward"
                                                    disabled={scanRewardSaving}
                                                    onClick={() => handleEditProductScanReward(reward)}
                                                >
                                                    <Pencil size={13} />
                                                </button>
                                                <button
                                                    type="button"
                                                    title="Delete product scan reward"
                                                    aria-label="Delete product scan reward"
                                                    disabled={scanRewardSaving}
                                                    onClick={() => handleDeleteProductScanReward(reward._id)}
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            {showWalletsModal && (
                <div className="reward-modal-overlay" onClick={() => setShowWalletsModal(false)}>
                    <div className="reward-modal" onClick={(event) => event.stopPropagation()}>
                        <div className="modal-header">
                            <h3>{walletTab === "DEALER" ? "Dealer" : "Painter"} Reward Wallets</h3>
                            <button type="button" onClick={() => setShowWalletsModal(false)} aria-label="Close wallets">
                                <X size={18} />
                            </button>
                        </div>
                        <div className="wallet-list-wrapper">
                            {walletUsers.length === 0 ? (
                                <div className="redemption-empty">No {walletTab.toLowerCase()} wallets found</div>
                            ) : (
                                <table className="reward-table wallet-list-table">
                                    <thead>
                                        <tr>
                                            <th>User</th>
                                            <th>Points Balance</th>
                                            <th>Cash Balance</th>
                                            <th>Lifetime Earnings</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {walletUsers.map((wallet) => (
                                            <tr key={wallet._id}>
                                                <td>
                                                    <strong>{wallet.user?.name || "Unknown user"}</strong>
                                                    <small className="wallet-user-contact">
                                                        {wallet.user?.mobile || wallet.user?.email || ""}
                                                    </small>
                                                </td>
                                                <td>{formatNumber(wallet.currentPoints)}</td>
                                                <td>{formatCurrency(wallet.currentCashBalance)}</td>
                                                <td>{formatNumber(wallet.lifetimeEarnings)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {showRedemptionsModal && (
                <div className="reward-modal-overlay" onClick={() => setShowRedemptionsModal(false)}>
                    <div className="reward-modal" onClick={(event) => event.stopPropagation()}>
                        <div className="modal-header">
                            <h3>Redemption Requests</h3>
                            <button
                                type="button"
                                onClick={() => setShowRedemptionsModal(false)}
                                aria-label="Close redemption requests"
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <div className="wallet-list-wrapper">
                            {redemptionsError ? (
                                <div className="redemption-empty redemption-error">
                                    {redemptionsError}
                                    <button type="button" onClick={fetchRedemptionRequests}>Retry</button>
                                </div>
                            ) : redemptionsLoading ? (
                                <div className="redemption-empty">Loading requests...</div>
                            ) : redemptionRequests.length === 0 ? (
                                <div className="redemption-empty">No redemption requests</div>
                            ) : (
                                <table className="reward-table wallet-list-table redemption-request-table">
                                    <thead>
                                        <tr>
                                            <th>Request ID</th>
                                            <th>User</th>
                                            <th>Type</th>
                                            <th>Amount</th>
                                            <th>Status</th>
                                            <th>Requested</th>
                                            <th>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {redemptionRequests.map((request) => {
                                            const actionsByStatus = {
                                                PENDING: ["APPROVE", "REJECT"],
                                                UNDER_VERIFICATION: ["APPROVE", "REJECT"],
                                                APPROVED: ["PROCESS", "REJECT"],
                                                PROCESSED: ["COMPLETE"],
                                            };
                                            const actions = actionsByStatus[request.status] || [];
                                            const actionLabels = {
                                                APPROVE: "Approve",
                                                REJECT: "Reject",
                                                PROCESS: "Mark Processed",
                                                COMPLETE: "Complete",
                                            };

                                            return (
                                                <tr key={`${request.source}-${request._id}`}>
                                                    <td>{request.requestId || request._id}</td>
                                                    <td>{request.user?.name || "Unknown user"} ({request.source})</td>
                                                    <td>{request.rewardType}</td>
                                                    <td>
                                                        {request.rewardType === "POINTS"
                                                            ? `${formatNumber(request.amount)} points`
                                                            : formatCurrency(request.amount)}
                                                    </td>
                                                    <td>
                                                        <span className={`status-badge ${request.status.toLowerCase()}`}>
                                                            {request.status.replace(/_/g, " ")}
                                                        </span>
                                                    </td>
                                                    <td>{formatDate(request.createdAt)}</td>
                                                    <td>
                                                        <div className="redemption-action-buttons">
                                                            {actions.map((action) => (
                                                                <button
                                                                    key={action}
                                                                    type="button"
                                                                    className={action === "REJECT" ? "danger" : ""}
                                                                    disabled={redemptionSaving}
                                                                    onClick={() =>
                                                                        handleRedemptionAction(request, action)
                                                                    }
                                                                >
                                                                    {redemptionSaving ? "Saving..." : actionLabels[action]}
                                                                </button>
                                                            ))}
                                                            {actions.length === 0 && "—"}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* VIEW MODAL */}
            {viewTransaction && (
                <div className="reward-modal-overlay" onClick={() => setViewTransaction(null)}>
                    <div className="reward-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3>Reward Transaction Details</h3>
                        </div>

                        <div className="modal-body">
                            <div className="detail-row">
                                <span>Transaction ID</span>
                                <strong>{viewTransaction._id}</strong>
                            </div>
                            <div className="detail-row">
                                <span>User</span>
                                <strong>{getUserName(viewTransaction)}</strong>
                            </div>
                            <div className="detail-row">
                                <span>User Type</span>
                                <strong>{viewTransaction.userType}</strong>
                            </div>
                            <div className="detail-row">
                                <span>Reward Type</span>
                                <strong>{viewTransaction.rewardType}</strong>
                            </div>
                            <div className="detail-row">
                                <span>Transaction Type</span>
                                <strong>{viewTransaction.transactionType}</strong>
                            </div>
                            <div className="detail-row">
                                <span>Points</span>
                                <strong>{formatNumber(viewTransaction.points)}</strong>
                            </div>
                            <div className="detail-row">
                                <span>Cash Amount</span>
                                <strong>{formatCurrency(viewTransaction.cashAmount)}</strong>
                            </div>
                            <div className="detail-row">
                                <span>Status</span>
                                <strong>{viewTransaction.status}</strong>
                            </div>
                            <div className="detail-row">
                                <span>Remark</span>
                                <strong>{viewTransaction.description || "-"}</strong>
                            </div>
                            <div className="reward-view-footer">
                                <button onClick={() => setViewTransaction(null)} className="view-reward-close-bottom">
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* EDIT MODAL */}
            {editTransaction && (
                <div
                    className="reward-modal-overlay"
                    onClick={() => setEditTransaction(null)}
                >
                    <div
                        className="reward-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="modal-header">
                            <h3>Edit Reward Transaction</h3>

                            <button
                                type="button"
                                onClick={() => setEditTransaction(null)}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="modal-body">
                            <div className="detail-row">
                                <span>User</span>
                                <strong>{getUserName(editTransaction)} · {editTransaction.userType}</strong>
                            </div>
                            <div className="detail-row">
                                <span>Reward</span>
                                <strong>
                                    {editTransaction.rewardType === "POINTS"
                                        ? `${formatNumber(editTransaction.points)} points`
                                        : formatCurrency(editTransaction.cashAmount)}
                                </strong>
                            </div>
                            <div className="detail-row">
                                <span>Status</span>
                                <strong>{editTransaction.status}</strong>
                            </div>
                            <div className="modal-field">
                                <label>Reference</label>
                                <input
                                    type="text"
                                    value={editTransaction.reference || ""}
                                    onChange={(event) =>
                                        setEditTransaction({
                                            ...editTransaction,
                                            reference: event.target.value,
                                        })
                                    }
                                />
                            </div>
                            <div className="modal-field">
                                <label>Remark</label>
                                <textarea
                                    value={editTransaction.description || ""}
                                    placeholder="Enter remark"
                                    onChange={(e) =>
                                        setEditTransaction({
                                            ...editTransaction,
                                            description: e.target.value
                                        })
                                    }
                                />
                            </div>

                        </div>

                        <div className="modal-footer">

                            <button
                                type="button"
                                className="modal-cancel-btn"
                                onClick={() => setEditTransaction(null)}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="modal-save-btn"
                                onClick={handleEditSave}
                                disabled={loading}
                            >
                                <Save size={15} />

                                {loading
                                    ? "Saving..."
                                    : "Save Changes"}
                            </button>

                        </div>
                    </div>
                </div>
            )}

            {/* ADD POINTS MODAL */}
            {showAddPointsModal && (
                <div className="reward-modal-overlay">
                    <div className="reward-modal">
                        <div className="reward-modal-header">
                            <div>
                                <h3>Add Points</h3>
                                <p>Add reward points to Dealer or Painter wallet</p>
                            </div>
                        </div>

                        <form
                            onSubmit={async (e) => {
                                e.preventDefault();

                                try {
                                    setLoading(true);

                                    const response = await axios.post(`${API_BASE_URL}/api/rewards/points/add`, {
                                        userId: e.target.user.value,
                                        userType: e.target.userType.value,
                                        points: Number(e.target.points.value),
                                        description: e.target.description.value,
                                        status: e.target.status.value,
                                        reference: e.target.reference.value,
                                    }, {
                                        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
                                    });

                                    if (!response.data?.success) {
                                        throw new Error(response.data?.message || "Failed to add points");
                                    }
                                    alert(
                                        response.data.transaction?.status === "PENDING"
                                            ? "Points submitted for approval"
                                            : "Points added successfully"
                                    );
                                    setShowAddPointsModal(false);
                                    await fetchDashboard();
                                } catch (error) {
                                    console.error("Add points error:", error.response?.data || error.message);
                                    alert(error.response?.data?.message || "Failed to add points");
                                } finally {
                                    setLoading(false);
                                }
                            }}
                        >
                            <div className="reward-form-group">
                                <label>User Type</label>

                                <select
                                    name="userType"
                                    value={addPointsUserType}
                                    onChange={(e) => {
                                        setAddPointsUserType(e.target.value);
                                    }}
                                    required
                                >
                                    <option value="DEALER">Dealer</option>
                                    <option value="PAINTER">Painter</option>
                                </select>
                            </div>

                            <div className="reward-form-group">
                                <label>Select User</label>

                                <select
                                    name="user"
                                    required
                                    disabled={usersLoading}
                                >
                                    <option value="">
                                        {usersLoading ? "Loading users..." : "Select User"}
                                    </option>

                                    {rewardUsers
                                        .filter((user) => user.role === addPointsUserType)
                                        .map((user) => (
                                            <option key={user._id} value={user._id}>
                                                {user.name}
                                            </option>
                                        ))}
                                </select>
                            </div>

                            <div className="reward-form-group">
                                <label>Points</label>
                                <input type="number" name="points" min="1" step="1" placeholder="Enter points" required />
                            </div>

                            <div className="reward-form-group">
                                <label>Remark</label>
                                <input type="text" name="description" placeholder="Enter remark" required />
                            </div>

                            <div className="reward-form-group">
                                <label>Reference (Optional)</label>
                                <input type="text" name="reference" placeholder="Enter reference ID" />
                            </div>

                            <div className="reward-form-group">
                                <label>Status</label>
                                <select name="status" defaultValue="COMPLETED" required>
                                    <option value="PENDING">Pending</option>
                                    <option value="COMPLETED">Completed</option>
                                </select>
                            </div>



                            <div className="reward-modal-actions">
                                <button
                                    type="button"
                                    className="reward-cancel-btn"
                                    onClick={() => setShowAddPointsModal(false)}
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="reward-submit-btn" disabled={loading}>
                                    {loading ? "Adding..." : "Add Points"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ADD CASH REWARD MODAL */}
            {showCashRewardModal && (
                <div className="reward-modal-overlay">
                    <div className="reward-modal">
                        <div className="reward-modal-header">
                            <div>
                                <h3>Add Cash Reward</h3>
                                <p>Add cash reward to Dealer or Painter wallet</p>
                            </div>
                        </div>

                        <form
                            onSubmit={async (e) => {
                                e.preventDefault();

                                try {
                                    setLoading(true);

                                    const response = await axios.post(`${API_BASE_URL}/api/rewards/cash/add`, {
                                        userId: e.target.user.value,
                                        userType: e.target.userType.value,
                                        cashAmount: Number(e.target.cashAmount.value),
                                        description: e.target.description.value,
                                        status: e.target.status.value,
                                        reference: e.target.reference.value,
                                    }, {
                                        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
                                    });

                                    if (!response.data?.success) {
                                        throw new Error(response.data?.message || "Failed to add cash reward");
                                    }
                                    alert(
                                        response.data.transaction?.status === "PENDING"
                                            ? "Cash reward submitted for release"
                                            : "Cash reward added successfully"
                                    );
                                    setShowCashRewardModal(false);
                                    await fetchDashboard();
                                } catch (error) {
                                    console.error("Add cash reward error:", error.response?.data || error.message);
                                    alert(error.response?.data?.message || "Failed to add cash reward");
                                } finally {
                                    setLoading(false);
                                }
                            }}
                        >
                            <div className="reward-form-group">
                                <label>User Type</label>
                                <select
                                    name="userType"
                                    value={addCashUserType}
                                    onChange={(e) => setAddCashUserType(e.target.value)}
                                    required
                                >
                                    <option value="DEALER">Dealer</option>
                                    <option value="PAINTER">Painter</option>
                                </select>
                            </div>

                            <div className="reward-form-group">
                                <label>Select User</label>
                                <select name="user" required disabled={usersLoading}>
                                    <option value="">
                                        {usersLoading ? "Loading users..." : "Select User"}
                                    </option>
                                    {rewardUsers
                                        .filter((user) => user.role === addCashUserType)
                                        .map((user) => (
                                            <option key={user._id} value={user._id}>
                                                {user.name}
                                            </option>
                                        ))}
                                </select>
                            </div>

                            <div className="reward-form-group">
                                <label>Cash Amount (₹)</label>
                                <input
                                    type="number"
                                    name="cashAmount"
                                    min="0.01"
                                    step="0.01"
                                    placeholder="Enter cash amount"
                                    required
                                />
                            </div>

                            <div className="reward-form-group">
                                <label>Remark</label>
                                <input type="text" name="description" placeholder="Enter remark" required />
                            </div>

                            <div className="reward-form-group">
                                <label>Reference (Optional)</label>
                                <input type="text" name="reference" placeholder="Enter reference ID" />
                            </div>

                            <div className="reward-form-group">
                                <label>Status</label>
                                <select name="status" defaultValue="COMPLETED" required>
                                    <option value="PENDING">Pending</option>
                                    <option value="COMPLETED">Completed</option>
                                </select>
                            </div>



                            <div className="reward-modal-actions">
                                <button
                                    type="button"
                                    className="reward-cancel-btn"
                                    onClick={() => setShowCashRewardModal(false)}
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="reward-submit-btn" disabled={loading}>
                                    {loading ? "Adding..." : "Add Cash Reward"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RewardDashboard;