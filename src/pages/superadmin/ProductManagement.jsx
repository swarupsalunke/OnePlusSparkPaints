import { useEffect, useState } from "react";
import axios from "axios";
import {
    Eye,
    Pencil,
    Trash2,
    MoreVertical,
    Package,
    PackageCheck,
    PackageX,
    AlertTriangle,
    PackageMinus,
    Filter,
    ChevronRight,
    Upload,
    Download,
    Search,
    ChevronLeft,
} from "lucide-react";
import "../../css/superadmin/productmanagement.css";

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

const PRODUCT_ATTRIBUTE_LABELS = {
    category: "Category",
    subcategory: "Subcategory",
    company: "Company",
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
        totalProducts: 0,
        activeProducts: 0,
        lowStockProducts: 0,
        outOfStockProducts: 0,
        inactiveProducts: 0,
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [topConsumedItems, setTopConsumedItems] = useState([]);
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

    const [searchTerm, setSearchTerm] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("");
    const [selectedSubCategory, setSelectedSubCategory] = useState("");
    const [selectedCompany, setSelectedCompany] = useState("");
    const [selectedStatus, setSelectedStatus] = useState("");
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
        mrp: "",
        status: "ACTIVE",
    });
    const [newProductImage, setNewProductImage] = useState(null);
    const [newProductImagePreview, setNewProductImagePreview] = useState(null);

    const [editProductImage, setEditProductImage] = useState(null);
    const [editProductImagePreview, setEditProductImagePreview] = useState(null);

    const API_URL = "https://oneplussparkpaintsserver.onrender.com/api/products";
    const SERVER_URL = "https://oneplussparkpaintsserver.onrender.com";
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
    const packingSizeOptions = getUniqueValues([
        ...productAttributes.packingSizes,
        ...products.map((product) => product.packingSize),
    ]);

    //     =
    // FETCH PRODUCTS
    //     =

    const fetchProducts = async () => {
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
    };

    const fetchProductAttributes = async () => {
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
    };

    //     =
    // FETCH PRODUCT STATS
    //     =

    const fetchProductStats = async () => {
        try {
            const token = localStorage.getItem("token");

            const response = await axios.get(`${API_URL}/stats`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            setStats(
                response.data.stats || {
                    totalProducts: 0,
                    activeProducts: 0,
                    lowStockProducts: 0,
                    outOfStockProducts: 0,
                    inactiveProducts: 0,
                }
            );
        } catch (error) {
            console.error("Fetch product stats error:", error);
        }
    };

    const handleViewProduct = async (id) => {
        try {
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
        }
    };

    const handleEditProduct = async (id) => {
        try {
            const token = localStorage.getItem("token");

            const response = await axios.get(`${API_URL}/${id}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            setEditingProduct(response.data.product);
            setEditProductImage(null);
            setEditProductImagePreview(null);
            setShowEditModal(true);
        } catch (error) {
            console.error("Edit product fetch error:", error);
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
        }
    };

    const handleAddProduct = async (e) => {
        e.preventDefault();

        try {
            setAddLoading(true);

            const token = localStorage.getItem("token");

            const formData = new FormData();

            Object.entries(newProduct).forEach(
                ([key, value]) => {
                    formData.append(key, value);
                }
            );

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
                mrp: "",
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

    const filteredProducts = products.filter((product) => {
        const search = searchTerm.toLowerCase().trim();

        const matchesSearch =
            !search ||
            product.productName?.toLowerCase().includes(search) ||
            product.sku?.toLowerCase().includes(search) ||
            product.barcode?.toLowerCase().includes(search) ||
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

        return (
            matchesSearch &&
            matchesCategory &&
            matchesSubCategory &&
            matchesCompany &&
            matchesStatus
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
        selectedStatus
    ]);
    //     =
    // INITIAL LOAD
    //     =

    useEffect(() => {
        const loadData = async () => {
            setLoading(true);

            await Promise.all([
                fetchProducts(),
                fetchProductStats(),
                fetchProductAttributes(),
            ]);

            setLoading(false);
        };

        loadData();
    }, []);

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
                    <button className="users-secondary-btn">
                        <Upload size={16} />
                        Import
                    </button>

                    <button className="users-secondary-btn">
                        <Download size={16} />
                        Export
                    </button>


                    <button
                        type="button"
                        onClick={() => setShowAddModal(true)}
                    >
                        + Add Product
                    </button>
                </div>
            </div>


            {/* =============== PRODUCT STATS================= */}

            <div className="product-stats-grid">

                {/* Total Products */}
                <div className="product-stat-card">
                    <div className="product-stat-icon total-products-icon">
                        <Package size={22} />
                    </div>

                    <span>Total Products</span>

                    <strong>{stats.totalProducts}</strong>

                    <small>All registered products</small>
                </div>


                {/* Active Products */}
                <div className="product-stat-card">
                    <div className="product-stat-icon active-products-icon">
                        <PackageCheck size={22} />
                    </div>

                    <span>Active Products</span>

                    <strong>{stats.activeProducts}</strong>

                    <small>Currently active</small>
                </div>


                {/* Low Stock */}
                <div className="product-stat-card">
                    <div className="product-stat-icon low-stock-icon">
                        <AlertTriangle size={22} />
                    </div>

                    <span>Low Stock</span>

                    <strong>{stats.lowStockProducts}</strong>

                    <small>Products running low</small>
                </div>


                {/* Out of Stock */}
                <div className="product-stat-card">
                    <div className="product-stat-icon out-stock-icon">
                        <PackageX size={22} />
                    </div>

                    <span>Out of Stock</span>

                    <strong>{stats.outOfStockProducts}</strong>

                    <small>Currently unavailable</small>
                </div>


                {/* Inactive Products */}
                <div className="product-stat-card">
                    <div className="product-stat-icon inactive-products-icon">
                        <PackageMinus size={22} />
                    </div>

                    <span>Inactive Products</span>

                    <strong>{stats.inactiveProducts}</strong>

                    <small>Currently inactive</small>
                </div>

            </div>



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
                                placeholder="Search by product name, SKU or barcode..."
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

                        {/* Company */}
                        <select
                            value={selectedCompany}
                            onChange={(e) => setSelectedCompany(e.target.value)}
                        >
                            <option value="">All Companies</option>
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

                        {/* More Filters */}
                        <button
                            type="button"
                            className="product-filter-btn"
                        >
                            <Filter size={16} />
                            More Filters
                        </button>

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
                            }}
                        >
                            Reset
                        </button>

                    </div>
                </div>


                {/* TABLE */}
                {loading ? (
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
                                    <th>SKU / Barcode</th>
                                    <th>Category</th>
                                    <th>Subcategory</th>
                                    <th>Company</th>
                                    <th>Group</th>
                                    <th>Packing Size</th>
                                    <th>Price</th>
                                    <th>Stock</th>
                                    <th>Status</th>
                                    <th>Action</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredProducts.length === 0 ?
                                    (
                                        <tr>
                                            <td colSpan="13">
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
                                                            src={`${SERVER_URL}${product.image}`}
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
                                                    {product.productName}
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
                                                    {product.packingSize}
                                                </td>

                                                <td>
                                                    ₹{product.mrp}
                                                </td>

                                                <td>
                                                    {product.stockQuantity}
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

                                                    <button
                                                        type="button"
                                                        className="product-action-btn"
                                                        title="More"
                                                    >
                                                        <MoreVertical size={19} />
                                                    </button>
                                                </td>

                                            </tr>
                                        ))
                                    )}
                            </tbody>
                        </table>
                    </div>
                )}


                <div className="product-table-footer">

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

                </div>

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
                                        src={`${SERVER_URL}${selectedProduct.image}`}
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
                                <label>Company</label>
                                <strong>{getProductCompany(selectedProduct) || "-"}</strong>
                            </div>

                            <div>
                                <label>Group</label>
                                <strong>{selectedProduct.group || "-"}</strong>
                            </div>

                            <div>
                                <label>Packing Size</label>
                                <strong>{selectedProduct.packingSize || "-"}</strong>
                            </div>

                            <div>
                                <label>MRP</label>
                                <strong>₹{selectedProduct.mrp || 0}</strong>
                            </div>

                            <div>
                                <label>Discount Price</label>
                                <strong>₹{selectedProduct.discountPrice || 0}</strong>
                            </div>

                            <div>
                                <label>Stock Quantity</label>
                                <strong>{selectedProduct.stockQuantity || 0}</strong>
                            </div>

                            <div>
                                <label>Status</label>
                                <strong>{selectedProduct.status || "-"}</strong>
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
                                                src={`${SERVER_URL}${editingProduct.image}`}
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
                                        onChange={(e) =>
                                            setEditingProduct({
                                                ...editingProduct,
                                                sku: e.target.value,
                                            })
                                        }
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
                                        "Company",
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
                                        <option value="">Select Company</option>
                                        {companyOptions.map((company) => (
                                            <option key={company} value={company}>{company}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    {renderAttributeLabel(
                                        "Packing Size",
                                        "packingSize",
                                        "editingProduct"
                                    )}
                                    <select
                                        required
                                        value={editingProduct.packingSize || ""}
                                        onChange={(e) =>
                                            setEditingProduct({
                                                ...editingProduct,
                                                packingSize: e.target.value,
                                            })
                                        }
                                    >
                                        <option value="">Select Packing Size</option>
                                        {packingSizeOptions.map((packingSize) => (
                                            <option key={packingSize} value={packingSize}>{packingSize}</option>
                                        ))}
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
                                    <label>Stock Quantity</label>

                                    <input
                                        type="number"
                                        min="0"
                                        step="1"
                                        value={editingProduct.stockQuantity || ""}
                                        onChange={(e) => {
                                            const value = e.target.value;

                                            if (/^\d*$/.test(value)) {
                                                setEditingProduct({
                                                    ...editingProduct,
                                                    stockQuantity: value,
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
                                onClick={() => {
                                    setShowAddModal(false);
                                    setNewProductImage(null);
                                    setNewProductImagePreview(null);
                                }}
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
                                        required
                                        value={newProduct.sku}
                                        onChange={(e) =>
                                            setNewProduct({
                                                ...newProduct,
                                                sku: e.target.value,
                                            })
                                        }
                                    />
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
                                        "Company",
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
                                        <option value="">Select Company</option>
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
                                    {renderAttributeLabel(
                                        "Packing Size",
                                        "packingSize",
                                        "newProduct"
                                    )}
                                    <select
                                        required
                                        value={newProduct.packingSize}
                                        onChange={(e) =>
                                            setNewProduct({
                                                ...newProduct,
                                                packingSize: e.target.value,
                                            })
                                        }
                                    >
                                        <option value="">Select Packing Size</option>
                                        {packingSizeOptions.map((packingSize) => (
                                            <option key={packingSize} value={packingSize}>{packingSize}</option>
                                        ))}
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

                            </div>

                            <div className="product-modal-footer">

                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowAddModal(false);
                                        setNewProductImage(null);
                                        setNewProductImagePreview(null);
                                    }}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="save-product-btn"
                                    disabled={addLoading}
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