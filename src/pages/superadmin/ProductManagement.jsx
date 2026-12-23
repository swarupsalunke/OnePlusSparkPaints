import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import {
    Eye,
    Pencil,
    Trash2,
    Package,
    Activity,
    AlertTriangle,
    PackageMinus,
    TrendingDown,
    ChevronRight,
    Download,
    Search,
    ChevronLeft,
} from "lucide-react";
import "../../css/superadmin/productmanagement.css";
import { getMediaUrl } from "../../utils/mediaUrl";
import { formatPackingSize } from "../../utils/packingSize";
import { API_BASE_URL } from "../../config/api";

const DEFAULT_PRODUCT_CATEGORIES = [
    "Raw Material",
    "Packing Material",
    "Emulsion",
    "Primer",
    "Putty",
    "Enamel",
    "Texture",
    "Wood Finish",
    "Waterproofing",
    "Accessories",
    "Work in Progress",
];

const DEFAULT_PRODUCT_GROUPS = [
    "Paints",
    "Primers",
    "Putty & Fillers",
    "Thinners",
    "Others",
];

const PRODUCT_BASES = ["N/A", "White", "First", "Medium", "Yellow", "Dark"];

const PRODUCT_ATTRIBUTE_LABELS = {
    category: "Category",
    subcategory: "Subcategory",
    company: "Brand",
    group: "Group",
    packingSize: "Packing Size",
};

const getUniqueValues = (values) =>
    [...new Set(values.map((value) => String(value || "").trim()).filter(Boolean))]
        .sort((left, right) => left.localeCompare(right));

const getProductCompany = (product) =>
    String(product.company || product.brand || "").trim();

