import React, { useEffect, useMemo, useState } from "react";
import {
    Plus,
    Search,
    Filter,
    RefreshCw,
    Edit,
    Trash2,
    Eye,
    X,
    Check,
    ChevronDown,
    Award,
    Users,
    TrendingUp,
    Gift,
    Star,
    ShieldCheck,
    Crown,
    Download,
    SlidersHorizontal,
    ChevronLeft,
    ChevronRight,
} from "lucide-react";

import "../../css/superadmin/loyaltyTierManagement.css";


const API_URL = `${import.meta.env.VITE_API_URL || ""}/api/loyalty-tiers`;
const PRODUCT_POINTS_URL = `${API_URL}/product-points`;
const authHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem("token")}`,
});

const initialForm = {
    tierName: "",
    level: "",

    minPoints: "",
    maxPoints: "",
    cashReward: 0,
    giftReward: "",
    giftImageUrl: "",
    giftImageFile: null,

    tierType: "STANDARD",
    applicableTo: ["PAINTER"],
    minPurchase: 0,
    rewardPointsMultiplier: 1,
    cashbackPercentage: 0,

    benefits: {
        higherRewardPoints: false,
        exclusiveSchemes: false,
        cashbackOffers: false,
        earlyProductLaunchAccess: false,
        premiumSupport: false,
        birthdaySpecialPoints: 0,
        anniversaryBonus: 0,
    },

    qualificationRules: {
        minAnnualPurchase: 0,
        otherConditions: "",
    },

    status: "ACTIVE",
    description: "",
    effectiveFrom: "",
    effectiveTo: "",
};

const customerTypes = ["PAINTER"];



const statusOptions = ["ACTIVE", "INACTIVE"];

const toDateInputValue = (value) => {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};

const LoyaltyTierManagement = () => {
    const [tiers, setTiers] = useState([]);
    const [directCashRewardChart, setDirectCashRewardChart] = useState([]);
    const [voiceMilestones, setVoiceMilestones] = useState([]);
    const [stats, setStats] = useState({
        total: 0,
        active: 0,
        inactive: 0,
    });

    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [statusUpdatingId, setStatusUpdatingId] = useState("");

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [typeFilter, setTypeFilter] = useState("ALL");
    const [customerFilter, setCustomerFilter] = useState("ALL");

    const [showModal, setShowModal] = useState(false);
    const [showViewModal, setShowViewModal] = useState(false);
    const [rewardEditor, setRewardEditor] = useState(null);
    const [rewardSaving, setRewardSaving] = useState(false);
    const [rewardDeletingId, setRewardDeletingId] = useState("");

    const [editingTier, setEditingTier] = useState(null);
    const [viewingTier, setViewingTier] = useState(null);

    const [tierTypes, setTierTypes] = useState([]);
    const [productPointRules, setProductPointRules] = useState([]);
    const [unsupportedProducts, setUnsupportedProducts] = useState([]);
    const [productPointsLoading, setProductPointsLoading] = useState(true);
    const [savingPointKey, setSavingPointKey] = useState("");

    const [currentPage, setCurrentPage] = useState(1);
    const PAGE_SIZE = 10;

    const [form, setForm] = useState(initialForm);

    // =====================================================
    // FETCH ALL TIERS
    // =====================================================

    const fetchTiers = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await fetch(API_URL, { headers: authHeaders() });
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to fetch loyalty tiers");
            }
            setTiers(data.tiers || []);

            try {
                const rewardsResponse = await fetch(`${API_URL}/rewards`, {
                    headers: authHeaders(),
                });
                const rewardsData = await rewardsResponse.json();
                if (!rewardsResponse.ok || !rewardsData.success) {
                    throw new Error(rewardsData.message || "Failed to fetch loyalty tier rewards");
                }
                setDirectCashRewardChart(rewardsData.directCashRewardChart || []);
                setVoiceMilestones(rewardsData.voiceOfPainterMilestones || []);
            } catch (rewardError) {
                setDirectCashRewardChart(data.directCashRewardChart || []);
                setVoiceMilestones(data.voiceOfPainterMilestones || []);
                setError(
                    `${rewardError.message || "Reward settings are unavailable"}. Showing the original charts; deploy the backend update to manage them.`
                );
            }
        } catch (err) {
            setError(err.message || "Failed to load loyalty tiers");
        } finally {
            setLoading(false);
        }
    };

    // =====================================================
    // FETCH TIER TYPES
    // =====================================================

    const fetchTierTypes = async () => {
        try {
            const response = await fetch(`${API_URL}/types`, { headers: authHeaders() });
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to fetch tier types");
            }

            setTierTypes(data.tierTypes || []);
        } catch (err) {
            setError(err.message || "Failed to load tier types");
        }
    };

    const fetchProductPointRules = async () => {
        try {
            setProductPointsLoading(true);
            const token = localStorage.getItem("token");
            const response = await fetch(PRODUCT_POINTS_URL, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to fetch product point rules");
            }

            setProductPointRules(data.rules || []);
            setUnsupportedProducts(data.unsupportedProducts || []);
        } catch (err) {
            setError(err.message || "Failed to load product point chart");
        } finally {
            setProductPointsLoading(false);
        }
    };

    const openRewardEditor = (section, reward = null) => {
        const form = section === "direct-cash"
            ? {
                  category: reward?.category || "",
                  product: reward?.product || "",
                  cash20L: reward?.cash20L ?? "",
                  cash10L: reward?.cash10L ?? "",
              }
            : {
                  feedbackCount: reward?.feedbackCount ?? "",
                  reward: reward?.reward || "",
                  benefit: reward?.benefit || "",
              };

        setRewardEditor({
            section,
            id: reward?._id || "",
            form,
        });
        setError("");
        setSuccess("");
    };

    const handleSaveReward = async (event) => {
        event.preventDefault();
        if (!rewardEditor) return;

        try {
            setRewardSaving(true);
            setError("");
            setSuccess("");
            const payload = rewardEditor.section === "direct-cash"
                ? {
                      ...rewardEditor.form,
                      cash20L: Number(rewardEditor.form.cash20L),
                      cash10L:
                          String(rewardEditor.form.cash10L).trim() === "-"
                              ? "-"
                              : Number(rewardEditor.form.cash10L),
                  }
                : {
                      ...rewardEditor.form,
                      feedbackCount: Number(rewardEditor.form.feedbackCount),
                  };
            const isEditing = Boolean(rewardEditor.id);
            const endpoint = `${API_URL}/rewards/${rewardEditor.section}${
                isEditing ? `/${rewardEditor.id}` : ""
            }`;
            const response = await fetch(endpoint, {
                method: isEditing ? "PUT" : "POST",
                headers: {
                    "Content-Type": "application/json",
                    ...authHeaders(),
                },
                body: JSON.stringify(payload),
            });
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to save reward");
            }

            setRewardEditor(null);
            setSuccess(isEditing ? "Reward updated successfully." : "Reward created successfully.");
            await fetchTiers();
        } catch (err) {
            setError(err.message || "Failed to save reward");
        } finally {
            setRewardSaving(false);
        }
    };

    const handleDeleteReward = async (section, reward) => {
        if (!window.confirm("Delete this reward entry?")) return;

        try {
            setRewardDeletingId(String(reward._id));
            setError("");
            setSuccess("");
            const response = await fetch(
                `${API_URL}/rewards/${section}/${reward._id}`,
                {
                    method: "DELETE",
                    headers: authHeaders(),
                }
            );
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to delete reward");
            }

            setSuccess("Reward deleted successfully.");
            await fetchTiers();
        } catch (err) {
            setError(err.message || "Failed to delete reward");
        } finally {
            setRewardDeletingId("");
        }
    };

    // =====================================================
    // CREATE TIER TYPE
    // =====================================================

    const handleCreateTierType = async () => {
        const typeName = window.prompt("Enter new Tier Type:");

        if (!typeName || !typeName.trim()) return;

        try {
            setError("");
            setSuccess("");

            const response = await fetch(`${API_URL}/types`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    ...authHeaders(),
                },
                body: JSON.stringify({
                    typeName: typeName.trim(),
                }),
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to create tier type");
            }

            await fetchTierTypes();

            setForm((prev) => ({
                ...prev,
                tierType: data.tierType.typeName,
            }));

            setSuccess("Tier type created successfully");
        } catch (err) {
            setError(err.message || "Failed to create tier type");
        }
    };

    // =====================================================
    // FETCH STATS
    // =====================================================

    const fetchStats = async () => {
        try {
            const response = await fetch(`${API_URL}/stats`, { headers: authHeaders() });
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to fetch loyalty tier stats");
            }

            setStats(data.stats || {
                total: 0,
                active: 0,
                inactive: 0,
            });
        } catch (err) {
            setError(err.message || "Failed to load loyalty tier stats");
        }
    };

    useEffect(() => {
        fetchTiers();
        fetchStats();
        fetchTierTypes();
        fetchProductPointRules();
    }, []);

    // =====================================================
    // REFRESH
    // =====================================================

    const refreshData = async () => {
        await Promise.all([
            fetchTiers(),
            fetchStats(),
            fetchTierTypes(),
            fetchProductPointRules(),
        ]);
    };

    const updateProductPointDraft = (productKey, field, value) => {
        setProductPointRules((currentRules) =>
            currentRules.map((rule) =>
                rule.productKey === productKey
                    ? { ...rule, [field]: value }
                    : rule
            )
        );
    };

    const saveProductPointRule = async (rule) => {
        const points10L = Number(rule.points10L);
        const points20L = Number(rule.points20L);

        if (
            rule.points10L === "" ||
            rule.points20L === "" ||
            !Number.isInteger(points10L) ||
            points10L < 0 ||
            !Number.isInteger(points20L) ||
            points20L < 0
        ) {
            setError("Enter whole-number points of 0 or more for both 10L and 20L.");
            return;
        }

        try {
            setSavingPointKey(rule.productKey);
            setError("");
            setSuccess("");

            const token = localStorage.getItem("token");
            const response = await fetch(
                `${PRODUCT_POINTS_URL}/${encodeURIComponent(rule.productKey)}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        productName: rule.productName,
                        aliases: rule.aliases,
                        points10L,
                        points20L,
                    }),
                }
            );
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to save product point rule");
            }

            setProductPointRules((currentRules) =>
                currentRules.map((currentRule) =>
                    currentRule.productKey === rule.productKey
                        ? {
                              ...currentRule,
                              ...data.rule,
                              isDefault: false,
                              products: currentRule.products,
                          }
                        : currentRule
                )
            );
            setSuccess(`${rule.productName} points saved successfully.`);
        } catch (err) {
            setError(err.message || "Failed to save product point rule");
        } finally {
            setSavingPointKey("");
        }
    };

    // =====================================================
    // FILTERED TIERS
    // =====================================================

    const filteredTiers = useMemo(() => {
        return tiers.filter((tier) => {
            const searchValue = search.trim().toLowerCase();

            const matchesSearch =
                !searchValue ||
                tier.tierName?.toLowerCase().includes(searchValue) ||
                tier.tierType?.toLowerCase().includes(searchValue) ||
                tier.description?.toLowerCase().includes(searchValue);

            const matchesStatus =
                statusFilter === "ALL" ||
                tier.status === statusFilter;

            const matchesType =
                typeFilter === "ALL" ||
                tier.tierType === typeFilter;

            const matchesCustomer =
                customerFilter === "ALL" ||
                tier.applicableTo?.includes(customerFilter);

            return (
                matchesSearch &&
                matchesStatus &&
                matchesType &&
                matchesCustomer
            );
        });
    }, [
        tiers,
        search,
        statusFilter,
        typeFilter,
        customerFilter,
    ]);

    const totalPages = Math.max(
        1,
        Math.ceil(filteredTiers.length / PAGE_SIZE)
    );

    const paginatedTiers = filteredTiers.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [search, statusFilter, typeFilter, customerFilter]);

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    // =====================================================
    // FORM HELPERS
    // =====================================================

    const resetForm = () => {
        setForm(initialForm);
        setEditingTier(null);
    };

    const openAddModal = () => {
        resetForm();
        setShowModal(true);
        setError("");
        setSuccess("");
    };

    const openEditModal = (tier) => {
        setEditingTier(tier);

        setForm({
            tierName: tier.tierName || "",
            level: tier.level ?? "",

            minPoints: tier.minPoints ?? "",
            maxPoints: tier.maxPoints ?? "",
            cashReward: tier.cashReward ?? 0,
            giftReward: tier.giftReward || "",
            giftImageUrl: tier.giftImageUrl || "",
            giftImageFile: null,

            tierType: tier.tierType || "STANDARD",
            applicableTo: ["PAINTER"],
            minPurchase: tier.minPurchase ?? 0,
            rewardPointsMultiplier:
                tier.rewardPointsMultiplier ?? 1,
            cashbackPercentage:
                tier.cashbackPercentage ?? 0,

            benefits: {
                higherRewardPoints:
                    tier.benefits?.higherRewardPoints || false,
                exclusiveSchemes:
                    tier.benefits?.exclusiveSchemes || false,
                cashbackOffers:
                    tier.benefits?.cashbackOffers || false,
                earlyProductLaunchAccess:
                    tier.benefits?.earlyProductLaunchAccess || false,
                premiumSupport:
                    tier.benefits?.premiumSupport || false,
                birthdaySpecialPoints:
                    tier.benefits?.birthdaySpecialPoints || 0,
                anniversaryBonus:
                    tier.benefits?.anniversaryBonus || 0,
            },

            qualificationRules: {
                minAnnualPurchase:
                    tier.qualificationRules?.minAnnualPurchase || 0,
                otherConditions:
                    tier.qualificationRules?.otherConditions || "",
            },

            status: tier.status || "ACTIVE",
            description: tier.description || "",
            effectiveFrom: toDateInputValue(tier.effectiveFrom),
            effectiveTo: toDateInputValue(tier.effectiveTo),
        });

        setShowModal(true);
        setError("");
        setSuccess("");
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;

        setForm((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleBenefitChange = (name, value) => {
        setForm((prev) => ({
            ...prev,
            benefits: {
                ...prev.benefits,
                [name]: value,
            },
        }));
    };

    const handleRuleChange = (name, value) => {
        setForm((prev) => ({
            ...prev,
            qualificationRules: {
                ...prev.qualificationRules,
                [name]: value,
            },
        }));
    };

    // =====================================================
    // CREATE / UPDATE
    // =====================================================

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!form.tierName.trim()) {
            setError("Tier name is required");
            return;
        }

        const level = Number(form.level);
        if (!Number.isInteger(level) || level < 1) {
            setError("Enter a whole-number tier level of 1 or more");
            return;
        }

        const minPoints = Number(form.minPoints);
        const maxPoints = Number(form.maxPoints);
        if (
            form.minPoints === "" ||
            form.maxPoints === "" ||
            !Number.isInteger(minPoints) ||
            !Number.isInteger(maxPoints) ||
            minPoints < 0 ||
            maxPoints < minPoints
        ) {
            setError("Enter a valid whole-number points range");
            return;
        }

        const nonNegativeValues = [
            form.cashReward,
            form.minPurchase,
            form.rewardPointsMultiplier,
            form.cashbackPercentage,
            form.benefits.birthdaySpecialPoints,
            form.benefits.anniversaryBonus,
            form.qualificationRules.minAnnualPurchase,
        ];
        if (
            nonNegativeValues.some(
                (value) => value !== "" && (!Number.isFinite(Number(value)) || Number(value) < 0)
            )
        ) {
            setError("Reward, purchase and bonus values must be valid non-negative numbers");
            return;
        }

        if (Number(form.cashbackPercentage) > 100) {
            setError("Cashback percentage cannot exceed 100");
            return;
        }

        if (
            form.effectiveFrom &&
            form.effectiveTo &&
            form.effectiveFrom > form.effectiveTo
        ) {
            setError("Effective To must be on or after Effective From");
            return;
        }

        try {
            setSaving(true);
            setError("");
            setSuccess("");

            const payload = {
                tierName: form.tierName.trim(),
                level,

                minPoints,
                maxPoints,
                cashReward: Number(form.cashReward) || 0,
                giftReward: form.giftReward.trim() || "-",
                giftImageUrl: form.giftImageUrl,

                tierType: form.tierType,
                applicableTo: ["PAINTER"],

                minPurchase: Number(form.minPurchase) || 0,
                rewardPointsMultiplier: form.rewardPointsMultiplier === ""
                    ? 1
                    : Number(form.rewardPointsMultiplier),
                cashbackPercentage: form.cashbackPercentage === ""
                    ? 0
                    : Number(form.cashbackPercentage),

                benefits: {
                    ...form.benefits,
                    birthdaySpecialPoints:
                        Number(form.benefits.birthdaySpecialPoints) || 0,
                    anniversaryBonus:
                        Number(form.benefits.anniversaryBonus) || 0,
                },

                qualificationRules: {
                    minAnnualPurchase:
                        Number(
                            form.qualificationRules.minAnnualPurchase
                        ) || 0,
                    otherConditions:
                        form.qualificationRules.otherConditions || "",
                },

                status: form.status,
                description: form.description || "",
                effectiveFrom: form.effectiveFrom || null,
                effectiveTo: form.effectiveTo || null,
            };

            const url = editingTier
                ? `${API_URL}/${editingTier._id}`
                : API_URL;

            const method = editingTier ? "PUT" : "POST";
            const requestBody = new FormData();
            Object.entries(payload).forEach(([key, value]) => {
                requestBody.append(
                    key,
                    value !== null && typeof value === "object"
                        ? JSON.stringify(value)
                        : String(value ?? "")
                );
            });
            if (form.giftImageFile) {
                requestBody.append("giftImage", form.giftImageFile);
            }

            const response = await fetch(url, {
                method,
                headers: authHeaders(),
                body: requestBody,
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message ||
                    data.error ||
                    "Failed to save loyalty tier"
                );
            }

            setSuccess(
                editingTier
                    ? "Loyalty tier updated successfully"
                    : "Loyalty tier created successfully"
            );

            setShowModal(false);
            resetForm();

            await refreshData();
        } catch (err) {
            setError(err.message || "Something went wrong");
        } finally {
            setSaving(false);
        }
    };

    // =====================================================
    // DELETE
    // =====================================================

    const handleDelete = async (tier) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${tier.tierName}"?`
        );

        if (!confirmed) return;

        try {
            setError("");
            setSuccess("");

            const response = await fetch(
                `${API_URL}/${tier._id}`,
                {
                    method: "DELETE",
                    headers: authHeaders(),
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message ||
                    data.error ||
                    "Failed to delete loyalty tier"
                );
            }

            setSuccess("Loyalty tier deleted successfully");

            await refreshData();
        } catch (err) {
            setError(err.message || "Failed to delete loyalty tier");
        }
    };

    // =====================================================
    // STATUS
    // =====================================================

    const handleStatusChange = async (tier) => {
        const newStatus =
            tier.status === "ACTIVE"
                ? "INACTIVE"
                : "ACTIVE";

        try {
            setStatusUpdatingId(tier._id);
            setError("");
            setSuccess("");

            const response = await fetch(
                `${API_URL}/${tier._id}/status`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        ...authHeaders(),
                    },
                    body: JSON.stringify({
                        status: newStatus,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message ||
                    data.error ||
                    "Failed to update status"
                );
            }

            setSuccess(
                `Tier ${newStatus.toLowerCase()} successfully`
            );

            await refreshData();
        } catch (err) {
            setError(
                err.message || "Failed to update tier status"
            );
        } finally {
            setStatusUpdatingId("");
        }
    };

    // =====================================================
    // VIEW
    // =====================================================

    const openViewModal = (tier) => {
        setViewingTier(tier);
        setShowViewModal(true);
    };

    // =====================================================
    // RESET FILTERS
    // =====================================================

    const resetFilters = () => {
        setSearch("");
        setStatusFilter("ALL");
        setTypeFilter("ALL");
        setCustomerFilter("ALL");
    };

    const scrollToTierList = () => {
        document.getElementById("loyalty-tiers-table")?.scrollIntoView({
            behavior: "smooth",
            block: "start",
        });
    };

    // =====================================================
    // BENEFITS COUNT
    // =====================================================

    const getBenefitsCount = (tier) => {
        if (!tier.benefits) return 0;

        const booleanBenefits = [
            "higherRewardPoints",
            "exclusiveSchemes",
            "cashbackOffers",
            "earlyProductLaunchAccess",
            "premiumSupport",
        ];

        return booleanBenefits.filter(
            (key) => tier.benefits[key]
        ).length;
    };

    return (
        <div className="loyalty-tier-page">

            {/* =================================================
          HEADER
      ================================================= */}

            <div className="loyalty-page-header">
                <div>
                    <h1>Loyalty Tier Management</h1>
                    <p>
                        Configure customer loyalty tiers, benefits and
                        qualification rules.
                    </p>
                </div>

                <div className="header-actions">
                    <button
                        className="btn-secondary"
                        onClick={refreshData}
                        disabled={loading}
                    >
                        <RefreshCw size={17} />
                        Refresh
                    </button>

                    <button
                        className="btn-primary"
                        onClick={openAddModal}
                    >
                        <Plus size={18} />
                        Add New Tier
                    </button>
                </div>
            </div>

            {error && (
                <div className="loyalty-feedback error" role="alert">
                    {error}
                </div>
            )}
            {success && (
                <div className="loyalty-feedback success" role="status">
                    {success}
                </div>
            )}

            {/* =================================================
          STATS
      ================================================= */}

            <div className="loyalty-stats-grid">

                <div className="loyalty-stat-card">
                    <div className="stat-icon">
                        <Award size={22} />
                    </div>

                    <div>
                        <span>Total Tiers</span>
                        <strong>{stats.total ?? tiers.length}</strong>
                    </div>
                </div>

                <div className="loyalty-stat-card">
                    <div className="stat-icon">
                        <Check size={22} />
                    </div>

                    <div>
                        <span>Active Tiers</span>
                        <strong>{stats.active ?? 0}</strong>
                    </div>
                </div>

                <div className="loyalty-stat-card">
                    <div className="stat-icon">
                        <ShieldCheck size={22} />
                    </div>

                    <div>
                        <span>Inactive Tiers</span>
                        <strong>{stats.inactive ?? 0}</strong>
                    </div>
                </div>

                <div className="loyalty-stat-card">
                    <div className="stat-icon">
                        <Users size={22} />
                    </div>

                    <div>
                        <span>Customer Types</span>
                        <strong>3</strong>
                    </div>
                </div>

            </div>

            <div className="product-points-card">
                <div className="section-header product-points-header">
                    <div>
                        <h2>Spark Club Product Point Chart</h2>
                        <p>
                            Set points by product for 10L and 20L buckets. These
                            values are applied to new QR codes and credited when
                            a painter verifies the code.
                        </p>
                    </div>
                    <span className="product-points-note">
                        Image chart defaults are editable
                    </span>
                </div>

                {unsupportedProducts.length > 0 && (
                    <div className="product-points-unsupported-note" role="status">
                        {unsupportedProducts.length} active catalogue product
                        {unsupportedProducts.length === 1 ? " is" : "s are"} not
                        shown because this chart supports only 10L and 20L
                        products:{" "}
                        {unsupportedProducts
                            .slice(0, 3)
                            .map(
                                (product) =>
                                    `${product.productName} (${product.packingSize})`
                            )
                            .join(", ")}
                        {unsupportedProducts.length > 3
                            ? `, and ${unsupportedProducts.length - 3} more`
                            : ""}
                        .
                    </div>
                )}

                <div className="product-points-table-wrap">
                    <table className="product-points-table">
                        <thead>
                            <tr>
                                <th>Product Name</th>
                                <th>Product Points: 20L Buckets</th>
                                <th>Product Points: 10L Buckets</th>
                                <th>Linked Catalogue Products</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {productPointsLoading ? (
                                <tr>
                                    <td colSpan="5" className="product-points-empty">
                                        Loading product point chart...
                                    </td>
                                </tr>
                            ) : productPointRules.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="product-points-empty">
                                        No active products or point rules found.
                                    </td>
                                </tr>
                            ) : (
                                productPointRules.map((rule) => {
                                    const saving = savingPointKey === rule.productKey;
                                    const canSave =
                                        rule.points10L !== "" &&
                                        rule.points20L !== "" &&
                                        Number.isInteger(Number(rule.points10L)) &&
                                        Number(rule.points10L) >= 0 &&
                                        Number.isInteger(Number(rule.points20L)) &&
                                        Number(rule.points20L) >= 0;

                                    return (
                                        <tr key={rule.productKey}>
                                            <td>
                                                <strong>{rule.productName}</strong>
                                                <small>
                                                    {rule.configured
                                                        ? rule.isDefault
                                                            ? "Using chart values from the client image"
                                                            : "Saved product point rule"
                                                        : "Set both bucket values to enable QR point calculation"}
                                                </small>
                                            </td>
                                            <td>
                                                <input
                                                    aria-label={`${rule.productName} 20L points`}
                                                    className="product-points-input"
                                                    type="number"
                                                    min="0"
                                                    step="1"
                                                    value={rule.points20L ?? ""}
                                                    onChange={(event) =>
                                                        updateProductPointDraft(
                                                            rule.productKey,
                                                            "points20L",
                                                            event.target.value
                                                        )
                                                    }
                                                />
                                            </td>
                                            <td>
                                                <input
                                                    aria-label={`${rule.productName} 10L points`}
                                                    className="product-points-input"
                                                    type="number"
                                                    min="0"
                                                    step="1"
                                                    value={rule.points10L ?? ""}
                                                    onChange={(event) =>
                                                        updateProductPointDraft(
                                                            rule.productKey,
                                                            "points10L",
                                                            event.target.value
                                                        )
                                                    }
                                                />
                                            </td>
                                            <td>
                                                {rule.products?.length ? (
                                                    <div className="product-points-catalogue">
                                                        {rule.products.map((product) => (
                                                            <span key={product._id}>
                                                                {product.productName}
                                                                {product.packingSize
                                                                    ? ` - ${product.packingSize}`
                                                                    : ""}
                                                            </span>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="product-points-unlinked">
                                                        Configure matching catalogue product
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="product-points-save"
                                                    disabled={!canSave || saving}
                                                    onClick={() =>
                                                        saveProductPointRule(rule)
                                                    }
                                                >
                                                    {saving ? "Saving..." : "Save"}
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className="spark-club-extra-charts">
                <section className="product-points-card spark-club-cash-chart">
                    <div className="section-header product-points-header">
                        <div>
                            <h2>Direct Cash Rewards</h2>
                            <p>Painter direct cashback rewards by product category and bucket size.</p>
                        </div>
                        <div className="tier-reward-section-actions">
                            <span className="product-points-note">Cash scan reward chart</span>
                            <button
                                type="button"
                                className="tier-reward-add-btn"
                                onClick={() => openRewardEditor("direct-cash")}
                            >
                                <Plus size={14} />
                                Add Reward
                            </button>
                        </div>
                    </div>
                    <div className="product-points-table-wrap">
                        <table className="product-points-table">
                            <thead>
                                <tr>
                                    <th>Category</th>
                                    <th>Product</th>
                                    <th>20 Ltr. Cash</th>
                                    <th>10 Ltr. Cash</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {directCashRewardChart.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="empty-row">No direct cash rewards configured.</td>
                                    </tr>
                                ) : directCashRewardChart.map((item) => (
                                    <tr key={item._id}>
                                        <td><strong>{item.category}</strong></td>
                                        <td>{item.product}</td>
                                        <td>₹{Number(item.cash20L || 0).toLocaleString("en-IN")}</td>
                                        <td>
                                            {item.cash10L === "-"
                                                ? "-"
                                                : `₹${Number(item.cash10L || 0).toLocaleString("en-IN")}`}
                                        </td>
                                        <td>
                                            <div className="tier-reward-row-actions">
                                                <button
                                                    type="button"
                                                    aria-label={`Edit ${item.product} direct cash reward`}
                                                    title="Edit reward"
                                                    disabled={Boolean(rewardDeletingId)}
                                                    onClick={() => openRewardEditor("direct-cash", item)}
                                                >
                                                    <Edit size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    aria-label={`Delete ${item.product} direct cash reward`}
                                                    title="Delete reward"
                                                    disabled={Boolean(rewardDeletingId)}
                                                    onClick={() => handleDeleteReward("direct-cash", item)}
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>

                <section className="product-points-card spark-club-feedback-chart">
                    <div className="section-header product-points-header">
                        <div>
                            <h2>Voice of Painter Rewards</h2>
                            <p>Rewards for feedback and painter voice submissions.</p>
                        </div>
                        <button
                            type="button"
                            className="tier-reward-add-btn"
                            onClick={() => openRewardEditor("voice-of-painter")}
                        >
                            <Plus size={14} />
                            Add Reward
                        </button>
                    </div>
                    <div className="product-points-table-wrap">
                        <table className="product-points-table">
                            <thead>
                                <tr>
                                    <th>Feedback Count</th>
                                    <th>Reward</th>
                                    <th>Benefit</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {voiceMilestones.length === 0 ? (
                                    <tr>
                                        <td colSpan="4" className="empty-row">No Voice of Painter rewards configured.</td>
                                    </tr>
                                ) : voiceMilestones.map((item) => (
                                    <tr key={item._id}>
                                        <td><strong>{item.feedbackCount} Feedback</strong></td>
                                        <td>{item.reward}</td>
                                        <td>{item.benefit}</td>
                                        <td>
                                            <div className="tier-reward-row-actions">
                                                <button
                                                    type="button"
                                                    aria-label={`Edit ${item.feedbackCount} feedback reward`}
                                                    title="Edit reward"
                                                    disabled={Boolean(rewardDeletingId)}
                                                    onClick={() => openRewardEditor("voice-of-painter", item)}
                                                >
                                                    <Edit size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    aria-label={`Delete ${item.feedbackCount} feedback reward`}
                                                    title="Delete reward"
                                                    disabled={Boolean(rewardDeletingId)}
                                                    onClick={() => handleDeleteReward("voice-of-painter", item)}
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>

            {/* =================================================
          FILTERS
      ================================================= */}

            <div className="loyalty-filter-card">

                {/* <div className="filter-title">
                    <Filter size={18} />
                    <span>Filters</span>
                </div> */}

                <div className="loyalty-filter-row">

                    <div className="search-box">
                        <Search size={17} />

                        <input
                            type="text"
                            placeholder="Search tier..."
                            value={search}
                            onChange={(e) =>
                                setSearch(e.target.value)
                            }
                        />
                    </div>

                    <div className="select-box">
                        <select
                            value={statusFilter}
                            onChange={(e) =>
                                setStatusFilter(e.target.value)
                            }
                        >
                            <option value="ALL">All Status</option>

                            {statusOptions.map((status) => (
                                <option key={status} value={status}>
                                    {status}
                                </option>
                            ))}
                        </select>

                        <ChevronDown size={16} />
                    </div>

                    <div className="select-box">
                        <select
                            value={typeFilter}
                            onChange={(e) =>
                                setTypeFilter(e.target.value)
                            }
                        >
                            <option value="ALL">All Tier Types</option>

                            {tierTypes.map((type) => (
                                <option key={type._id} value={type.typeName}>
                                    {type.typeName}
                                </option>
                            ))}
                        </select>

                        <ChevronDown size={16} />
                    </div>

                    <div className="select-box">
                        <select
                            value={customerFilter}
                            onChange={(e) =>
                                setCustomerFilter(e.target.value)
                            }
                        >
                            <option value="ALL">
                                All Customer Types
                            </option>

                            {customerTypes.map((type) => (
                                <option key={type} value={type}>
                                    {type}
                                </option>
                            ))}
                        </select>

                        <ChevronDown size={16} />
                    </div>

                    <button
                        className="reset-filter-btnn"
                        onClick={resetFilters}
                    >
                        Reset
                    </button>

                </div>
            </div>

            {/* =================================================
          TIER TABLE
      ================================================= */}

            <div className="loyalty-table-card" id="loyalty-tiers-table">

                <div className="section-header">
                    <div>
                        <h2>Loyalty Tiers</h2>
                        <p>
                            {filteredTiers.length} tier
                            {filteredTiers.length !== 1 ? "s" : ""} found
                        </p>
                    </div>

                    <button
                        type="button"
                        className="small-add-btn"
                        onClick={openAddModal}
                    >
                        <Plus size={16} />
                        Add Tier
                    </button>
                </div>

                {loading ? (
                    <div className="table-loading">
                        <RefreshCw className="loading-icon" size={25} />
                        <span>Loading loyalty tiers...</span>
                    </div>
                ) : filteredTiers.length === 0 ? (
                    <div className="empty-state">
                        <Award size={42} />
                        <h3>No Loyalty Tiers Found</h3>
                        <p>
                            Add your first loyalty tier to get started.
                        </p>

                        <button
                            type="button"
                            className="btn-primary"
                            onClick={openAddModal}
                        >
                            <Plus size={17} />
                            Add New Tier
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="table-wrapper">

                            <table className="loyalty-table">

                                <thead>
                                    <tr>
                                        <th>Tier</th>
                                        <th>Level</th>
                                        <th>Type</th>
                                        <th>Points Slab</th>
                                        <th>Cash Reward</th>
                                        <th>Gift Reward</th>
                                        <th>Applicable To</th>
                                        <th>Min. Purchase</th>
                                        <th>Reward Multiplier</th>
                                        <th>Cashback</th>
                                        <th>Benefits</th>
                                        <th>Status</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>

                                <tbody>

                                    {paginatedTiers.map((tier) => (
                                        <tr key={tier._id}>

                                            <td>
                                                <div className="tier-name-cell">
                                                    <div className="tier-avatar">
                                                        {tier.level === 1 ? (
                                                            <Award size={19} />
                                                        ) : tier.level === 2 ? (
                                                            <Star size={19} />
                                                        ) : (
                                                            <Crown size={19} />
                                                        )}
                                                    </div>

                                                    <div>
                                                        <strong>
                                                            {tier.tierName}
                                                        </strong>

                                                        {tier.description && (
                                                            <small>
                                                                {tier.description}
                                                            </small>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>

                                            <td>
                                                <span className="level-badge">
                                                    Level {tier.level}
                                                </span>
                                            </td>

                                            <td>
                                                <span className="type-badge">
                                                    {tier.tierType}
                                                </span>
                                            </td>

                                            <td>
                                                {Number(tier.minPoints || 0).toLocaleString("en-IN")}
                                                {" - "}
                                                {Number(tier.maxPoints || 0).toLocaleString("en-IN")}
                                            </td>

                                            <td>
                                                ₹{Number(tier.cashReward || 0).toLocaleString("en-IN")}
                                            </td>

                                            <td>
                                                {tier.giftReward || "-"}
                                                {tier.giftImageUrl && (
                                                    <img
                                                        className="loyalty-table-gift-image"
                                                        src={tier.giftImageUrl}
                                                        alt={`${tier.giftReward || "Gift"} preview`}
                                                    />
                                                )}
                                            </td>

                                            <td>
                                                <div className="customer-tags">
                                                    {(tier.applicableTo || []).map(
                                                        (type) => (
                                                            <span key={type}>
                                                                {type}
                                                            </span>
                                                        )
                                                    )}
                                                </div>
                                            </td>

                                            <td>
                                                ₹
                                                {Number(
                                                    tier.minPurchase || 0
                                                ).toLocaleString("en-IN")}
                                            </td>

                                            <td>
                                                <strong>
                                                    {tier.rewardPointsMultiplier}x
                                                </strong>
                                            </td>

                                            <td>
                                                <strong>
                                                    {tier.cashbackPercentage}%
                                                </strong>
                                            </td>

                                            <td>
                                                <span className="benefit-count">
                                                    <Gift size={14} />
                                                    {getBenefitsCount(tier)}
                                                </span>
                                            </td>

                                            <td>
                                                <button
                                                    type="button"
                                                    className={`status-toggle ${tier.status === "ACTIVE"
                                                        ? "active"
                                                        : "inactive"
                                                        }`}
                                                    disabled={statusUpdatingId === tier._id}
                                                    onClick={() =>
                                                        handleStatusChange(tier)
                                                    }
                                                >
                                                    <span />
                                                    {statusUpdatingId === tier._id
                                                        ? "Updating..."
                                                        : tier.status}
                                                </button>
                                            </td>

                                            <td>
                                                <div className="action-buttons">

                                                    <button
                                                        type="button"
                                                        className="icon-btn view"
                                                        title="View"
                                                        onClick={() =>
                                                            openViewModal(tier)
                                                        }
                                                    >
                                                        <Eye size={17} />
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="icon-btn edit"
                                                        title="Edit"
                                                        onClick={() =>
                                                            openEditModal(tier)
                                                        }
                                                    >
                                                        <Edit size={17} />
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="icon-btn delete"
                                                        title="Delete"
                                                        onClick={() =>
                                                            handleDelete(tier)
                                                        }
                                                    >
                                                        <Trash2 size={17} />
                                                    </button>

                                                </div>
                                            </td>

                                        </tr>
                                    ))}

                                </tbody>

                            </table>
                        </div>

                        <div className="loyalty-pagination">
                            <span>
                                Showing{" "}
                                {filteredTiers.length === 0
                                    ? 0
                                    : (currentPage - 1) * PAGE_SIZE + 1}{" "}
                                to{" "}
                                {Math.min(
                                    currentPage * PAGE_SIZE,
                                    filteredTiers.length
                                )}{" "}
                                of {filteredTiers.length} entries
                            </span>

                            <div className="loyalty-pagination-controls">
                                <button
                                    type="button"
                                    disabled={currentPage === 1}
                                    onClick={() =>
                                        setCurrentPage((page) => page - 1)
                                    }
                                >
                                    <ChevronLeft size={15} />
                                </button>

                                {Array.from(
                                    { length: totalPages },
                                    (_, index) => index + 1
                                ).map((page) => (
                                    <button
                                        type="button"
                                        key={page}
                                        className={currentPage === page ? "active" : ""}
                                        onClick={() => setCurrentPage(page)}
                                    >
                                        {page}
                                    </button>
                                ))}

                                <button
                                    type="button"
                                    disabled={currentPage === totalPages}
                                    onClick={() =>
                                        setCurrentPage((page) => page + 1)
                                    }
                                >
                                    <ChevronRight size={15} />
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* =================================================
          BOTTOM CONTENT - FIGMA LAYOUT
      ================================================= */}

            <div className="loyalty-main-layout">

                {/* LEFT CONTENT */}
                <div className="loyalty-left-content">

                    {/* TIER BENEFITS COMPARISON */}
                    <div className="tier-benefits-comparison-card">

                        <div className="section-header">
                            <div>
                                <h2>Tier Benefits Comparison</h2>
                                <p>Compare configured benefits across loyalty tiers</p>
                            </div>
                        </div>

                        <div className="comparison-table-wrapper">
                            {tiers.length === 0 ? (
                                <div className="summary-empty">
                                    No tiers configured
                                </div>
                            ) : (
                                <table className="comparison-table">

                                    <thead>
                                        <tr>
                                            <th>Benefits / Features</th>

                                            {tiers
                                                .slice()
                                                .sort(
                                                    (a, b) =>
                                                        Number(a.level || 0) -
                                                        Number(b.level || 0)
                                                )
                                                .map((tier) => (
                                                    <th key={tier._id}>
                                                        <div className="comparison-tier-header">
                                                            <span className="comparison-tier-icon">
                                                                {tier.level === 1 ? (
                                                                    <Award size={16} />
                                                                ) : tier.level === 2 ? (
                                                                    <Star size={16} />
                                                                ) : (
                                                                    <Crown size={16} />
                                                                )}
                                                            </span>
                                                            <span>{tier.tierName}</span>
                                                        </div>
                                                    </th>
                                                ))}
                                        </tr>
                                    </thead>

                                    <tbody>

                                        <tr>
                                            <td>Reward Points Multiplier</td>
                                            {tiers
                                                .slice()
                                                .sort(
                                                    (a, b) =>
                                                        Number(a.level || 0) -
                                                        Number(b.level || 0)
                                                )
                                                .map((tier) => (
                                                    <td key={tier._id}>
                                                        <strong>
                                                            {tier.rewardPointsMultiplier ?? 1}x
                                                        </strong>
                                                    </td>
                                                ))}
                                        </tr>

                                        <tr>
                                            <td>Cashback</td>
                                            {tiers
                                                .slice()
                                                .sort(
                                                    (a, b) =>
                                                        Number(a.level || 0) -
                                                        Number(b.level || 0)
                                                )
                                                .map((tier) => (
                                                    <td key={tier._id}>
                                                        <strong>
                                                            {tier.cashbackPercentage ?? 0}%
                                                        </strong>
                                                    </td>
                                                ))}
                                        </tr>

                                        {[
                                            ["exclusiveSchemes", "Exclusive Schemes"],
                                            ["earlyProductLaunchAccess", "Early Product Launch Access"],
                                            ["premiumSupport", "Premium Support"],
                                        ].map(([key, label]) => (
                                            <tr key={key}>
                                                <td>{label}</td>

                                                {tiers
                                                    .slice()
                                                    .sort(
                                                        (a, b) =>
                                                            Number(a.level || 0) -
                                                            Number(b.level || 0)
                                                    )
                                                    .map((tier) => (
                                                        <td key={tier._id}>
                                                            {tier.benefits?.[key] ? (
                                                                <span className="comparison-check">
                                                                    ✓
                                                                </span>
                                                            ) : (
                                                                <span className="comparison-cross">
                                                                    ×
                                                                </span>
                                                            )}
                                                        </td>
                                                    ))}
                                            </tr>
                                        ))}

                                        <tr>
                                            <td>Points Slab</td>
                                            {tiers
                                                .slice()
                                                .sort(
                                                    (a, b) =>
                                                        Number(a.level || 0) -
                                                        Number(b.level || 0)
                                                )
                                                .map((tier) => (
                                                    <td key={tier._id}>
                                                        {Number(tier.minPoints || 0).toLocaleString("en-IN")}
                                                        {" - "}
                                                        {Number(tier.maxPoints || 0).toLocaleString("en-IN")}
                                                    </td>
                                                ))}
                                        </tr>

                                        <tr>
                                            <td>Cash Reward</td>
                                            {tiers
                                                .slice()
                                                .sort(
                                                    (a, b) =>
                                                        Number(a.level || 0) -
                                                        Number(b.level || 0)
                                                )
                                                .map((tier) => (
                                                    <td key={tier._id}>
                                                        ₹{Number(tier.cashReward || 0).toLocaleString("en-IN")}
                                                    </td>
                                                ))}
                                        </tr>

                                        <tr>
                                            <td>Gift Reward</td>
                                            {tiers
                                                .slice()
                                                .sort(
                                                    (a, b) =>
                                                        Number(a.level || 0) -
                                                        Number(b.level || 0)
                                                )
                                                .map((tier) => (
                                                    <td key={tier._id}>
                                                        {tier.giftReward || "-"}
                                                    </td>
                                                ))}
                                        </tr>

                                        <tr>
                                            <td>Birthday Special Points</td>
                                            {tiers
                                                .slice()
                                                .sort(
                                                    (a, b) =>
                                                        Number(a.level || 0) -
                                                        Number(b.level || 0)
                                                )
                                                .map((tier) => (
                                                    <td key={tier._id}>
                                                        {Number(
                                                            tier.benefits?.birthdaySpecialPoints || 0
                                                        )}{" "}
                                                        Pts
                                                    </td>
                                                ))}
                                        </tr>

                                        <tr>
                                            <td>Anniversary Bonus</td>
                                            {tiers
                                                .slice()
                                                .sort(
                                                    (a, b) =>
                                                        Number(a.level || 0) -
                                                        Number(b.level || 0)
                                                )
                                                .map((tier) => (
                                                    <td key={tier._id}>
                                                        {Number(
                                                            tier.benefits?.anniversaryBonus || 0
                                                        )}{" "}
                                                        Pts
                                                    </td>
                                                ))}
                                        </tr>

                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>


                    {/* TIER QUALIFICATION RULES */}
                    <div className="tier-qualification-card">

                        <div className="section-header">
                            <div>
                                <h2>Tier Qualification Rules (Summary)</h2>
                                <p>Configured qualification rules for each tier</p>
                            </div>
                        </div>

                        <div className="qualification-summary-list">

                            {tiers
                                .slice()
                                .sort(
                                    (a, b) =>
                                        Number(a.level || 0) -
                                        Number(b.level || 0)
                                )
                                .map((tier, index) => (
                                    <div
                                        className="qualification-summary-item"
                                        key={tier._id}
                                    >

                                        <div className="qualification-number">
                                            {index + 1}
                                        </div>

                                        <div className="qualification-content">

                                            <div className="qualification-title">
                                                <strong>
                                                    Level {tier.level} - {tier.tierName}
                                                </strong>
                                            </div>

                                            <div className="qualification-box">

                                                <div>
                                                    <span>Points Slab</span>
                                                    <strong>
                                                        {Number(
                                                            tier.minPoints || 0
                                                        ).toLocaleString("en-IN")}
                                                        {" - "}
                                                        {Number(
                                                            tier.maxPoints || 0
                                                        ).toLocaleString("en-IN")}
                                                    </strong>
                                                </div>

                                                <div>
                                                    <span>Cash Reward</span>
                                                    <strong>
                                                        ₹
                                                        {Number(
                                                            tier.cashReward || 0
                                                        ).toLocaleString("en-IN")}
                                                    </strong>
                                                </div>

                                                <div>
                                                    <span>Gift Reward</span>
                                                    <strong>
                                                        {tier.giftReward || "-"}
                                                    </strong>
                                                </div>

                                                <div>
                                                    <span>Min. Annual Purchase</span>
                                                    <strong>
                                                        ₹
                                                        {Number(
                                                            tier.qualificationRules
                                                                ?.minAnnualPurchase || 0
                                                        ).toLocaleString("en-IN")}
                                                    </strong>
                                                </div>

                                                <div>
                                                    <span>Other Conditions</span>
                                                    <strong>
                                                        {tier.qualificationRules
                                                            ?.otherConditions ||
                                                            "No additional conditions"}
                                                    </strong>
                                                </div>

                                            </div>

                                        </div>

                                    </div>
                                ))}

                            {tiers.length === 0 && (
                                <div className="summary-empty">
                                    No qualification rules configured
                                </div>
                            )}

                        </div>

                        <div className="qualification-footer">
                            <button
                                type="button"
                                className="btn-secondary"
                                onClick={scrollToTierList}
                            >
                                <SlidersHorizontal size={16} />
                                Manage Tier Rules
                            </button>
                        </div>

                    </div>

                </div>


                {/* RIGHT SIDEBAR */}
                <div className="loyalty-right-sidebar">

                    {/* TIER BENEFITS OVERVIEW */}
                    <div className="benefits-card">

                        <div className="section-header">
                            <div>
                                <h2>Tier Benefits Overview</h2>
                                <p>Benefits available in loyalty programme</p>
                            </div>
                        </div>

                        <div className="benefit-list">

                            {[
                                {
                                    icon: TrendingUp,
                                    title: "Higher Reward Points",
                                    description: "Earn more points on every purchase",
                                    key: "higherRewardPoints",
                                },
                                {
                                    icon: Gift,
                                    title: "Exclusive Schemes",
                                    description: "Access to member-only schemes",
                                    key: "exclusiveSchemes",
                                },
                                {
                                    icon: Star,
                                    title: "Cashback Offers",
                                    description: "Higher cashback on eligible purchases",
                                    key: "cashbackOffers",
                                },
                                {
                                    icon: Crown,
                                    title: "Early Product Launch Access",
                                    description: "Be the first to try new products",
                                    key: "earlyProductLaunchAccess",
                                },
                                {
                                    icon: ShieldCheck,
                                    title: "Premium Support",
                                    description: "Priority support and faster resolution",
                                    key: "premiumSupport",
                                },
                            ].map((benefit) => {
                                const Icon = benefit.icon;

                                const configured = tiers.some(
                                    (tier) => tier.benefits?.[benefit.key]
                                );

                                return (
                                    <div
                                        className="benefit-overview-item"
                                        key={benefit.key}
                                    >
                                        <div className="benefit-icon">
                                            <Icon size={16} />
                                        </div>

                                        <div className="benefit-overview-content">
                                            <strong>{benefit.title}</strong>
                                            <span>{benefit.description}</span>
                                        </div>

                                        <span
                                            className={
                                                configured
                                                    ? "benefit-configured"
                                                    : "benefit-not-configured"
                                            }
                                        >
                                            {configured ? "✓" : "—"}
                                        </span>
                                    </div>
                                );
                            })}

                        </div>
                    </div>


                    {/* QUICK ACTIONS */}
                    <div className="quick-actions-card">

                        <div className="section-header">
                            <div>
                                <h2>Quick Actions</h2>
                                <p>Manage loyalty tiers quickly</p>
                            </div>
                        </div>

                        <div className="quick-actions-list">

                            <button
                                type="button"
                                className="quick-action-item"
                                onClick={openAddModal}
                            >
                                <div className="quick-action-icon">
                                    <Plus size={17} />
                                </div>

                                <div>
                                    <strong>Add New Tier</strong>
                                    <span>Create a new loyalty tier</span>
                                </div>
                            </button>


                            <button
                                type="button"
                                className="quick-action-item"
                                onClick={scrollToTierList}
                            >
                                <div className="quick-action-icon">
                                    <SlidersHorizontal size={17} />
                                </div>

                                <div>
                                    <strong>Manage Tier Rules</strong>
                                    <span>Jump to tiers to view or edit configured rules</span>
                                </div>
                            </button>


                            <button
                                type="button"
                                className="quick-action-item"
                                onClick={() => {
                                    if (tiers.length > 0) {
                                        openViewModal(
                                            tiers
                                                .slice()
                                                .sort(
                                                    (a, b) =>
                                                        Number(a.level || 0) -
                                                        Number(b.level || 0)
                                                )[0]
                                        );
                                    } else {
                                        setError("No loyalty tiers are configured yet");
                                    }
                                }}
                            >
                                <div className="quick-action-icon">
                                    <Eye size={17} />
                                </div>

                                <div>
                                    <strong>View Tier Details</strong>
                                    <span>View the first configured tier</span>
                                </div>
                            </button>


                            <button
                                type="button"
                                className="quick-action-item"
                                onClick={() => {
                                    const rows = tiers.map((tier) =>
                                        [
                                            tier.tierName,
                                            tier.level,
                                            tier.tierType,
                                            tier.minPoints,
                                            tier.maxPoints,
                                            tier.cashReward || 0,
                                            tier.giftReward || "-",
                                            (tier.applicableTo || []).join(" / "),
                                            tier.minPurchase || 0,
                                            tier.rewardPointsMultiplier ?? 1,
                                            tier.cashbackPercentage || 0,
                                            tier.benefits?.birthdaySpecialPoints || 0,
                                            tier.benefits?.anniversaryBonus || 0,
                                            tier.effectiveFrom
                                                ? toDateInputValue(tier.effectiveFrom)
                                                : "",
                                            tier.effectiveTo
                                                ? toDateInputValue(tier.effectiveTo)
                                                : "",
                                            tier.status,
                                            tier.description || "",
                                        ]
                                            .map((value) =>
                                                `"${String(value).replace(/"/g, '""')}"`
                                            )
                                            .join(",")
                                    );

                                    const csv = [
                                        "Tier Name,Level,Tier Type,Minimum Points,Maximum Points,Cash Reward,Gift Reward,Applicable To,Minimum Purchase,Reward Multiplier,Cashback,Birthday Points,Anniversary Bonus,Effective From,Effective To,Status,Description",
                                        ...rows,
                                    ].join("\n");

                                    const blob = new Blob([csv], {
                                        type: "text/csv;charset=utf-8;",
                                    });

                                    const url =
                                        URL.createObjectURL(blob);

                                    const link =
                                        document.createElement("a");

                                    link.href = url;
                                    link.download =
                                        "loyalty-tier-report.csv";

                                    document.body.appendChild(link);
                                    link.click();
                                    link.remove();

                                    window.setTimeout(
                                        () => URL.revokeObjectURL(url),
                                        0
                                    );
                                }}
                            >
                                <div className="quick-action-icon">
                                    <Download size={17} />
                                </div>

                                <div>
                                    <strong>Download Tier Report</strong>
                                    <span>Download loyalty tier report</span>
                                </div>
                            </button>

                        </div>
                    </div>


                    {/* TODAY'S SUMMARY */}
                    <div className="todays-summary-card">

                        <div className="section-header">
                            <div>
                                <h2>Today's Summary</h2>
                            </div>
                        </div>

                        <div className="today-summary-list">

                            <div className="today-summary-row">
                                <span>New Customers Added</span>
                                <strong>—</strong>
                            </div>

                            <div className="today-summary-row">
                                <span>Upgraded to Higher Tier</span>
                                <strong>—</strong>
                            </div>

                            <div className="today-summary-row">
                                <span>Downgraded Customers</span>
                                <strong>—</strong>
                            </div>

                            <div className="today-summary-row">
                                <span>Reward Points Redeemed</span>
                                <strong>—</strong>
                            </div>

                        </div>

                        <div className="today-summary-note">
                            Customer activity data is not provided by the current
                            loyalty-tier API.
                        </div>

                    </div>

                </div>

            </div>

            {/* =================================================
          ADD / EDIT MODAL
      ================================================= */}

            {showModal && (
                <div
                    className="loyalty-modal-overlay"
                    onClick={() => {
                        setShowModal(false);
                        resetForm();
                    }}
                >

                    <div
                        className="loyalty-modal"
                        onClick={(e) =>
                            e.stopPropagation()
                        }
                    >

                        <div className="modal-header">
                            <div>
                                <h2>
                                    {editingTier
                                        ? "Edit Loyalty Tier"
                                        : "Add New Loyalty Tier"}
                                </h2>

                                <p>
                                    Configure tier rules and benefits.
                                </p>
                            </div>

                            <button
                                type="button"
                                className="modal-close"
                                onClick={() => {
                                    setShowModal(false);
                                    resetForm();
                                }}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit}>

                            <div className="modal-body">

                                {/* BASIC DETAILS */}

                                <div className="form-section">
                                    <h3>Basic Details</h3>

                                    <div className="form-grid">

                                        <div className="form-group">
                                            <label>
                                                Tier Name *
                                            </label>

                                            <input
                                                name="tierName"
                                                value={form.tierName}
                                                onChange={handleInputChange}
                                                placeholder="OnePlus"
                                            />
                                        </div>

                                        <div className="form-group">
                                            <label>
                                                Level *
                                            </label>

                                            <input
                                                type="number"
                                                min="1"
                                                name="level"
                                                value={form.level}
                                                onChange={handleInputChange}
                                                placeholder="e.g. 1"
                                            />
                                        </div>

                                        <div className="form-group">
                                            <label>Tier Type</label>

                                            <div style={{ display: "flex", gap: "8px" }}>
                                                <select
                                                    name="tierType"
                                                    value={form.tierType}
                                                    onChange={handleInputChange}
                                                    style={{ flex: 1 }}
                                                >
                                                    <option value="">Select Tier Type</option>

                                                    {form.tierType &&
                                                        !tierTypes.some(
                                                            (type) => type.typeName === form.tierType
                                                        ) && (
                                                            <option value={form.tierType}>
                                                                {form.tierType}
                                                            </option>
                                                        )}

                                                    {tierTypes.map((type) => (
                                                        <option key={type._id} value={type.typeName}>
                                                            {type.typeName}
                                                        </option>
                                                    ))}
                                                </select>

                                                <button
                                                    type="button"
                                                    className="btn-secondary"
                                                    onClick={handleCreateTierType}
                                                >
                                                    <Plus size={16} />
                                                    Add Type
                                                </button>
                                            </div>
                                        </div>

                                        <div className="form-group">
                                            <label>
                                                Status
                                            </label>

                                            <select
                                                name="status"
                                                value={form.status}
                                                onChange={handleInputChange}
                                            >
                                                {statusOptions.map(
                                                    (status) => (
                                                        <option
                                                            key={status}
                                                            value={status}
                                                        >
                                                            {status}
                                                        </option>
                                                    )
                                                )}
                                            </select>
                                        </div>

                                        <div className="form-group">
                                            <label>Effective From</label>
                                            <input
                                                type="date"
                                                name="effectiveFrom"
                                                value={form.effectiveFrom}
                                                onChange={handleInputChange}
                                            />
                                        </div>

                                        <div className="form-group">
                                            <label>Effective To</label>
                                            <input
                                                type="date"
                                                name="effectiveTo"
                                                value={form.effectiveTo}
                                                onChange={handleInputChange}
                                            />
                                        </div>

                                    </div>

                                    <div className="form-group">
                                        <label>
                                            Description
                                        </label>

                                        <textarea
                                            name="description"
                                            value={form.description}
                                            onChange={handleInputChange}
                                            placeholder="Enter tier description..."
                                            rows="3"
                                        />
                                    </div>
                                </div>

                                {/* POINT SLAB AND REWARDS */}

                                <div className="form-section">
                                    <h3>Tier Point Slab & Rewards</h3>
                                    <p className="form-section-description">
                                        Each tier entry represents one points slab and its reward.
                                        Add another entry with the same tier name for an additional slab.
                                    </p>

                                    <div className="form-grid">
                                        <div className="form-group">
                                            <label>Minimum Points *</label>
                                            <input
                                                type="number"
                                                name="minPoints"
                                                min="0"
                                                step="1"
                                                value={form.minPoints}
                                                onChange={handleInputChange}
                                                placeholder="e.g. 1001"
                                                required
                                            />
                                        </div>

                                        <div className="form-group">
                                            <label>Maximum Points *</label>
                                            <input
                                                type="number"
                                                name="maxPoints"
                                                min="0"
                                                step="1"
                                                value={form.maxPoints}
                                                onChange={handleInputChange}
                                                placeholder="e.g. 2499"
                                                required
                                            />
                                        </div>

                                        <div className="form-group">
                                            <label>Cash Reward (₹)</label>
                                            <input
                                                type="number"
                                                name="cashReward"
                                                min="0"
                                                step="1"
                                                value={form.cashReward}
                                                onChange={handleInputChange}
                                                placeholder="e.g. 800"
                                            />
                                        </div>

                                        <div className="form-group">
                                            <label>Gift Reward</label>
                                            <input
                                                type="text"
                                                name="giftReward"
                                                value={form.giftReward}
                                                onChange={handleInputChange}
                                                placeholder="e.g. Watch"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="form-section">
                                    <h3>Gift Reward Image</h3>
                                    <p className="form-section-description">
                                        This loyalty tier is for painters. Upload an optional gift image (JPG, PNG or WEBP, up to 5 MB).
                                    </p>
                                    {form.giftImageUrl && (
                                        <div className="loyalty-gift-image-preview">
                                            <img src={form.giftImageUrl} alt={`${form.giftReward || "Gift"} preview`} />
                                            <button
                                                type="button"
                                                className="btn-secondary"
                                                onClick={() => setForm((prev) => ({ ...prev, giftImageUrl: "", giftImageFile: null }))}
                                            >
                                                Remove image
                                            </button>
                                        </div>
                                    )}
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        onChange={(event) => {
                                            const file = event.target.files?.[0] || null;
                                            setForm((prev) => ({ ...prev, giftImageFile: file }));
                                        }}
                                    />
                                </div>

                                {/* REWARD SETTINGS */}

                                <div className="form-section">
                                    <h3>Reward Settings</h3>

                                    <div className="form-grid">

                                        <div className="form-group">
                                            <label>
                                                Minimum Purchase
                                            </label>

                                            <input
                                                type="number"
                                                min="0"
                                                name="minPurchase"
                                                value={form.minPurchase}
                                                onChange={handleInputChange}
                                                placeholder="0"
                                            />
                                        </div>

                                        <div className="form-group">
                                            <label>
                                                Reward Points Multiplier
                                            </label>

                                            <input
                                                type="number"
                                                min="0"
                                                step="0.1"
                                                name="rewardPointsMultiplier"
                                                value={
                                                    form.rewardPointsMultiplier
                                                }
                                                onChange={handleInputChange}
                                                placeholder="1"
                                            />
                                        </div>

                                        <div className="form-group">
                                            <label>
                                                Cashback Percentage
                                            </label>

                                            <input
                                                type="number"
                                                min="0"
                                                max="100"
                                                step="0.1"
                                                name="cashbackPercentage"
                                                value={
                                                    form.cashbackPercentage
                                                }
                                                onChange={handleInputChange}
                                                placeholder="0"
                                            />
                                        </div>

                                    </div>
                                </div>

                                {/* BENEFITS */}

                                <div className="form-section">
                                    <h3>Tier Benefits</h3>

                                    <div className="benefits-form-grid">

                                        {[
                                            [
                                                "higherRewardPoints",
                                                "Higher Reward Points",
                                            ],
                                            [
                                                "exclusiveSchemes",
                                                "Exclusive Schemes",
                                            ],
                                            [
                                                "cashbackOffers",
                                                "Cashback Offers",
                                            ],
                                            [
                                                "earlyProductLaunchAccess",
                                                "Early Product Launch Access",
                                            ],
                                            [
                                                "premiumSupport",
                                                "Premium Support",
                                            ],
                                        ].map(([key, label]) => (
                                            <label
                                                className={`benefit-checkbox ${form.benefits[key]
                                                    ? "checked"
                                                    : ""
                                                    }`}
                                                key={key}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={
                                                        form.benefits[key]
                                                    }
                                                    onChange={(e) =>
                                                        handleBenefitChange(
                                                            key,
                                                            e.target.checked
                                                        )
                                                    }
                                                />

                                                <span className="custom-checkbox">
                                                    {form.benefits[key] && (
                                                        <Check size={14} />
                                                    )}
                                                </span>

                                                <span>{label}</span>
                                            </label>
                                        ))}

                                    </div>

                                    <div className="form-grid benefit-number-grid">

                                        <div className="form-group">
                                            <label>
                                                Birthday Special Points
                                            </label>

                                            <input
                                                type="number"
                                                min="0"
                                                value={
                                                    form.benefits
                                                        .birthdaySpecialPoints
                                                }
                                                onChange={(e) =>
                                                    handleBenefitChange(
                                                        "birthdaySpecialPoints",
                                                        e.target.value
                                                    )
                                                }
                                            />
                                        </div>

                                        <div className="form-group">
                                            <label>
                                                Anniversary Bonus
                                            </label>

                                            <input
                                                type="number"
                                                min="0"
                                                value={
                                                    form.benefits
                                                        .anniversaryBonus
                                                }
                                                onChange={(e) =>
                                                    handleBenefitChange(
                                                        "anniversaryBonus",
                                                        e.target.value
                                                    )
                                                }
                                            />
                                        </div>

                                    </div>
                                </div>

                                {/* QUALIFICATION RULES */}

                                <div className="form-section">
                                    <h3>Qualification Rules</h3>

                                    <div className="form-grid">

                                        <div className="form-group">
                                            <label>
                                                Minimum Annual Purchase
                                            </label>

                                            <input
                                                type="number"
                                                min="0"
                                                value={
                                                    form.qualificationRules
                                                        .minAnnualPurchase
                                                }
                                                onChange={(e) =>
                                                    handleRuleChange(
                                                        "minAnnualPurchase",
                                                        e.target.value
                                                    )
                                                }
                                            />
                                        </div>

                                    </div>

                                    <div className="form-group">
                                        <label>
                                            Other Conditions
                                        </label>

                                        <textarea
                                            rows="3"
                                            value={
                                                form.qualificationRules
                                                    .otherConditions
                                            }
                                            onChange={(e) =>
                                                handleRuleChange(
                                                    "otherConditions",
                                                    e.target.value
                                                )
                                            }
                                            placeholder="Enter any additional qualification conditions..."
                                        />
                                    </div>
                                </div>

                            </div>

                            <div className="modal-lt-footer">

                                <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={() => {
                                        setShowModal(false);
                                        resetForm();
                                    }}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="btn-primary"
                                    disabled={saving}
                                >
                                    {saving ? (
                                        <>
                                            <RefreshCw
                                                size={16}
                                                className="loading-icon"
                                            />
                                            Saving...
                                        </>
                                    ) : (
                                        <>
                                            <Check size={17} />
                                            {editingTier
                                                ? "Update Tier"
                                                : "Create Tier"}
                                        </>
                                    )}
                                </button>

                            </div>

                        </form>

                    </div>
                </div>
            )}

            {/* =================================================
          VIEW MODAL
      ================================================= */}

            {showViewModal && viewingTier && (
                <div
                    className="loyalty-modal-overlay"
                    onClick={() =>
                        setShowViewModal(false)
                    }
                >

                    <div
                        className="loyalty-modal view-modal"
                        onClick={(e) =>
                            e.stopPropagation()
                        }
                    >

                        <div className="modal-header">

                            <div>
                                <h2>
                                    {viewingTier.tierName}
                                </h2>

                                <p>
                                    Loyalty tier details
                                </p>
                            </div>

                        </div>

                        <div className="modal-body">

                            <div className="view-summary-grid">

                                <div>
                                    <span>Points Slab</span>
                                    <strong>
                                        {Number(
                                            viewingTier.minPoints || 0
                                        ).toLocaleString("en-IN")}
                                        {" - "}
                                        {Number(
                                            viewingTier.maxPoints || 0
                                        ).toLocaleString("en-IN")}
                                    </strong>
                                </div>

                                {viewingTier.giftImageUrl && (
                                    <img
                                        className="loyalty-view-gift-image"
                                        src={viewingTier.giftImageUrl}
                                        alt={`${viewingTier.giftReward || "Gift"} preview`}
                                    />
                                )}

                                <div>
                                    <span>Cash Reward</span>
                                    <strong>
                                        ₹
                                        {Number(
                                            viewingTier.cashReward || 0
                                        ).toLocaleString("en-IN")}
                                    </strong>
                                </div>

                                <div>
                                    <span>Gift Reward</span>
                                    <strong>
                                        {viewingTier.giftReward || "-"}
                                    </strong>
                                </div>

                                <div>
                                    <span>Level</span>
                                    <strong>
                                        {viewingTier.level}
                                    </strong>
                                </div>

                                <div>
                                    <span>Tier Type</span>
                                    <strong>
                                        {viewingTier.tierType}
                                    </strong>
                                </div>

                                <div>
                                    <span>Status</span>
                                    <strong>
                                        {viewingTier.status}
                                    </strong>
                                </div>

                                <div>
                                    <span>Reward Multiplier</span>
                                    <strong>
                                        {viewingTier.rewardPointsMultiplier}x
                                    </strong>
                                </div>

                                <div>
                                    <span>Cashback</span>
                                    <strong>
                                        {viewingTier.cashbackPercentage}%
                                    </strong>
                                </div>

                                <div>
                                    <span>Minimum Purchase</span>
                                    <strong>
                                        ₹
                                        {Number(
                                            viewingTier.minPurchase || 0
                                        ).toLocaleString("en-IN")}
                                    </strong>
                                </div>

                                <div>
                                    <span>Effective Period</span>
                                    <strong>
                                        {viewingTier.effectiveFrom
                                            ? toDateInputValue(viewingTier.effectiveFrom)
                                            : "No start date"}
                                        {" - "}
                                        {viewingTier.effectiveTo
                                            ? toDateInputValue(viewingTier.effectiveTo)
                                            : "No end date"}
                                    </strong>
                                </div>

                            </div>

                            <div className="view-section">
                                <h3>Applicable To</h3>

                                <div className="customer-tags large">
                                    {(viewingTier.applicableTo || []).map(
                                        (type) => (
                                            <span key={type}>
                                                {type}
                                            </span>
                                        )
                                    )}
                                </div>
                            </div>

                            <div className="view-section">
                                <h3>Benefits</h3>

                                <div className="view-benefits-grid">

                                    {[
                                        [
                                            "higherRewardPoints",
                                            "Higher Reward Points",
                                        ],
                                        [
                                            "exclusiveSchemes",
                                            "Exclusive Schemes",
                                        ],
                                        [
                                            "cashbackOffers",
                                            "Cashback Offers",
                                        ],
                                        [
                                            "earlyProductLaunchAccess",
                                            "Early Product Launch Access",
                                        ],
                                        [
                                            "premiumSupport",
                                            "Premium Support",
                                        ],
                                    ].map(([key, label]) => (
                                        <div
                                            className={`view-benefit ${viewingTier.benefits?.[
                                                key
                                            ]
                                                ? "enabled"
                                                : "disabled"
                                                }`}
                                            key={key}
                                        >
                                            {viewingTier.benefits?.[
                                                key
                                            ] ? (
                                                <Check size={16} />
                                            ) : (
                                                <X size={16} />
                                            )}

                                            <span>{label}</span>
                                        </div>
                                    ))}

                                </div>
                            </div>

                            <div className="view-section">
                                <h3>Qualification Rules</h3>

                                <div className="qualification-box">
                                    <div>
                                        <span>
                                            Minimum Annual Purchase
                                        </span>

                                        <strong>
                                            ₹
                                            {Number(
                                                viewingTier
                                                    .qualificationRules
                                                    ?.minAnnualPurchase || 0
                                            ).toLocaleString("en-IN")}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>
                                            Other Conditions
                                        </span>

                                        <strong>
                                            {viewingTier
                                                .qualificationRules
                                                ?.otherConditions ||
                                                "No additional conditions"}
                                        </strong>
                                    </div>
                                </div>
                            </div>

                            {viewingTier.description && (
                                <div className="view-section">
                                    <h3>Description</h3>
                                    <p className="view-description">
                                        {viewingTier.description}
                                    </p>
                                </div>
                            )}

                        </div>

                        <div className="modal-lt-footer">

                            <button
                                type="button"
                                className="btn-secondary"
                                onClick={() =>
                                    setShowViewModal(false)
                                }
                            >
                                Close
                            </button>

                            <button
                                type="button"
                                className="btn-primary"
                                onClick={() => {
                                    setShowViewModal(false);
                                    openEditModal(viewingTier);
                                }}
                            >
                                <Edit size={16} />
                                Edit Tier
                            </button>

                        </div>

                    </div>
                </div>
            )}

            {rewardEditor && (
                <div
                    className="loyalty-modal-overlay"
                    onClick={() => !rewardSaving && setRewardEditor(null)}
                >
                    <div
                        className="loyalty-modal tier-reward-editor-modal"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="modal-header">
                            <div>
                                <h2>
                                    {rewardEditor.id ? "Edit" : "Add"}{" "}
                                    {rewardEditor.section === "direct-cash"
                                        ? "Direct Cash Reward"
                                        : "Voice of Painter Reward"}
                                </h2>
                                <p>Configure this reward entry.</p>
                            </div>
                            <button
                                type="button"
                                className="modal-close"
                                aria-label="Close reward form"
                                disabled={rewardSaving}
                                onClick={() => setRewardEditor(null)}
                            >
                                <X size={15} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveReward}>
                            <div className="modal-body">
                                {rewardEditor.section === "direct-cash" ? (
                                    <div className="form-grid">
                                        <div className="form-group">
                                            <label htmlFor="direct-cash-category">Category</label>
                                            <input
                                                id="direct-cash-category"
                                                required
                                                value={rewardEditor.form.category}
                                                onChange={(event) =>
                                                    setRewardEditor((current) => ({
                                                        ...current,
                                                        form: {
                                                            ...current.form,
                                                            category: event.target.value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label htmlFor="direct-cash-product">Product</label>
                                            <input
                                                id="direct-cash-product"
                                                required
                                                value={rewardEditor.form.product}
                                                onChange={(event) =>
                                                    setRewardEditor((current) => ({
                                                        ...current,
                                                        form: {
                                                            ...current.form,
                                                            product: event.target.value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label htmlFor="direct-cash-20l">20 Ltr. Cash (₹)</label>
                                            <input
                                                id="direct-cash-20l"
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                required
                                                value={rewardEditor.form.cash20L}
                                                onChange={(event) =>
                                                    setRewardEditor((current) => ({
                                                        ...current,
                                                        form: {
                                                            ...current.form,
                                                            cash20L: event.target.value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label htmlFor="direct-cash-10l">10 Ltr. Cash (₹ or -)</label>
                                            <input
                                                id="direct-cash-10l"
                                                type="text"
                                                required
                                                value={rewardEditor.form.cash10L}
                                                onChange={(event) =>
                                                    setRewardEditor((current) => ({
                                                        ...current,
                                                        form: {
                                                            ...current.form,
                                                            cash10L: event.target.value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="form-grid">
                                        <div className="form-group">
                                            <label htmlFor="voice-feedback-count">Feedback Count</label>
                                            <input
                                                id="voice-feedback-count"
                                                type="number"
                                                min="1"
                                                step="1"
                                                required
                                                value={rewardEditor.form.feedbackCount}
                                                onChange={(event) =>
                                                    setRewardEditor((current) => ({
                                                        ...current,
                                                        form: {
                                                            ...current.form,
                                                            feedbackCount: event.target.value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label htmlFor="voice-reward">Reward</label>
                                            <input
                                                id="voice-reward"
                                                required
                                                value={rewardEditor.form.reward}
                                                onChange={(event) =>
                                                    setRewardEditor((current) => ({
                                                        ...current,
                                                        form: {
                                                            ...current.form,
                                                            reward: event.target.value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="form-group tier-reward-benefit-field">
                                            <label htmlFor="voice-benefit">Benefit</label>
                                            <textarea
                                                id="voice-benefit"
                                                required
                                                value={rewardEditor.form.benefit}
                                                onChange={(event) =>
                                                    setRewardEditor((current) => ({
                                                        ...current,
                                                        form: {
                                                            ...current.form,
                                                            benefit: event.target.value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="modal-lt-footer">
                                <button
                                    type="button"
                                    className="btn-secondary"
                                    disabled={rewardSaving}
                                    onClick={() => setRewardEditor(null)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn-primary"
                                    disabled={rewardSaving}
                                >
                                    {rewardSaving ? "Saving..." : "Save Reward"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

        </div>
    );
};

export default LoyaltyTierManagement;