const ProductManagement = () => {
    const [products, setProducts] = useState([]);
    const [stats, setStats] = useState({
        totalProducts: null,
        movingItems: null,
        nonMovingItems: null,
        reorderRequired: null,
        zeroStock: null,
        negativeStock: null,
        inventoryAvailable: false,
        reorderAvailable: false,
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [productActionError, setProductActionError] = useState("");
    const [statsLoading, setStatsLoading] = useState(true);
    const [statsError, setStatsError] = useState("");
    const statsRequestId = useRef(0);
    const [productMetrics, setProductMetrics] = useState([]);
    const [itemLedger, setItemLedger] = useState([]);
    const [itemLedgerTruncated, setItemLedgerTruncated] = useState(false);
    const [movementPeriod, setMovementPeriod] = useState(30);
    const [movementBasis, setMovementBasis] = useState("all");
    const [summaryView, setSummaryView] = useState("summary");
    const [productAttributes, setProductAttributes] = useState({
        categories: [],
        subCategories: [],
        companies: [],
        groups: [],
        packingSizes: [],
    });
    const [attributeDialog, setAttributeDialog] = useState(null);
    const [attributeValue, setAttributeValue] = useState("");
    const [attributeError, setAttributeError] = useState("");
    const [attributeLoadError, setAttributeLoadError] = useState("");
    const [attributeLoading, setAttributeLoading] = useState(false);

    const [selectedProduct, setSelectedProduct] = useState(null);
    const [showViewModal, setShowViewModal] = useState(false);

    const [editingProduct, setEditingProduct] = useState(null);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editLoading, setEditLoading] = useState(false);

    const [showAddModal, setShowAddModal] = useState(false);
    const [addLoading, setAddLoading] = useState(false);
    const [productReservation, setProductReservation] = useState(null);
    const [productReservationError, setProductReservationError] = useState("");
    const [reservingProduct, setReservingProduct] = useState(false);
    const productReservationRequest = useRef(0);

    const [searchTerm, setSearchTerm] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("");
    const [selectedSubCategory, setSelectedSubCategory] = useState("");
    const [selectedCompany, setSelectedCompany] = useState("");
    const [selectedStatus, setSelectedStatus] = useState("");
    const [selectedMovementStatus, setSelectedMovementStatus] = useState("");
    const [selectedProducts, setSelectedProducts] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    const [newProduct, setNewProduct] = useState({
        productName: "",
        sku: "",
        barcode: "",
        category: "",
        subCategory: "",
        group: "",
        company: "",
        brand: "",
        packingSize: "",
        variantFamily: "",
        baseType: "",
        mrp: "",
        description: "",
        saleEnabled: true,
        status: "ACTIVE",
    });
    const [newProductImage, setNewProductImage] = useState(null);
    const [newProductImagePreview, setNewProductImagePreview] = useState(null);

    const [editProductImage, setEditProductImage] = useState(null);
    const [editProductImagePreview, setEditProductImagePreview] = useState(null);

    const API_URL = `${API_BASE_URL.replace(/\/+$/, "")}/api/products`;
    const companyOptions = getUniqueValues([
        ...productAttributes.companies,
        ...products.map(getProductCompany),
    ]);
    const categoryOptions = getUniqueValues([
        ...DEFAULT_PRODUCT_CATEGORIES,
        ...productAttributes.categories,
        ...products.map((product) => product.category),
    ]);
    const getSubCategoryOptions = (category) =>
        getUniqueValues(
            [
                ...productAttributes.subCategories
                    .filter((item) => !category || item.parentCategory === category)
                    .map((item) => item.value),
                ...products
                    .filter((product) => !category || product.category === category)
                    .map((product) => product.subCategory),
            ]
        );
    const subCategoryOptions = getSubCategoryOptions(selectedCategory);
    const addSubCategoryOptions = getSubCategoryOptions(newProduct.category);
    const editSubCategoryOptions = getSubCategoryOptions(editingProduct?.category);
    const groupOptions = getUniqueValues([
        ...DEFAULT_PRODUCT_GROUPS,
        ...productAttributes.groups,
        ...products.map((product) => product.group),
    ]);

    //     =
    // FETCH PRODUCTS
    //     =

    const fetchProducts = useCallback(async () => {
        try {
            const token = localStorage.getItem("token");

            const response = await axios.get(API_URL, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            setProducts(response.data.products || []);
        } catch (error) {
            console.error("Fetch products error:", error);
            setError("Failed to load products");
        }
    }, [API_URL]);

    const fetchProductAttributes = useCallback(async () => {
        try {
            const token = localStorage.getItem("token");
            const response = await axios.get(`${API_URL}/attributes`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            if (!response.data.success) {
                throw new Error("Product options request was unsuccessful");
            }

            const attributes = response.data.attributes || {};
            setAttributeLoadError("");
            setProductAttributes({
                categories: Array.isArray(attributes.categories) ? attributes.categories : [],
                subCategories: Array.isArray(attributes.subCategories) ? attributes.subCategories : [],
                companies: Array.isArray(attributes.companies) ? attributes.companies : [],
                groups: Array.isArray(attributes.groups) ? attributes.groups : [],
                packingSizes: Array.isArray(attributes.packingSizes) ? attributes.packingSizes : [],
            });
        } catch (requestError) {
            console.error("Fetch product options error:", requestError);
            setAttributeLoadError("Unable to load saved product options. Check the backend connection and reload.");
        }
    }, [API_URL]);

    //     =
    // FETCH PRODUCT STATS
    //     =

    const fetchProductStats = useCallback(async () => {
        const requestId = ++statsRequestId.current;
        try {
            setStatsLoading(true);
            setStatsError("");
            const token = localStorage.getItem("token");

            const response = await axios.get(`${API_URL}/stats`, {
                params: {
                    period: movementPeriod,
                    basis: movementBasis,
                },
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            if (requestId === statsRequestId.current) {
                setStats(response.data.stats);
                setProductMetrics(response.data.products || []);
                setItemLedger(response.data.itemLedger || []);
                setItemLedgerTruncated(Boolean(response.data.itemLedgerTruncated));
            }
        } catch (error) {
            console.error("Fetch product stats error:", error);
            if (requestId === statsRequestId.current) {
                setStats({
                    totalProducts: null,
                    movingItems: null,
                    nonMovingItems: null,
                    reorderRequired: null,
                    zeroStock: null,
                    negativeStock: null,
                    inventoryAvailable: false,
                    reorderAvailable: false,
                });
                setProductMetrics([]);
                setItemLedger([]);
                setItemLedgerTruncated(false);
                setStatsError("Unable to load product movement and stock metrics.");
            }
        } finally {
            if (requestId === statsRequestId.current) {
                setStatsLoading(false);
            }
        }
    }, [API_URL, movementBasis, movementPeriod]);

    const handleViewProduct = async (id) => {
        try {
            setProductActionError("");
            const token = localStorage.getItem("token");

            const response = await axios.get(`${API_URL}/${id}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            setSelectedProduct(response.data.product);
            setShowViewModal(true);
        } catch (error) {
            console.error("View product error:", error);
            setProductActionError(error.response?.data?.message || "Unable to load product details.");
        }
    };

    const handleEditProduct = async (id) => {
        try {
            setProductActionError("");
            const token = localStorage.getItem("token");

            const response = await axios.get(`${API_URL}/${id}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const product = response.data.product;
            const numericPackingSize = String(product.packingSize || "").match(
                /^(\d+(?:\.\d+)?)(?:\s*(?:L|LTR|LITRE|LITER))?$/i
            )?.[1];
            setEditingProduct({
                ...product,
                packingSize: numericPackingSize || "",
            });
            setEditProductImage(null);
            setEditProductImagePreview(null);
            setShowEditModal(true);
        } catch (error) {
            console.error("Edit product fetch error:", error);
            setProductActionError(error.response?.data?.message || "Unable to load product for editing.");
        }
    };

    const handleUpdateProduct = async (e) => {
        e.preventDefault();

        try {
            setEditLoading(true);

            const token = localStorage.getItem("token");

            const formData = new FormData();

            // Add product fields
            Object.entries(editingProduct).forEach(([key, value]) => {
                if (key !== 'image' && value !== null && value !== undefined) {
                    formData.append(key, value);
                }
            });

            // Add new image if selected
            if (editProductImage) {
                formData.append("image", editProductImage);
            }

            await axios.put(
                `${API_URL}/${editingProduct._id}`,
                formData,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'multipart/form-data',
                    },
                }
            );

            setShowEditModal(false);
            setEditingProduct(null);
            setEditProductImage(null);
            setEditProductImagePreview(null);

            await Promise.all([
                fetchProducts(),
                fetchProductStats(),
                fetchProductAttributes(),
            ]);

        } catch (error) {
            console.error("Update product error:", error);
            setProductActionError(error.response?.data?.message || "Unable to update product.");
        } finally {
            setEditLoading(false);
        }
    };

    const openAttributeDialog = (type, form, parentCategory = "") => {
        if (type === "subcategory" && !parentCategory.trim()) {
            setAttributeError("Select a category before creating a subcategory.");
            return;
        }

        setAttributeValue("");
        setAttributeError("");
        setAttributeDialog({ type, form, parentCategory });
    };

    const handleCreateProductAttribute = async (e) => {
        e.preventDefault();

        if (!attributeDialog || !attributeValue.trim()) {
            setAttributeError("Enter a value to create.");
            return;
        }

        try {
            setAttributeLoading(true);
            const token = localStorage.getItem("token");
            const requestBody = {
                type: attributeDialog.type,
                value: attributeValue.trim(),
            };

            if (attributeDialog.type === "subcategory") {
                requestBody.parentCategory = attributeDialog.parentCategory;
            }

            const response = await axios.post(`${API_URL}/attributes`, requestBody, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            const createdAttribute = response.data.attribute;
            setAttributeLoadError("");
            const attributeCollection = {
                category: "categories",
                subcategory: "subCategories",
                company: "companies",
                group: "groups",
                packingSize: "packingSizes",
            }[createdAttribute.type];

            setProductAttributes((previous) => ({
                ...previous,
                [attributeCollection]:
                    createdAttribute.type === "subcategory"
                        ? [...previous.subCategories, createdAttribute]
                        : [...previous[attributeCollection], createdAttribute.value],
            }));

            const productField = {
                category: "category",
                subcategory: "subCategory",
                company: "company",
                group: "group",
                packingSize: "packingSize",
            }[createdAttribute.type];

            if (attributeDialog.form === "newProduct") {
                setNewProduct((previous) => ({
                    ...previous,
                    [productField]: createdAttribute.value,
                    ...(createdAttribute.type === "company"
                        ? { brand: createdAttribute.value }
                        : {}),
                }));
            } else {
                setEditingProduct((previous) => ({
                    ...previous,
                    [productField]: createdAttribute.value,
                    ...(createdAttribute.type === "company"
                        ? { brand: createdAttribute.value }
                        : {}),
                }));
            }

            setAttributeDialog(null);
            setAttributeValue("");
            setAttributeError("");
        } catch (requestError) {
            console.error("Create product option error:", requestError);
            setAttributeError(
                requestError.response?.data?.message ||
                    "Could not create this product option."
            );
        } finally {
            setAttributeLoading(false);
        }
    };

    const handleDeleteProduct = async (id) => {
        const confirmDelete = window.confirm(
            "Are you sure you want to delete this product?"
        );

        if (!confirmDelete) return;

        try {
            const token = localStorage.getItem("token");

            await axios.delete(`${API_URL}/${id}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            // Refresh product list
            await fetchProducts();

            // Refresh stats
            await fetchProductStats();

        } catch (error) {
            console.error("Delete product error:", error);
            setProductActionError(error.response?.data?.message || "Unable to delete product.");
        }
    };

    const reserveProductSku = async () => {
        const request = ++productReservationRequest.current;
        setProductReservation(null);
        setProductReservationError("");
        setReservingProduct(true);
        try {
            const token = localStorage.getItem("token");
            const response = await axios.post(`${API_URL}/reserve-id`, {}, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.data?.sku || !response.data?.reservationToken) {
                throw new Error("Invalid product SKU reservation response");
            }
            if (request === productReservationRequest.current) setProductReservation(response.data);
        } catch (error) {
            if (request === productReservationRequest.current) {
                setProductReservationError(error.response?.data?.message || "Failed to reserve product SKU");
            }
        } finally {
            if (request === productReservationRequest.current) setReservingProduct(false);
        }
    };

    const closeAddProductModal = () => {
        productReservationRequest.current += 1;
        setShowAddModal(false);
        setNewProductImage(null);
        setNewProductImagePreview(null);
    };

    const handleAddProduct = async (e) => {
        e.preventDefault();
        if (!productReservation?.reservationToken) {
            setProductReservationError("Reserve a product SKU before saving.");
            return;
        }

        try {
            setAddLoading(true);

            const token = localStorage.getItem("token");

            const formData = new FormData();

            Object.entries(newProduct).forEach(
                ([key, value]) => {
                    formData.append(key, value);
                }
            );
            formData.append("reservationToken", productReservation.reservationToken);

            if (newProductImage) {
                formData.append(
                    "image",
                    newProductImage
                );
            }

            await axios.post(
                API_URL,
                formData,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'multipart/form-data',
                    },
                }
            );

            setShowAddModal(false);

            setNewProduct({
                productName: "",
                sku: "",
                barcode: "",
                category: "",
                subCategory: "",
                group: "",
                company: "",
                brand: "",
                packingSize: "",
                variantFamily: "",
                baseType: "",
                mrp: "",
                description: "",
                saleEnabled: true,
                status: "ACTIVE",
            });

            setNewProductImage(null);
            setNewProductImagePreview(null);

            await Promise.all([
                fetchProducts(),
                fetchProductStats(),
                fetchProductAttributes(),
            ]);

        } catch (error) {
            console.error(
                "Add product error:",
                error
            );
            setProductActionError(error.response?.data?.message || "Unable to add product.");
        } finally {
            setAddLoading(false);
        }
    };

    const handleNewProductImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setNewProductImage(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setNewProductImagePreview(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleEditProductImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setEditProductImage(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setEditProductImagePreview(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const productMetricById = new Map(
        productMetrics.map((metric) => [String(metric.productId), metric])
    );
    const filteredProducts = products.filter((product) => {
        const search = searchTerm.toLowerCase().trim();
        const productMetricsForRow = productMetricById.get(String(product._id));

        const matchesSearch =
            !search ||
            product.productName?.toLowerCase().includes(search) ||
            product.sku?.toLowerCase().includes(search) ||
            product.barcode?.toLowerCase().includes(search) ||
            product.description?.toLowerCase().includes(search) ||
            getProductCompany(product).toLowerCase().includes(search);

        const matchesCategory =
            !selectedCategory ||
            product.category === selectedCategory;

        const matchesSubCategory =
            !selectedSubCategory ||
            product.subCategory === selectedSubCategory;

        const matchesCompany =
            !selectedCompany ||
            getProductCompany(product) === selectedCompany;

        const matchesStatus =
            !selectedStatus ||
            product.status === selectedStatus;
        const matchesMovement =
            !selectedMovementStatus ||
            (selectedMovementStatus === "moving" && productMetricsForRow?.isMoving) ||
            (selectedMovementStatus === "non-moving" && productMetricsForRow && !productMetricsForRow.isMoving);

        return (
            matchesSearch &&
            matchesCategory &&
            matchesSubCategory &&
            matchesCompany &&
            matchesStatus &&
            matchesMovement
        );
    });

    const totalPages = Math.ceil(
        filteredProducts.length / itemsPerPage
    );

    const startIndex = (currentPage - 1) * itemsPerPage;

    const endIndex = startIndex + itemsPerPage;

    const paginatedProducts = filteredProducts.slice(
        startIndex,
        endIndex
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [
        searchTerm,
        selectedCategory,
        selectedSubCategory,
        selectedCompany,
        selectedStatus,
        selectedMovementStatus,
        movementPeriod,
        movementBasis
    ]);
    const getSummaryRows = (field) => {
        const groups = new Map();
        filteredProducts.forEach((product) => {
            const key = product[field] || "Uncategorized";
            const metrics = productMetricById.get(String(product._id));
            const group = groups.get(key) || {
                name: key,
                products: 0,
                stock: 0,
                stockKnown: false,
                moving: 0,
                reorder: 0,
            };
            group.products += 1;
            if (metrics?.stockQuantity !== null && metrics?.stockQuantity !== undefined) {
                group.stock += metrics.stockQuantity;
                group.stockKnown = true;
            }
            if (metrics?.isMoving) group.moving += 1;
            if (
                metrics?.reorderLevel !== null &&
                metrics?.reorderLevel !== undefined &&
                metrics.stockQuantity <= metrics.reorderLevel
            ) {
                group.reorder += 1;
            }
            groups.set(key, group);
        });
        return [...groups.values()].sort((left, right) => left.name.localeCompare(right.name));
    };
    const filteredProductIds = new Set(
        filteredProducts.map((product) => String(product._id))
    );
    const filteredItemLedger = itemLedger.filter((entry) =>
        filteredProductIds.has(String(entry.product))
    );
    const formatMetric = (value) => {
        if (statsLoading) return "…";
        return value === null || value === undefined
            ? "N/A"
            : Number(value).toLocaleString("en-IN");
    };
    //     =
    // INITIAL LOAD
    //     =

    useEffect(() => {
        const loadData = async () => {
            setLoading(true);

            await Promise.all([fetchProducts(), fetchProductAttributes()]);

            setLoading(false);
        };

        loadData();
    }, [fetchProducts, fetchProductAttributes]);

    useEffect(() => {
        fetchProductStats();
    }, [fetchProductStats]);

    const handleExportProducts = () => {
        const fields = [
            "Product Name",
            "Product Code",
            "Barcode",
            "Description",
            "Category",
            "Subcategory",
            "Brand",
            "Group",
            "Packing Size",
            "MRP",
            "Status",
            "Sale Enabled",
        ];
        const rows = filteredProducts.map((product) => [
            product.productName,
            product.sku,
            product.barcode,
            product.description,
            product.category,
            product.subCategory,
            getProductCompany(product),
            product.group,
            formatPackingSize(product.packingSize),
            product.mrp,
            product.status,
            product.saleEnabled === false ? "No" : "Yes",
        ]);
        const csvValue = (value) => {
            const text = String(value ?? "");
            const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
            return `"${safeText.replace(/"/g, '""')}"`;
        };
        const csv = [fields, ...rows].map((row) => row.map(csvValue).join(",")).join("\r\n");
        const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = "products.csv";
        link.click();
        URL.revokeObjectURL(url);
    };

    const renderAttributeLabel = (label, type, form, parentCategory = "") => (
        <div className="product-attribute-label-row">
            <label>{label}</label>
            <button
                type="button"
                className="product-attribute-create-btn"
                onClick={() => openAttributeDialog(type, form, parentCategory)}
                disabled={type === "subcategory" && !parentCategory.trim()}
            >
                + Create
            </button>
        </div>
    );

    return (
        <div className="product-management-page">
            {/* PAGE HEADER */}
            <div className="product-page-header">
                <div>
                    <h2>Product Management</h2>
                    <div className="users-breadcrumb">
                        Dashboard
                        <span>›</span>
                        Product Management
                    </div>
                </div>

                <div className="product-header-actions">
                    <button
                        type="button"
                        className="users-secondary-btn"
                        onClick={handleExportProducts}
                    >
                        <Download size={16} />
                        Export
                    </button>


                    <button
                        type="button"
                        onClick={() => {
                            setShowAddModal(true);
                            reserveProductSku();
                        }}
                    >
                        + Add Product
                    </button>
                </div>
            </div>


            <div className="product-movement-controls">
                <label>
                    Movement Period
                    <select
                        value={movementPeriod}
                        onChange={(event) => setMovementPeriod(Number(event.target.value))}
                    >
                        {[30, 60, 90, 120, 180].map((days) => (
                            <option key={days} value={days}>Last {days} Days</option>
                        ))}
                    </select>
                </label>
                <label>
                    Movement Basis
                    <select
                        value={movementBasis}
                        onChange={(event) => setMovementBasis(event.target.value)}
                    >
                        <option value="all">All Stock Movements</option>
                        <option value="sales">Sales Movement Only</option>
                        <option value="consumption">Consumption Only</option>
                    </select>
                </label>
                <span>Movement metrics use recorded ERP transactions only.</span>
            </div>

            <div className="product-stats-grid">
                <div className="product-stat-card">
                    <div className="product-stat-icon total-products-icon"><Package size={22} /></div>
                    <span>Total Products</span>
                    <strong>{formatMetric(stats.totalProducts)}</strong>
                    <small>Product Master records</small>
                </div>
                <div className="product-stat-card">
                    <div className="product-stat-icon moving-items-icon"><Activity size={22} /></div>
                    <span>Moving Items</span>
                    <strong>{formatMetric(stats.movingItems)}</strong>
                    <small>With qualifying movement</small>
                </div>
                <div className="product-stat-card">
                    <div className="product-stat-icon non-moving-items-icon"><PackageMinus size={22} /></div>
                    <span>Non-moving Items</span>
                    <strong>{formatMetric(stats.nonMovingItems)}</strong>
                    <small>Without qualifying movement</small>
                </div>
                <div className="product-stat-card">
                    <div className="product-stat-icon low-stock-icon"><AlertTriangle size={22} /></div>
                    <span>Reorder Required</span>
                    <strong>{formatMetric(stats.reorderRequired)}</strong>
                    <small>{stats.reorderAvailable ? "Configured inventory reorder levels" : "Reorder levels not configured"}</small>
                </div>
                <div className="product-stat-card">
                    <div className="product-stat-icon out-stock-icon"><Package size={22} /></div>
                    <span>Zero Stock</span>
                    <strong>{formatMetric(stats.zeroStock)}</strong>
                    <small>{stats.inventoryAvailable ? "Known ERP stock records" : "ERP stock data unavailable"}</small>
                </div>
                <div className="product-stat-card">
                    <div className="product-stat-icon negative-stock-icon"><TrendingDown size={22} /></div>
                    <span>Negative Stock</span>
                    <strong>{formatMetric(stats.negativeStock)}</strong>
                    <small>{stats.inventoryAvailable ? "Known ERP stock records" : "ERP stock data unavailable"}</small>
                </div>
            </div>

            {statsError && <div className="product-error product-stats-error" role="alert">{statsError}</div>}
            {productActionError && <div className="product-error product-stats-error" role="alert">{productActionError}</div>}



            {/* PRODUCT CONTENT */}
            <div className="product-content-card">

                <div className="product-content-header">
                    <h2>Products</h2>

                    <div className="product-search-filter">

                        {/* Search */}

                        <div className="product-search-box">
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Search by product name, code, brand or barcode..."
                            />
                            <Search size={16} className="product-search-icon" />
                        </div>



                        {/* Category */}
                        <select
                            value={selectedCategory}
                            onChange={(e) => {
                                setSelectedCategory(e.target.value);
                                setSelectedSubCategory("");
                            }}
                        >
                            <option value="">All Categories</option>
                            {categoryOptions.map((category) => (
                                <option key={category} value={category}>{category}</option>
                            ))}
                        </select>

                        {/* Sub Category */}
                        <select
                            value={selectedSubCategory}
                            onChange={(e) => setSelectedSubCategory(e.target.value)}
                        >
                            <option value="">All Sub Categories</option>
                            {subCategoryOptions.map((subCategory) => (
                                <option key={subCategory} value={subCategory}>{subCategory}</option>
                            ))}
                        </select>

                        {/* Brand */}
                        <select
                            value={selectedCompany}
                            onChange={(e) => setSelectedCompany(e.target.value)}
                        >
                            <option value="">All Brands</option>
                            {companyOptions.map((company) => (
                                <option key={company} value={company}>{company}</option>
                            ))}
                        </select>

                        {/* Status */}
                        <select
                            value={selectedStatus}
                            onChange={(e) => setSelectedStatus(e.target.value)}
                        >
                            <option value="">All Status</option>
                            <option value="ACTIVE">Active</option>
                            <option value="INACTIVE">Inactive</option>
                        </select>

                        <select
                            value={selectedMovementStatus}
                            onChange={(e) => setSelectedMovementStatus(e.target.value)}
                            aria-label="Filter by movement status"
                        >
                            <option value="">All Movement</option>
                            <option value="moving">Moving</option>
                            <option value="non-moving">Non-moving</option>
                        </select>

                        {/* Reset */}
                        <button
                            type="button"
                            className="product-reset-btn"
                            onClick={() => {
                                setSearchTerm("");
                                setSelectedCategory("");
                                setSelectedSubCategory("");
                                setSelectedCompany("");
                                setSelectedStatus("");
                                setSelectedMovementStatus("");
                                setMovementPeriod(30);
                                setMovementBasis("all");
                            }}
                        >
                            Reset
                        </button>

                    </div>
                </div>


                <div className="product-summary-tabs" role="tablist" aria-label="Product summary views">
                    {[
                        ["summary", "Summary"],
                        ["group", "Group"],
                        ["category", "Category"],
                        ["itemLedger", "Item Ledger"],
                    ].map(([view, label]) => (
                        <button
                            type="button"
                            role="tab"
                            aria-selected={summaryView === view}
                            className={summaryView === view ? "active" : ""}
                            key={view}
                            onClick={() => setSummaryView(view)}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {summaryView === "group" || summaryView === "category" ? (
                    <div className="product-table-wrapper">
                        <table className="product-summary-table">
                            <thead>
                                <tr>
                                    <th>{summaryView === "group" ? "Product Group" : "Category"}</th>
                                    <th>Products</th>
                                    <th>Available Stock</th>
                                    <th>Moving Items</th>
                                    <th>Reorder Required</th>
                                </tr>
                            </thead>
                            <tbody>
                                {getSummaryRows(summaryView === "group" ? "group" : "category").length === 0 ? (
                                    <tr><td colSpan="5">No matching products found.</td></tr>
                                ) : getSummaryRows(summaryView === "group" ? "group" : "category").map((row) => (
                                    <tr key={row.name}>
                                        <td>{row.name}</td>
                                        <td>{row.products}</td>
                                        <td>{row.stockKnown ? row.stock.toLocaleString("en-IN") : "N/A"}</td>
                                        <td>{statsLoading ? "…" : statsError ? "N/A" : row.moving}</td>
                                        <td>{statsLoading ? "…" : stats.reorderAvailable ? row.reorder : "N/A"}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : summaryView === "itemLedger" ? (
                    statsLoading ? (
                        <div className="product-loading">Loading item ledger...</div>
                    ) : statsError ? (
                        <div className="product-error">{statsError}</div>
                    ) : (
                        <>
                            {itemLedgerTruncated && (
                                <p className="product-ledger-note">
                                    Showing the most recent 500 matching transactions.
                                </p>
                            )}
                            <div className="product-table-wrapper">
                                <table className="product-summary-table">
                                    <thead>
                                        <tr>
                                            <th>Date</th>
                                            <th>Product</th>
                                            <th>Product Code</th>
                                            <th>Transaction</th>
                                            <th>Quantity</th>
                                            <th>Warehouse / Plant</th>
                                            <th>Reference</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredItemLedger.length === 0 ? (
                                            <tr><td colSpan="7">No qualifying ERP transactions in this period.</td></tr>
                                        ) : filteredItemLedger.map((entry, index) => (
                                            <tr key={`${entry.reference}-${entry.product}-${entry.date}-${index}`}>
                                                <td>{entry.date ? new Date(entry.date).toLocaleDateString() : "-"}</td>
                                                <td>{entry.productName}</td>
                                                <td>{entry.sku || "-"}</td>
                                                <td>{entry.type}</td>
                                                <td>{entry.quantity} {entry.unit}</td>
                                                <td>{entry.warehouse || "-"}</td>
                                                <td>{entry.reference || "-"}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )
                ) : loading ? (
                    <div className="product-loading">
                        Loading products...
                    </div>
                ) : error ? (
                    <div className="product-error">
                        {error}
                    </div>
                ) : (
                    <div className="product-table-wrapper">
                        <table className="product-table">
                            <thead>
                                <tr>
                                    <th className="checkbox-column">
                                        <input
                                            type="checkbox"
                                            checked={
                                                filteredProducts.length > 0 &&
                                                selectedProducts.length === filteredProducts.length
                                            }
                                            onChange={(e) => {
                                                if (e.target.checked) {
                                                    setSelectedProducts(
                                                        filteredProducts.map((product) => product._id)
                                                    );
                                                } else {
                                                    setSelectedProducts([]);
                                                }
                                            }}
                                        />
                                    </th>
                                    <th>Image</th>
                                    <th>Product Details</th>
                                    <th>Product Code / Barcode</th>
                                    <th>Category</th>
                                    <th>Subcategory</th>
                                    <th>Brand</th>
                                    <th>Group</th>
                                    <th>Packing Size</th>
                                    <th>Price</th>
                                    <th>ERP Stock</th>
                                    <th>Movement</th>
                                    <th>Sale</th>
                                    <th>Status</th>
                                    <th>Action</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredProducts.length === 0 ?
                                    (
                                        <tr>
                                            <td colSpan="15">
                                                No products found
                                            </td>
                                        </tr>
                                    ) : (
                                        paginatedProducts.map((product) => (
                                            <tr key={product._id}>

                                                <td>
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedProducts.includes(product._id)}
                                                        onChange={(e) => {
                                                            if (e.target.checked) {
                                                                setSelectedProducts((prev) => [
                                                                    ...prev,
                                                                    product._id
                                                                ]);
                                                            } else {
                                                                setSelectedProducts((prev) =>
                                                                    prev.filter((id) => id !== product._id)
                                                                );
                                                            }
                                                        }}
                                                    />
                                                </td>

                                                <td>
                                                    {product.image ? (
                                                        <img
                                                            src={getMediaUrl(product.image)}
                                                            alt={product.productName}
                                                            className="product-table-image"
                                                        />
                                                    ) : (
                                                        <div className="product-table-image-placeholder">
                                                            No Image
                                                        </div>
                                                    )}
                                                </td>

                                                <td className="product-name-cell">
                                                    <span>{product.productName}</span>
                                                    {product.description && (
                                                        <small className="product-description-preview">
                                                            {product.description}
                                                        </small>
                                                    )}
                                                </td>

                                                <td>
                                                    <div className="product-barcode-cell">{product.sku}</div>
                                                    <small>
                                                        {product.barcode || "-"}
                                                    </small>
                                                </td>

                                                <td>
                                                    {product.category}
                                                </td>

                                                <td>
                                                    {product.subCategory || "-"}
                                                </td>

                                                <td>
                                                    {getProductCompany(product) || "-"}
                                                </td>

                                                <td>
                                                    {product.group || "-"}
                                                </td>

                                                <td>
                                                    {formatPackingSize(product.packingSize)}
                                                </td>

                                                <td>
                                                    ₹{product.mrp}
                                                </td>

                                                <td>
                                                    {productMetricById.get(String(product._id))?.stockQuantity ?? "N/A"}
                                                </td>

                                                <td>
                                                    {statsLoading
                                                        ? "…"
                                                        : !productMetricById.has(String(product._id))
                                                            ? "N/A"
                                                            : productMetricById.get(String(product._id)).isMoving
                                                                ? "Moving"
                                                                : "Non-moving"}
                                                </td>

                                                <td>
                                                    {product.saleEnabled === false ? "Disabled" : "Enabled"}
                                                </td>

                                                <td className={`product-status-cell ${String(product.status || "").toLowerCase()}`}>
                                                    <span>{product.status}</span>
                                                </td>

                                                <td className="product-action-cell">
                                                    <button
                                                        type="button"
                                                        className="product-action-btn"
                                                        title="View Product"
                                                        onClick={() => handleViewProduct(product._id)}
                                                    >
                                                        <Eye size={17} />
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="product-action-btn"
                                                        title="Edit Product"
                                                        onClick={() => handleEditProduct(product._id)}
                                                    >
                                                        <Pencil size={17} />
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="product-action-btn delete-action"
                                                        title="Delete Product"
                                                        onClick={() => handleDeleteProduct(product._id)}
                                                    >
                                                        <Trash2 size={17} />
                                                    </button>

                                                </td>

                                            </tr>
                                        ))
                                    )}
                            </tbody>
                        </table>
                    </div>
                )}


                {summaryView === "summary" && <div className="product-table-footer">

                    <span>
                        Showing{" "}
                        {filteredProducts.length === 0 ? 0 : startIndex + 1}
                        {"–"}
                        {Math.min(endIndex, filteredProducts.length)} of{" "}
                        {filteredProducts.length} entries
                    </span>

                    <div className="product-pagination">

                        <button
                            disabled={currentPage === 1}
                            onClick={() =>
                                setCurrentPage((prev) => prev - 1)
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
                                className={
                                    currentPage === page ? "active" : ""
                                }
                                onClick={() => setCurrentPage(page)}
                            >
                                {page}
                            </button>
                        ))}

                        <button
                            disabled={
                                currentPage === totalPages ||
                                totalPages === 0
                            }
                            onClick={() =>
                                setCurrentPage((prev) => prev + 1)
                            }
                        >
                            <ChevronRight size={16} />
                        </button>

                    </div>

                </div>}

            </div>

            {/* ============ VIEW MODAL ============ */}
            {showViewModal && selectedProduct && (
                <div className="product-modal-overlay">
                    <div className="product-view-modal">

                        <div className="product-modal-header">
                            <h2>Product Details</h2>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowViewModal(false);
                                    setSelectedProduct(null);
                                }}
                            >
                                ×
                            </button>
                        </div>

                        <div className="product-details-grid">

                            <div className="product-view-image-section">
                                <label>Product Image</label>

                                {selectedProduct.image ? (
                                    <img
                                        src={getMediaUrl(selectedProduct.image)}
                                        alt={selectedProduct.productName}
                                        className="product-view-image"
                                    />
                                ) : (
                                    <div className="product-view-no-image">
                                        No Image Available
                                    </div>
                                )}
                            </div>

                            <div>
                                <label>Product Name</label>
                                <strong>{selectedProduct.productName || "-"}</strong>
                            </div>

                            <div>
                                <label>SKU</label>
                                <strong>{selectedProduct.sku || "-"}</strong>
                            </div>

                            <div>
                                <label>Barcode</label>
                                <strong>{selectedProduct.barcode || "-"}</strong>
                            </div>

                            <div>
                                <label>Category</label>
                                <strong>{selectedProduct.category || "-"}</strong>
                            </div>

                            <div>
                                <label>Subcategory</label>
                                <strong>{selectedProduct.subCategory || "-"}</strong>
                            </div>

                            <div>
                                <label>Brand</label>
                                <strong>{getProductCompany(selectedProduct) || "-"}</strong>
                            </div>

                            <div>
                                <label>Group</label>
                                <strong>{selectedProduct.group || "-"}</strong>
                            </div>

                            <div>
                                <label>Packing Size</label>
                                <strong>{formatPackingSize(selectedProduct.packingSize) || "-"}</strong>
                            </div>

                            <div>
                                <label>Variant Family</label>
                                <strong>{selectedProduct.variantFamily || "-"}</strong>
                            </div>

                            <div>
                                <label>Base</label>
                                <strong>{selectedProduct.baseType || "Not configured"}</strong>
                            </div>

                            <div>
                                <label>MRP</label>
                                <strong>₹{selectedProduct.mrp || 0}</strong>
                            </div>

                            <div>
                                <label>Status</label>
                                <strong>{selectedProduct.status || "-"}</strong>
                            </div>

                            <div>
                                <label>Sale Status</label>
                                <strong>{selectedProduct.saleEnabled === false ? "Disabled" : "Enabled"}</strong>
                            </div>

                            <div className="product-description-detail">
                                <label>Description</label>
                                <strong>{selectedProduct.description || "-"}</strong>
                            </div>

                        </div>

                        <div className="product-modal-footer">
                            <button
                                className="product-modal-close-btn"
                                type="button"
                                onClick={() => {
                                    setShowViewModal(false);
                                    setSelectedProduct(null);
                                }}
                            >
                                Close
                            </button>
                        </div>

                    </div>
                </div>
            )}

            {/* ============ EDIT MODAL ============ */}
            {showEditModal && editingProduct && (
                <div className="product-modal-overlay">
                    <div className="product-view-modal">

                        <div className="product-modal-header">
                            <h2>Edit Product</h2>

                            <button
                                type="button"
                                onClick={() => {
                                    setShowEditModal(false);
                                    setEditingProduct(null);
                                    setEditProductImage(null);
                                    setEditProductImagePreview(null);
                                }}
                            >
                                ×
                            </button>
                        </div>

                        <form onSubmit={handleUpdateProduct}>

                            {attributeLoadError && (
                                <p className="product-attribute-error" role="alert">
                                    {attributeLoadError}
                                </p>
                            )}

                            <div className="product-edit-grid">

                                <div className="product-image-upload-section">
                                    <label>Product Image</label>

                                    {editProductImagePreview ? (
                                        <div className="product-edit-image-preview">
                                            <img src={editProductImagePreview} alt="Preview" />
                                            <small className="product-new-image-label">New Image</small>
                                        </div>
                                    ) : editingProduct.image ? (
                                        <div className="product-edit-image-preview">
                                            <img
                                                src={getMediaUrl(editingProduct.image)}
                                                alt={editingProduct.productName}
                                            />
                                            <small className="product-current-image-label">Current Image</small>
                                        </div>
                                    ) : (
                                        <div className="product-no-image-placeholder">
                                            No Image
                                        </div>
                                    )}

                                    <input
                                        type="file"
                                        accept="image/jpeg,image/jpg,image/png,image/webp"
                                        onChange={handleEditProductImageChange}
                                        className="product-file-input"
                                    />

                                    {editProductImage && (
                                        <small className="product-selected-image-name">
                                            Selected: {editProductImage.name}
                                        </small>
                                    )}
                                </div>

                                <div>
                                    <label>Product Name</label>
                                    <input
                                        type="text"
                                        value={editingProduct.productName || ""}
                                        onChange={(e) =>
                                            setEditingProduct({
                                                ...editingProduct,
                                                productName: e.target.value,
                                            })
                                        }
                                    />
                                </div>

                                <div>
                                    <label>SKU</label>
                                    <input
                                        type="text"
                                        value={editingProduct.sku || ""}
                                        readOnly
                                    />
                                </div>

                                <div>
                                    <label>Barcode</label>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={6}
                                        value={editingProduct.barcode || ""}
                                        onChange={(e) => {
                                            const value = e.target.value.replace(/\D/g, "");

                                            if (value.length <= 6) {
                                                setEditingProduct({
                                                    ...editingProduct,
                                                    barcode: value,
                                                });
                                            }
                                        }}
                                        pattern="\d{6}"
                                        title="Barcode must be exactly 6 digits"
                                    />
                                </div>

                                <div>
                                    {renderAttributeLabel(
                                        "Category",
                                        "category",
                                        "editingProduct"
                                    )}
                                    <select
                                        required
                                        value={editingProduct.category || ""}
                                        onChange={(e) =>
                                            setEditingProduct({
                                                ...editingProduct,
                                                category: e.target.value,
                                                subCategory: "",
                                            })
                                        }
                                    >
                                        <option value="">Select Category</option>
                                        {categoryOptions.map((category) => (
                                            <option key={category} value={category}>{category}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    {renderAttributeLabel(
                                        "Subcategory",
                                        "subcategory",
                                        "editingProduct",
                                        editingProduct.category || ""
                                    )}
                                    <select
                                        value={editingProduct.subCategory || ""}
                                        onChange={(e) =>
                                            setEditingProduct({
                                                ...editingProduct,
                                                subCategory: e.target.value,
                                            })
                                        }
                                    >
                                        <option value="">Select Subcategory</option>
                                        {editSubCategoryOptions.map((subCategory) => (
                                            <option key={subCategory} value={subCategory}>{subCategory}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    {renderAttributeLabel(
                                        "Group",
                                        "group",
                                        "editingProduct"
                                    )}
                                    <select
                                        required
                                        value={editingProduct.group || ""}
                                        onChange={(e) =>
                                            setEditingProduct({
                                                ...editingProduct,
                                                group: e.target.value,
                                            })
                                        }
                                    >
                                        <option value="">Select Group</option>
                                        {groupOptions.map((group) => (
                                            <option key={group} value={group}>{group}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    {renderAttributeLabel(
                                        "Brand",
                                        "company",
                                        "editingProduct"
                                    )}
                                    <select
                                        required
                                        value={editingProduct.company || editingProduct.brand || ""}
                                        onChange={(e) => {
                                            const company = e.target.value;
                                            setEditingProduct({
                                                ...editingProduct,
                                                company,
                                                brand: company,
                                            });
                                        }}
                                    >
                                        <option value="">Select Brand</option>
                                        {companyOptions.map((company) => (
                                            <option key={company} value={company}>{company}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label htmlFor="edit-packing-size">Packing Size (LTR)</label>
                                    <div className="product-packing-size-input">
                                        <input
                                            id="edit-packing-size"
                                            required
                                            type="text"
                                            inputMode="decimal"
                                            pattern="(?=.*[1-9])[0-9]+([.][0-9]+)?"
                                            title="Enter a positive number only. LTR is added automatically."
                                            maxLength="12"
                                            value={editingProduct.packingSize || ""}
                                            onChange={(e) => {
                                                const value = e.target.value;
                                                if (/^\d*(?:\.\d*)?$/.test(value)) {
                                                    setEditingProduct({
                                                        ...editingProduct,
                                                        packingSize: value,
                                                    });
                                                }
                                            }}
                                        />
                                        <span>LTR</span>
                                    </div>
                                    <small>Enter the number only; LTR is added automatically.</small>
                                </div>

                                <div>
                                    <label>Variant Family</label>
                                    <input
                                        list="edit-variant-families"
                                        value={editingProduct.variantFamily || ""}
                                        onChange={(e) => setEditingProduct({ ...editingProduct, variantFamily: e.target.value })}
                                        placeholder="Same family for related SKUs"
                                    />
                                    <datalist id="edit-variant-families">
                                        {getUniqueValues(products.map((product) => product.variantFamily)).map((family) => (
                                            <option key={family} value={family} />
                                        ))}
                                    </datalist>
                                    <small>Use the exact same family for related pack and base SKUs. Leave blank for a standalone SKU.</small>
                                </div>

                                <div>
                                    <label>Base</label>
                                    <select value={editingProduct.baseType || ""} onChange={(e) => setEditingProduct({ ...editingProduct, baseType: e.target.value })}>
                                        <option value="">Not configured</option>
                                        {PRODUCT_BASES.map((base) => <option key={base} value={base}>{base}</option>)}
                                    </select>
                                </div>

                                <div>
                                    <label>MRP</label>
                                    <input
                                        type="number"
                                        value={editingProduct.mrp || ""}
                                        onChange={(e) =>
                                            setEditingProduct({
                                                ...editingProduct,
                                                mrp: e.target.value,
                                            })
                                        }
                                    />
                                </div>

                                <div>
                                    <label>Discount Price</label>

                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={editingProduct.discountPrice || ""}
                                        onChange={(e) => {
                                            const value = e.target.value;

                                            if (/^\d*(\.\d{0,2})?$/.test(value)) {
                                                setEditingProduct({
                                                    ...editingProduct,
                                                    discountPrice: value,
                                                });
                                            }
                                        }}
                                    />
                                </div>

                                <div>
                                    <label>Status</label>
                                    <select
                                        value={editingProduct.status || "ACTIVE"}
                                        onChange={(e) =>
                                            setEditingProduct({
                                                ...editingProduct,
                                                status: e.target.value,
                                            })
                                        }
                                    >
                                        <option value="ACTIVE">ACTIVE</option>
                                        <option value="INACTIVE">INACTIVE</option>
                                    </select>
                                </div>

                                <div>
                                    <label>Sale Status</label>
                                    <select
                                        value={editingProduct.saleEnabled === false ? "false" : "true"}
                                        onChange={(e) =>
                                            setEditingProduct({
                                                ...editingProduct,
                                                saleEnabled: e.target.value === "true",
                                            })
                                        }
                                    >
                                        <option value="true">Sale Enabled</option>
                                        <option value="false">Sale Disabled</option>
                                    </select>
                                </div>

                                <div className="product-description-field">
                                    <label>Product Description</label>
                                    <textarea
                                        rows="3"
                                        value={editingProduct.description || ""}
                                        onChange={(e) =>
                                            setEditingProduct({
                                                ...editingProduct,
                                                description: e.target.value,
                                            })
                                        }
                                    />
                                </div>

                            </div>

                            <div className="product-modal-footer">

                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowEditModal(false);
                                        setEditingProduct(null);
                                        setEditProductImage(null);
                                        setEditProductImagePreview(null);
                                    }}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={editLoading}
                                    className="save-product-btn"
                                >
                                    {editLoading ? "Updating..." : "Update Product"}
                                </button>

                            </div>

                        </form>

                    </div>
                </div>
            )}

            {/* ============ ADD MODAL ============ */}
            {showAddModal && (
                <div className="product-modal-overlay">
                    <div className="product-view-modal">

                        <div className="product-modal-header">
                            <h2>Add Product</h2>
                            <button
                                type="button"
                                onClick={closeAddProductModal}
                            >
                                ×
                            </button>
                        </div>

                        <form onSubmit={handleAddProduct}>

                            {attributeLoadError && (
                                <p className="product-attribute-error" role="alert">
                                    {attributeLoadError}
                                </p>
                            )}

                            <div className="product-edit-grid">

                                <div className="product-image-upload-section">
                                    <label>Product Image</label>

                                    {newProductImagePreview ? (
                                        <div className="product-edit-image-preview">
                                            <img src={newProductImagePreview} alt="Preview" />
                                        </div>
                                    ) : (
                                        <div className="product-no-image-placeholder">
                                            No Image Selected
                                        </div>
                                    )}

                                    <input
                                        type="file"
                                        accept="image/jpeg,image/jpg,image/png,image/webp"
                                        onChange={handleNewProductImageChange}
                                        className="product-file-input"
                                    />

                                    {newProductImage && (
                                        <small className="product-selected-image-name">
                                            Selected: {newProductImage.name}
                                        </small>
                                    )}
                                </div>

                                <div>
                                    <label>Product Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={newProduct.productName}
                                        onChange={(e) =>
                                            setNewProduct({
                                                ...newProduct,
                                                productName: e.target.value,
                                            })
                                        }
                                    />
                                </div>

                                <div>
                                    <label>SKU</label>
                                    <input
                                        type="text"
                                        value={productReservation?.sku || ""}
                                        placeholder={reservingProduct ? "Generating SKU..." : ""}
                                        readOnly
                                    />
                                    {productReservationError && (
                                        <p role="alert">
                                            {productReservationError}{" "}
                                            <button type="button" onClick={reserveProductSku}>Retry</button>
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label>Barcode</label>
                                    <input
                                        type="text"
                                        value={newProduct.barcode}
                                        onChange={(e) =>
                                            setNewProduct({
                                                ...newProduct,
                                                barcode: e.target.value,
                                            })
                                        }
                                    />
                                </div>

                                <div>
                                    {renderAttributeLabel(
                                        "Category",
                                        "category",
                                        "newProduct"
                                    )}
                                    <select
                                        required
                                        value={newProduct.category}
                                        onChange={(e) =>
                                            setNewProduct({
                                                ...newProduct,
                                                category: e.target.value,
                                                subCategory: "",
                                            })
                                        }
                                    >
                                        <option value="">Select Category</option>
                                        {categoryOptions.map((category) => (
                                            <option key={category} value={category}>{category}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    {renderAttributeLabel(
                                        "Subcategory",
                                        "subcategory",
                                        "newProduct",
                                        newProduct.category
                                    )}
                                    <select
                                        value={newProduct.subCategory}
                                        onChange={(e) =>
                                            setNewProduct({
                                                ...newProduct,
                                                subCategory: e.target.value,
                                            })
                                        }
                                    >
                                        <option value="">Select Subcategory</option>
                                        {addSubCategoryOptions.map((subCategory) => (
                                            <option key={subCategory} value={subCategory}>{subCategory}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    {renderAttributeLabel(
                                        "Brand",
                                        "company",
                                        "newProduct"
                                    )}
                                    <select
                                        required
                                        value={newProduct.company}
                                        onChange={(e) => {
                                            const company = e.target.value;
                                            setNewProduct({
                                                ...newProduct,
                                                company,
                                                brand: company,
                                            });
                                        }}
                                    >
                                        <option value="">Select Brand</option>
                                        {companyOptions.map((company) => (
                                            <option key={company} value={company}>{company}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    {renderAttributeLabel(
                                        "Group",
                                        "group",
                                        "newProduct"
                                    )}
                                    <select
                                        required
                                        value={newProduct.group}
                                        onChange={(e) =>
                                            setNewProduct({
                                                ...newProduct,
                                                group: e.target.value,
                                            })
                                        }
                                    >
                                        <option value="">Select Group</option>
                                        {groupOptions.map((group) => (
                                            <option key={group} value={group}>{group}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label htmlFor="new-packing-size">Packing Size (LTR)</label>
                                    <div className="product-packing-size-input">
                                        <input
                                            id="new-packing-size"
                                            required
                                            type="text"
                                            inputMode="decimal"
                                            pattern="(?=.*[1-9])[0-9]+([.][0-9]+)?"
                                            title="Enter a positive number only. LTR is added automatically."
                                            maxLength="12"
                                            value={newProduct.packingSize}
                                            onChange={(e) => {
                                                const value = e.target.value;
                                                if (/^\d*(?:\.\d*)?$/.test(value)) {
                                                    setNewProduct({
                                                        ...newProduct,
                                                        packingSize: value,
                                                    });
                                                }
                                            }}
                                        />
                                        <span>LTR</span>
                                    </div>
                                    <small>Enter the number only; LTR is added automatically.</small>
                                </div>

                                <div>
                                    <label>Variant Family</label>
                                    <input
                                        list="new-variant-families"
                                        value={newProduct.variantFamily}
                                        onChange={(e) => setNewProduct({ ...newProduct, variantFamily: e.target.value })}
                                        placeholder="Same family for related SKUs"
                                    />
                                    <datalist id="new-variant-families">
                                        {getUniqueValues(products.map((product) => product.variantFamily)).map((family) => (
                                            <option key={family} value={family} />
                                        ))}
                                    </datalist>
                                    <small>Use the exact same family for related pack and base SKUs. Leave blank for a standalone SKU.</small>
                                </div>

                                <div>
                                    <label>Base</label>
                                    <select value={newProduct.baseType} onChange={(e) => setNewProduct({ ...newProduct, baseType: e.target.value })}>
                                        <option value="">Not configured</option>
                                        {PRODUCT_BASES.map((base) => <option key={base} value={base}>{base}</option>)}
                                    </select>
                                </div>

                                <div>
                                    <label>MRP</label>
                                    <input
                                        type="number"
                                        required
                                        min="0"
                                        value={newProduct.mrp}
                                        onChange={(e) =>
                                            setNewProduct({
                                                ...newProduct,
                                                mrp: e.target.value,
                                            })
                                        }
                                    />
                                </div>

                                <div>
                                    <label>Sale Status</label>
                                    <select
                                        value={newProduct.saleEnabled ? "true" : "false"}
                                        onChange={(e) =>
                                            setNewProduct({
                                                ...newProduct,
                                                saleEnabled: e.target.value === "true",
                                            })
                                        }
                                    >
                                        <option value="true">Sale Enabled</option>
                                        <option value="false">Sale Disabled</option>
                                    </select>
                                </div>

                                <div>
                                    <label>Status</label>
                                    <select
                                        value={newProduct.status}
                                        onChange={(e) =>
                                            setNewProduct({
                                                ...newProduct,
                                                status: e.target.value,
                                            })
                                        }
                                    >
                                        <option value="ACTIVE">ACTIVE</option>
                                        <option value="INACTIVE">INACTIVE</option>
                                    </select>
                                </div>

                                <div className="product-description-field">
                                    <label>Product Description</label>
                                    <textarea
                                        rows="3"
                                        value={newProduct.description}
                                        onChange={(e) =>
                                            setNewProduct({
                                                ...newProduct,
                                                description: e.target.value,
                                            })
                                        }
                                    />
                                </div>

                            </div>

                            <div className="product-modal-footer">

                                <button
                                    type="button"
                                    onClick={closeAddProductModal}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="save-product-btn"
                                    disabled={addLoading || !productReservation?.reservationToken}
                                >
                                    {addLoading ? "Adding..." : "Add Product"}
                                </button>

                            </div>

                        </form>

                    </div>
                </div>
            )}

            {attributeDialog && (
                <div className="product-modal-overlay">
                    <div
                        className="product-attribute-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="product-attribute-dialog-title"
                    >
                        <div className="product-modal-header">
                            <h2 id="product-attribute-dialog-title">
                                Create {PRODUCT_ATTRIBUTE_LABELS[attributeDialog.type]}
                            </h2>
                            <button
                                type="button"
                                aria-label="Close create option dialog"
                                onClick={() => {
                                    setAttributeDialog(null);
                                    setAttributeError("");
                                }}
                            >
                                ×
                            </button>
                        </div>

                        <form onSubmit={handleCreateProductAttribute}>
                            <div className="product-attribute-modal-body">
                                {attributeDialog.type === "subcategory" && (
                                    <label>
                                        Parent Category
                                        <input
                                            type="text"
                                            value={attributeDialog.parentCategory}
                                            readOnly
                                        />
                                    </label>
                                )}
                                <label>
                                    {PRODUCT_ATTRIBUTE_LABELS[attributeDialog.type]} Name
                                    <input
                                        type="text"
                                        autoFocus
                                        required
                                        value={attributeValue}
                                        onChange={(event) => setAttributeValue(event.target.value)}
                                        placeholder={`Enter ${PRODUCT_ATTRIBUTE_LABELS[attributeDialog.type].toLowerCase()} name`}
                                    />
                                </label>
                                {attributeError && (
                                    <p className="product-attribute-error" role="alert">
                                        {attributeError}
                                    </p>
                                )}
                            </div>

                            <div className="product-modal-footer">
                                <button
                                    type="button"
                                    disabled={attributeLoading}
                                    onClick={() => {
                                        setAttributeDialog(null);
                                        setAttributeError("");
                                    }}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="save-product-btn"
                                    disabled={attributeLoading}
                                >
                                    {attributeLoading ? "Creating..." : "Create"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

        </div>
    );
};

export default ProductManagement;