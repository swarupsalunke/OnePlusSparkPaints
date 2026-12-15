import React, { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { Upload, Download, Filter, Search, Pencil, Eye, Trash2, X, ChevronRight, ChevronLeft, } from "lucide-react";
import "../../css/superadmin/pricemanagement.css";

const API_BASE_URL = "https://oneplussparkpaintsserver.onrender.com/api";

const PriceManagement = () => {

  const [activeTab, setActiveTab] = useState("priceList");

  const [search, setSearch] = useState("");

  const [selectedPriceList, setSelectedPriceList] =
    useState("All Price Lists");

  const [selectedCategory, setSelectedCategory] =
    useState("All Categories");

  const [selectedBrand, setSelectedBrand] =
    useState("All Brands");

  const [effectiveDate, setEffectiveDate] = useState("");


  // DATA STATES


  const [products, setProducts] = useState([]);
  const [productAttributes, setProductAttributes] = useState({
    categories: [],
    companies: [],
  });
  const [productAttributesError, setProductAttributesError] = useState("");
  const [tallyProducts, setTallyProducts] = useState([]);
  const [productSearch, setProductSearch] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [stats, setStats] = useState({
    totalProducts: 0,
    pricedProducts: 0,
    missingPrices: 0,
    effectivePriceLists: 0,
    pendingApprovals: 0,
    scheduledRevisions: 0,
    expiringOffers: 0,
  });


  // UI STATES


  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);

  const [error, setError] = useState("");
  const [statsError, setStatsError] = useState("");

  const [showPriceModal, setShowPriceModal] =
    useState(false);

  const [editingPrice, setEditingPrice] =
    useState(null);
  const [priceReservation, setPriceReservation] = useState(null);
  const [priceReservationError, setPriceReservationError] = useState("");
  const [reservingPrice, setReservingPrice] = useState(false);
  const priceReservationRequest = useRef(0);

  const [viewingPrice, setViewingPrice] =
    useState(null);

  const [deletingPriceId, setDeletingPriceId] =
    useState(null);

  const [priceForm, setPriceForm] = useState({
    listName: "",
    listCode: "",
    company: "",
    priceType: "",
    customerScope: "ALL_ELIGIBLE",
    customerGroup: "",
    customerIds: [],
    locationScope: "ALL_LOCATIONS",
    locations: [],
    effectiveFrom: "",
    effectiveTo: "",
    revisionReason: "",
    copyFromId: "",
    productId: "",
    tallyStockItemId: "",
    baseVariant: "",
    productName: "",
    sku: "",
    barcode: "",
    category: "",
    brand: "",
    packingSize: "",
    basePrice: "",
    packMrp: "",
    listRate: "",
    taxBasis: "GST_EXCLUSIVE",
    gstPercent: "",
    discountPercent: "",
    discountAmount: "",
    discountPrice: "",
    fixedPriceMode: false,
    fixedPrice: "",
    effectiveDate: "",
    priceListType: [],
  });
  const [priceListMenuOpen, setPriceListMenuOpen] = useState(false);
  const [priceListError, setPriceListError] = useState("");
  const [priceSubmitAction, setPriceSubmitAction] = useState("DRAFT");


  // SELECTED PRODUCTS


  const [selectedProducts, setSelectedProducts] = useState([]);

  const [selectAll, setSelectAll] = useState(false);


  // PRICE LIST OPTIONS


  const priceListOptions = [
    {
      label: "All Price Lists",
      value: "",
    },
    {
      label: "Dealer Price",
      value: "DEALER",
    },
    {
      label: "Painter Price",
      value: "PAINTER",
    },
    {
      label: "Seasonal Campaign",
      value: "SEASONAL",
    },
    {
      label: "Promotional Offer",
      value: "PROMOTIONAL",
    },
  ];


  // GET TOKEN


  const getToken = () => {
    return (
      localStorage.getItem("token") ||
      localStorage.getItem("authToken") ||
      localStorage.getItem("accessToken")
    );
  };


  // COMMON AXIOS CONFIG


  const getAuthConfig = () => {
    const token = getToken();

    return {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };
  };


  // FETCH PRODUCTS

  const fetchPriceProducts = async () => {
    try {
      setLoading(true);
      setError("");

      const params = {};

      // Search
      if (search.trim()) {
        params.search = search.trim();
      }

      // Category
      if (
        selectedCategory &&
        selectedCategory !== "All Categories"
      ) {
        params.category = selectedCategory;
      }

      // Brand
      if (
        selectedBrand &&
        selectedBrand !== "All Brands"
      ) {
        params.brand = selectedBrand;
      }

      // Price List
      const selectedPriceListValue =
        priceListOptions.find(
          (item) =>
            item.label === selectedPriceList
        )?.value || "";

      if (selectedPriceListValue) {
        params.priceListType =
          selectedPriceListValue;
      }

      // Effective Date
      if (effectiveDate) {
        params.effectiveDate = effectiveDate;
      }

      const response = await axios.get(
        `${API_BASE_URL}/prices`,
        {
          ...getAuthConfig(),
          params,
        }
      );

      if (response.data?.success) {
        setProducts(
          Array.isArray(response.data.products)
            ? response.data.products
            : []
        );
      } else {
        setProducts([]);

        setError(
          response.data?.message ||
          "Failed to fetch products"
        );
      }
    } catch (err) {
      console.error(
        "Fetch price products error:",
        err
      );

      setProducts([]);

      if (err.response) {
        setError(
          err.response.data?.message ||
          `Request failed with status ${err.response.status}`
        );
      } else if (err.request) {
        setError(
          "Unable to connect to backend server."
        );
      } else {
        setError(
          "Failed to load price management data."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const totalPages = Math.ceil(
    products.length / itemsPerPage
  );

  const startIndex = (currentPage - 1) * itemsPerPage;

  const endIndex = startIndex + itemsPerPage;

  const paginatedProducts = products.slice(
    startIndex,
    endIndex
  );

  const priceCalculation = useMemo(() => {
    const listRate = Number(priceForm.listRate || priceForm.basePrice || 0);
    const gstPercent = Number(priceForm.gstPercent || 0);
    let discountAmount = Number(priceForm.fixedPriceMode
      ? Math.max(0, listRate - Number(priceForm.fixedPrice || 0))
      : priceForm.discountAmount !== ""
        ? priceForm.discountAmount
        : listRate * Number(priceForm.discountPercent || 0) / 100);
    discountAmount = Math.min(Math.max(discountAmount, 0), listRate);
    const discountPercent = listRate > 0 ? (discountAmount / listRate) * 100 : 0;
    const netTaxableRate = priceForm.taxBasis === "GST_INCLUSIVE"
      ? (listRate - discountAmount) / (1 + gstPercent / 100)
      : listRate - discountAmount;
    const gstAmount = priceForm.taxBasis === "GST_INCLUSIVE"
      ? (listRate - discountAmount) - netTaxableRate
      : netTaxableRate * gstPercent / 100;
    const finalPayable = priceForm.taxBasis === "GST_INCLUSIVE"
      ? listRate - discountAmount
      : netTaxableRate + gstAmount;
    return {
      discountAmount,
      discountPercent,
      netTaxableRate,
      gstAmount,
      finalPayable,
    };
  }, [priceForm]);


  // FETCH PRICE STATISTICS

  const fetchPriceStats = async () => {
    try {
      setStatsLoading(true);
      setStatsError("");

      const response = await axios.get(
        `${API_BASE_URL}/prices/stats`,
        getAuthConfig()
      );

      if (response.data?.success) {
        setStats({
          totalProducts: response.data.stats?.totalProducts ?? 0,
          pricedProducts: response.data.stats?.pricedProducts ?? 0,
          missingPrices: response.data.stats?.missingPrices ?? 0,
          effectivePriceLists: response.data.stats?.effectivePriceLists ?? 0,
          pendingApprovals: response.data.stats?.pendingApprovals ?? 0,
          scheduledRevisions: response.data.stats?.scheduledRevisions ?? 0,
          expiringOffers: response.data.stats?.expiringOffers ?? 0,
        });
      } else {
        setStatsError(
          response.data?.message ||
          "Failed to fetch statistics"
        );
      }
    } catch (err) {
      console.error(
        "Fetch price stats error:",
        err
      );

      setStatsError(
        "Failed to load statistics."
      );
    } finally {
      setStatsLoading(false);
    }
  };

  const fetchProductAttributes = async () => {
    try {
      setProductAttributesError("");
      const response = await axios.get(
        `${API_BASE_URL}/products/attributes`,
        getAuthConfig()
      );

      if (!response.data?.success) {
        throw new Error(
          response.data?.message || "Failed to fetch product options"
        );
      }

      const attributes = response.data.attributes || {};
      setProductAttributes({
        categories: Array.isArray(attributes.categories)
          ? attributes.categories
          : [],
        companies: Array.isArray(attributes.companies)
          ? attributes.companies
          : [],
      });
    } catch (requestError) {
      console.error("Fetch price form options error:", requestError);
      setProductAttributesError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Unable to load saved categories and brands."
      );
    }
  };

  // INITIAL LOAD

  useEffect(() => {
    fetchPriceProducts();
    fetchPriceStats();
    fetchProductAttributes();
  }, []);


  // FILTER CHANGE

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPriceProducts();
    }, 300);

    return () => clearTimeout(timer);
  }, [
    search,
    selectedPriceList,
    selectedCategory,
    selectedBrand,
    effectiveDate,
  ]);


  // CATEGORY OPTIONS

  const categoryOptions = useMemo(() => {
    const categories = products
      .map((product) => product.category)
      .filter(Boolean);

    return [
      "All Categories",
      ...Array.from(new Set(categories)),
    ];
  }, [products]);


  // BRAND OPTIONS

  const brandOptions = useMemo(() => {
    const brands = products
      .map((product) => product.brand)
      .filter(Boolean);

    return [
      "All Brands",
      ...Array.from(new Set(brands)),
    ];
  }, [products]);

  const formCategoryOptions = useMemo(
    () =>
      Array.from(
        new Set(
          [
            ...productAttributes.categories,
            ...products.map((product) => product.category),
            priceForm.category,
          ].filter(Boolean)
        )
      ),
    [productAttributes.categories, products, priceForm.category]
  );

  const formBrandOptions = useMemo(
    () =>
      Array.from(
        new Set(
          [
            ...productAttributes.companies,
            ...products.map((product) => product.brand),
            priceForm.brand,
          ].filter(Boolean)
        )
      ),
    [productAttributes.companies, products, priceForm.brand]
  );


  // RESET FILTERS

  const handleReset = () => {
    setSearch("");

    setSelectedPriceList(
      "All Price Lists"
    );

    setSelectedCategory(
      "All Categories"
    );

    setSelectedBrand(
      "All Brands"
    );

    setEffectiveDate("");

    setSelectedProducts([]);

    setSelectAll(false);
  };


  // SELECT SINGLE PRODUCT

  const handleSelectProduct = (productId) => {
    setSelectedProducts((previous) => {
      if (previous.includes(productId)) {
        return previous.filter(
          (id) => id !== productId
        );
      }

      return [
        ...previous,
        productId,
      ];
    });
  };


  // SELECT ALL PRODUCTS

  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedProducts([]);
      setSelectAll(false);

      return;
    }

    const allIds = products
      .map((product) => product._id)
      .filter(Boolean);

    setSelectedProducts(allIds);
    setSelectAll(true);
  };


  // FORMAT CURRENCY

  const formatCurrency = (value) => {
    const amount = Number(value || 0);

    return amount.toLocaleString(
      "en-IN",
      {
        maximumFractionDigits: 2,
      }
    );
  };


  // FORMAT DATE

  const formatDate = (date) => {
    if (!date) {
      return "-";
    }

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "-";
    }

    return parsedDate.toLocaleDateString(
      "en-IN",
      {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }
    );
  };


  // PRICE LIST LABEL

  const getPriceListLabel = (value) => {
    const labels = {
      DEALER: "Dealer Price",
      PAINTER: "Painter Price",
      SEASONAL: "Seasonal Campaign",
      PROMOTIONAL: "Promotional Offer",
    };
    const values = Array.isArray(value) ? value : [value];
    const selectedLabels = values.map((item) => labels[item]).filter(Boolean);

    return selectedLabels.length ? selectedLabels.join(", ") : "-";
  };


  // LOADING SKELETON

  const renderLoadingRows = () => {
    return Array.from(
      { length: 5 },
      (_, index) => (
        <tr key={`loading-${index}`}>
          <td colSpan="13">
            <div className="price-loading-row">
              Loading product...
            </div>
          </td>
        </tr>
      )
    );
  };

  const reservePriceCode = async () => {
    const request = ++priceReservationRequest.current;
    setPriceReservation(null);
    setPriceReservationError("");
    setReservingPrice(true);
    try {
      const response = await axios.post(`${API_BASE_URL}/prices/reserve-id`, {}, getAuthConfig());
      if (!response.data?.listCode || !response.data?.reservationToken) {
        throw new Error("Invalid price list reservation response");
      }
      if (request === priceReservationRequest.current) setPriceReservation(response.data);
    } catch (error) {
      if (request === priceReservationRequest.current) {
        setPriceReservationError(error.response?.data?.message || "Failed to reserve price list code");
      }
    } finally {
      if (request === priceReservationRequest.current) setReservingPrice(false);
    }
  };

  const handleCreatePrice = () => {
    fetchProductAttributes();
    axios.get(`${API_BASE_URL}/products`, getAuthConfig())
      .then((response) => {
        setTallyProducts(Array.isArray(response.data?.products) ? response.data.products : []);
      })
      .catch(() => setTallyProducts([]));
    setEditingPrice(null);

    setPriceForm({
      listName: "",
      listCode: "",
      company: "",
      priceType: "",
      customerScope: "ALL_ELIGIBLE",
      customerGroup: "",
      customerIds: [],
      locationScope: "ALL_LOCATIONS",
      locations: [],
      effectiveFrom: "",
      effectiveTo: "",
      revisionReason: "",
      copyFromId: "",
      productId: "",
      tallyStockItemId: "",
      baseVariant: "",
      productName: "",
      sku: "",
      barcode: "",
      category: "",
      brand: "",
      packingSize: "",
      basePrice: "",
      packMrp: "",
      listRate: "",
      taxBasis: "GST_EXCLUSIVE",
      gstPercent: "",
      discountPercent: "",
      discountAmount: "",
      discountPrice: "",
      fixedPriceMode: false,
      fixedPrice: "",
      effectiveDate: "",
      priceListType: [],
    });

    setPriceListMenuOpen(false);
    setPriceListError("");
    setShowPriceModal(true);
    reservePriceCode();
  };

  const handlePriceFormChange = (e) => {
    const { name, value } = e.target;

    setPriceForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const selectTallyProduct = (product) => {
    setPriceForm((prev) => ({
      ...prev,
      productId: product._id || "",
      tallyStockItemId: product._id || product.sku || "",
      productName: product.productName || "",
      sku: product.sku || "",
      barcode: product.barcode || "",
      category: product.category || "",
      brand: product.brand || "",
      packingSize: product.packingSize || "",
      packMrp: product.mrp ?? prev.packMrp,
      basePrice: product.mrp ?? prev.basePrice,
      gstPercent: prev.gstPercent,
    }));
    setProductSearch(product.productName || "");
  };

  const togglePriceListType = (value) => {
    setPriceForm((previous) => ({
      ...previous,
      priceListType: previous.priceListType.includes(value)
        ? previous.priceListType.filter((item) => item !== value)
        : [...previous.priceListType, value],
    }));
    setPriceListError("");
  };

  const handleSubmitPrice = async (e) => {
    e.preventDefault();

    if (!editingPrice && !priceReservation?.reservationToken) {
      setPriceReservationError("Reserve a price list code before saving.");
      return;
    }
    if (!priceForm.priceType && !priceForm.priceListType.length) {
      setPriceListError("Select at least one price list.");
      return;
    }

    try {
      const payload = {
        ...priceForm,
        ...(!editingPrice && { reservationToken: priceReservation.reservationToken }),
        action: priceSubmitAction,
        priceListType: priceForm.priceType ? [priceForm.priceType] : priceForm.priceListType,
        basePrice: Number(priceForm.packMrp || priceForm.basePrice || 0),
        packMrp: Number(priceForm.packMrp || priceForm.basePrice || 0),
        listRate: Number(priceForm.listRate || priceForm.basePrice || 0),
        gstPercent: Number(priceForm.gstPercent || 0),
        discountPercent: Number(
          priceForm.discountPercent || 0
        ),
        discountAmount: priceForm.discountAmount === "" ? undefined : Number(priceForm.discountAmount),
        fixedPrice: priceForm.fixedPriceMode ? priceForm.fixedPrice : undefined,
        discountPrice: Number(priceForm.discountPrice || 0),
        effectiveDate: priceForm.effectiveFrom || priceForm.effectiveDate,
      };

      let response;

      if (editingPrice) {
        response = await axios.put(
          `${API_BASE_URL}/prices/${editingPrice._id}`,
          payload,
          getAuthConfig()
        );
      } else {
        response = await axios.post(
          `${API_BASE_URL}/prices`,
          payload,
          getAuthConfig()
        );
      }

      if (response.data?.success) {
        setShowPriceModal(false);
        setEditingPrice(null);

        await fetchPriceProducts();
        await fetchPriceStats();
      }
    } catch (error) {
      console.error(
        "Save price error:",
        error
      );

      alert(
        error.response?.data?.message ||
        "Failed to save price list"
      );
    }
  };



  const handleEditPrice = (price) => {
    priceReservationRequest.current += 1;
    setPriceReservation(null);
    setPriceReservationError("");
    setReservingPrice(false);
    setEditingPrice(price);

    setPriceForm({
      listName: price.listName || "",
      listCode: price.listCode || "",
      company: price.company || "",
      priceType: price.priceType || price.priceListType?.[0] || "",
      customerScope: price.customerScope || "ALL_ELIGIBLE",
      customerGroup: price.customerGroup || "",
      customerIds: price.customerIds || [],
      locationScope: price.locationScope || "ALL_LOCATIONS",
      locations: price.locations || [],
      effectiveFrom: price.effectiveFrom
        ? new Date(price.effectiveFrom).toISOString().slice(0, 16)
        : price.effectiveDate
          ? new Date(price.effectiveDate).toISOString().slice(0, 10)
          : "",
      effectiveTo: price.effectiveTo ? new Date(price.effectiveTo).toISOString().slice(0, 16) : "",
      revisionReason: price.revisionReason || "",
      copyFromId: "",
      productId: price.productId || "",
      tallyStockItemId: price.tallyStockItemId || "",
      baseVariant: price.baseVariant || "",
      productName: price.productName || "",
      sku: price.sku || "",
      barcode: price.barcode || "",
      category: price.category || "",
      brand: price.brand || "",
      packingSize: price.packingSize || "",
      basePrice: price.basePrice ?? "",
      packMrp: price.packMrp ?? price.basePrice ?? "",
      listRate: price.listRate ?? price.basePrice ?? "",
      taxBasis: price.taxBasis || "GST_EXCLUSIVE",
      gstPercent: price.gstPercent ?? "",
      discountPercent:
        price.discountPercent ?? "",
      discountAmount: price.discountAmount ?? "",
      discountPrice:
        price.discountPrice ?? "",
      fixedPriceMode: Boolean(price.fixedPriceMode),
      fixedPrice: price.fixedPriceMode ? price.finalPayable ?? "" : "",
      effectiveDate: price.effectiveDate
        ? new Date(price.effectiveDate)
          .toISOString()
          .split("T")[0]
        : "",
      priceListType: Array.isArray(price.priceListType)
        ? price.priceListType
        : price.priceListType
          ? [price.priceListType]
          : [],
    });

    fetchProductAttributes();
    setPriceListMenuOpen(false);
    setPriceListError("");
    setShowPriceModal(true);
  };

  const handleViewPrice = async (price) => {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/prices/${price._id}`,
        getAuthConfig()
      );

      if (response.data?.success) {
        setViewingPrice(response.data.price);
      } else {
        alert(response.data?.message || "Failed to fetch price details");
      }
    } catch (error) {
      console.error("View price error:", error);
      alert(
        error.response?.data?.message ||
        "Failed to load price details"
      );
    }
  };

  const handleDeletePrice = async (price) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${price.productName || "this price list"}"?`
    );

    if (!confirmed) return;

    try {
      setDeletingPriceId(price._id);

      const response = await axios.delete(
        `${API_BASE_URL}/prices/${price._id}`,
        getAuthConfig()
      );

      if (response.data?.success) {
        setProducts((previous) =>
          previous.filter((item) => item._id !== price._id)
        );

        setSelectedProducts((previous) =>
          previous.filter((id) => id !== price._id)
        );

        await fetchPriceStats();
      } else {
        alert(response.data?.message || "Failed to delete price list");
      }
    } catch (error) {
      console.error("Delete price error:", error);
      alert(
        error.response?.data?.message ||
        "Failed to delete price list"
      );
    } finally {
      setDeletingPriceId(null);
    }
  };

  const handleCloseViewModal = () => {
    setViewingPrice(null);
  };

  const handleClosePriceModal = () => {
    priceReservationRequest.current += 1;
    setShowPriceModal(false);
    setEditingPrice(null);

    setPriceForm({
      productName: "",
      sku: "",
      barcode: "",
      category: "",
      brand: "",
      packingSize: "",
      basePrice: "",
      gstPercent: "",
      discountPercent: "",
      discountPrice: "",
      effectiveDate: "",
      priceListType: [],
    });
    setPriceListMenuOpen(false);
    setPriceListError("");
  };



  const renderEmptyState = () => {
    return (
      <tr>
        <td
          colSpan="13"
          className="price-empty-state"
        >
          <div className="price-empty-content">
            <div className="price-empty-icon">
              ₹
            </div>

            <h3>
              No products available
            </h3>

            <p>
              No products match the
              selected filters.
            </p>

            <button
              type="button"
              className="price-reset-button"
              onClick={handleReset}
            >
              ↻ Reset Filters
            </button>
          </div>
        </td>
      </tr>
    );
  };

  // ERROR STATE

  const renderErrorState = () => {
    return (
      <tr>
        <td
          colSpan="13"
          className="price-empty-state"
        >
          <div className="price-empty-content">
            <div className="price-empty-icon">
              !
            </div>

            <h3>
              Unable to load products
            </h3>

            <p>
              {error}
            </p>

            <button
              type="button"
              className="price-primary-btn"
              onClick={() => {
                fetchPriceProducts();
                fetchPriceStats();
              }}
            >
              ↻ Try Again
            </button>
          </div>
        </td>
      </tr>
    );
  };

  // RENDER

  return (
    <div className="price-management-page">

      {/*           PAGE HEADER            */}

      <div className="price-page-header">

        <div className="price-page-title">

          <h1>
            Price Management
          </h1>

          <div className="price-breadcrumb">

            <span>
              Dashboard
            </span>

            <span>
              ›
            </span>

            <span>
              Price Management
            </span>

          </div>

        </div>


        {/*                  HEADER ACTIONS              */}

        <div className="price-header-actions">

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
            className="price-primary-btn"
            onClick={handleCreatePrice}
          >
            + Create Price List
          </button>

        </div>

      </div>


      {/*                STATISTICS CARDS            */}

      <div className="price-stats-grid">
        {[
          ["Effective Price Lists", "effectivePriceLists", "blue", "Currently applicable"],
          ["Pending Approvals", "pendingApprovals", "purple", "Awaiting checker"],
          ["Scheduled Revisions", "scheduledRevisions", "green", "Future effective dates"],
          ["Expiring Offers", "expiringOffers", "orange", "Within 30 days"],
          ["Missing Prices", "missingPrices", "pink", "Eligible Tally items"],
        ].map(([label, key, color, detail]) => (
          <div className="price-stat-card" key={key}>
            <div className={`price-stat-icon ${color}`}>◊</div>
            <div className="price-stat-content">
              <span className="price-stat-label">{label}</span>
              <strong>
                {statsLoading
                  ? "..."
                  : statsError
                    ? "Unavailable"
                    : Number(stats[key] || 0).toLocaleString("en-IN")}
              </strong>
              <small>{statsError ? <button type="button" onClick={fetchPriceStats}>Retry</button> : detail}</small>
            </div>
          </div>
        ))}
      </div>


      {/*                STATS ERROR            */}

      {statsError && (
        <div className="price-inline-error">
          {statsError}
        </div>
      )}


      {/*               TABS            */}

      <div className="price-tabs">

        <button
          type="button"
          className={
            activeTab === "priceList"
              ? "price-tab active"
              : "price-tab"
          }
          onClick={() =>
            setActiveTab("priceList")
          }
        >
          ☷ Price List View
        </button>


        <button
          type="button"
          className={
            activeTab === "history"
              ? "price-tab active"
              : "price-tab"
          }
          onClick={() =>
            setActiveTab("history")
          }
        >
          ◷ Product Price History
        </button>

      </div>


      {/*                PRICE LIST VIEW            */}

      {activeTab === "priceList" && (

        <>

          {/*      
              FILTERS
                */}

          <div className="price-filter-section">

            {/* SEARCH */}

            <div className="price-search-box">

              <input
                type="text"
                placeholder="Search by product, SKU or barcode..."
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
              />
              <Search size={17} />

            </div>


            {/* PRICE LIST */}

            <div className="price-select-box">

              <select
                value={selectedPriceList}
                onChange={(e) =>
                  setSelectedPriceList(
                    e.target.value
                  )
                }
              >

                {priceListOptions.map(
                  (option) => (
                    <option
                      key={option.label}
                      value={option.label}
                    >
                      {option.label}
                    </option>
                  )
                )}

              </select>

            </div>


            {/* CATEGORY */}

            <div className="price-select-box">

              <select
                value={selectedCategory}
                onChange={(e) =>
                  setSelectedCategory(
                    e.target.value
                  )
                }
              >

                {categoryOptions.map(
                  (category) => (
                    <option
                      key={category}
                      value={category}
                    >
                      {category}
                    </option>
                  )
                )}

              </select>

            </div>


            {/* BRAND */}

            <div className="price-select-box">

              <select
                value={selectedBrand}
                onChange={(e) =>
                  setSelectedBrand(
                    e.target.value
                  )
                }
              >

                {brandOptions.map(
                  (brand) => (
                    <option
                      key={brand}
                      value={brand}
                    >
                      {brand}
                    </option>
                  )
                )}

              </select>

            </div>


            {/* EFFECTIVE DATE */}

            <div className="price-date-box">

              <input
                type="date"
                value={effectiveDate}
                onChange={(e) =>
                  setEffectiveDate(
                    e.target.value
                  )
                }
              />

            </div>


            {/* MORE FILTERS */}

            <button
              type="button"
              className="more-filter-btn"
            >
              <Filter size={16} />
              More Filters
            </button>


            {/* RESET */}

            <button
              type="button"
              className="price-reset-button"
              onClick={handleReset}
            >
              Reset
            </button>

          </div>


          {/*                  PRICE TABLE                */}

          <div className="price-table-wrapper">

            <table className="price-table">

              <thead>

                <tr>

                  <th>
                    <input
                      type="checkbox"
                      checked={
                        products.length > 0 &&
                        selectedProducts.length ===
                        products.length
                      }
                      onChange={
                        handleSelectAll
                      }
                    />
                  </th>

                  <th>
                    Product Details
                  </th>

                  <th>
                    SKU / Barcode
                  </th>

                  <th>
                    Category
                  </th>

                  <th>
                    Brand
                  </th>

                  <th>
                    Packing Size
                  </th>

                  <th>
                    Base Price (MRP)
                  </th>

                  <th>
                    Discount %
                  </th>

                  <th>
                    Discount Price
                  </th>

                  <th>
                    Effective Date
                  </th>

                  <th>
                    Price List
                  </th>

                  <th>
                    Status
                  </th>

                  <th>
                    Action
                  </th>

                </tr>

              </thead>


              <tbody>

                {/* LOADING */}

                {loading &&
                  renderLoadingRows()}


                {/* ERROR */}

                {!loading &&
                  error &&
                  renderErrorState()}


                {/* EMPTY */}

                {!loading &&
                  !error &&
                  products.length === 0 &&
                  renderEmptyState()}


                {/* PRODUCTS */}

                {!loading &&
                  !error &&
                  products.length > 0 &&
                  paginatedProducts.map(
                    (product) => {

                      const productId =
                        product._id;

                      const isSelected =
                        selectedProducts.includes(
                          productId
                        );

                      return (
                        <tr
                          key={productId}
                        >

                          {/* CHECKBOX */}

                          <td>

                            <input
                              type="checkbox"
                              checked={
                                isSelected
                              }
                              onChange={() =>
                                handleSelectProduct(
                                  productId
                                )
                              }
                            />

                          </td>


                          {/* PRODUCT */}

                          <td>

                            <div className="price-product-details">

                              <strong>
                                {
                                  product.productName ||
                                  "-"
                                }
                              </strong>
                              <span>Price List Code: {product.listCode || "-"}</span>

                            </div>

                          </td>


                          {/* SKU / BARCODE */}

                          <td>

                            <div className="price-sku">

                              <strong>
                                {
                                  product.sku ||
                                  "-"
                                }
                              </strong>

                              {product.barcode && (
                                <span>
                                  {
                                    product.barcode
                                  }
                                </span>
                              )}

                            </div>

                          </td>


                          {/* CATEGORY */}

                          <td>
                            {
                              product.category ||
                              "-"
                            }
                          </td>


                          {/* BRAND */}

                          <td>
                            {
                              product.brand ||
                              "-"
                            }
                          </td>


                          {/* PACKING SIZE */}

                          <td>
                            {
                              product.packingSize ||
                              "-"
                            }
                          </td>


                          {/* BASE PRICE / MRP */}

                          <td>

                            <strong className="price-mrp">

                              ₹
                              {formatCurrency(
                                product.basePrice
                              )}

                            </strong>

                          </td>


                          {/* DISCOUNT */}

                          <td>

                            <span className="price-discount">

                              {Number(
                                product.discountPercent ||
                                0
                              )}

                              %

                            </span>

                          </td>


                          {/* DISCOUNT PRICE */}

                          <td>

                            <strong className="price-discount-price">

                              ₹
                              {formatCurrency(
                                product.discountPrice
                              )}

                            </strong>

                          </td>


                          {/* EFFECTIVE DATE */}

                          <td>

                            {formatDate(
                              product.effectiveDate
                            )}

                          </td>


                          {/* PRICE LIST */}

                          <td>

                            <span className="price-list-badge">

                              {getPriceListLabel(
                                product.priceListType
                              )}

                            </span>

                          </td>


                          {/* STATUS */}

                          <td>

                            <span
                              className={
                                product.approvalStatus ===
                                  "APPROVED"
                                  ? "price-status active"
                                  : product.approvalStatus ===
                                    "PENDING"
                                    ? "price-status pending"
                                    : "price-status inactive"
                              }
                            >

                              {
                                product.approvalStatus ||
                                "-"
                              }

                            </span>

                          </td>


                          {/* ACTION */}

                          <td className="price-table-actions">

                            <button
                              type="button"
                              className="price-action"
                              title="View Price"
                              onClick={() =>
                                handleViewPrice(product)
                              }
                            >
                              <Eye size={17} />
                            </button>

                            <button
                              type="button"
                              className="price-action"
                              title="Edit Price"
                              onClick={() =>
                                handleEditPrice(product)
                              }
                            >
                              <Pencil size={17} />
                            </button>

                            <button
                              type="button"
                              className="price-action"
                              title="Delete Price"
                              onClick={() =>
                                handleDeletePrice(product)
                              }
                              disabled={
                                deletingPriceId === product._id
                              }
                            >
                              <Trash2 size={17} />
                            </button>

                          </td>

                        </tr>
                      );
                    }
                  )}

              </tbody>
            </table>
            <div className="price-table-footer">

              <span>
                Showing{" "}
                {products.length === 0 ? 0 : startIndex + 1}
                {"–"}
                {Math.min(endIndex, products.length)} of{" "}
                {products.length} entries
              </span>

              <div className="price-pagination">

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

        </>

      )}


      {/*                PRICE HISTORY TAB            */}

      {activeTab === "history" && (

        <div className="price-history-placeholder">

          <div className="price-empty-content">

            <div className="price-empty-icon">
              ◷
            </div>

            <h3>
              Product Price History
            </h3>

            <p>
              Select a product from the
              price list to view its
              complete price revision
              history.
            </p>

          </div>

        </div>

      )}

      {/*                 VIEW PRICE LIST MODAL                */}

      {viewingPrice && (
        <div className="price-modal-overlay">
          <div className="price-modal">

            <div className="price-modal-header">
              <div>
                <h2>Price List Details</h2>
                <p>View price list details</p>
              </div>
            </div>

            <div className="price-modal-form">

              <div className="price-form-section">
                <h3>Product Information</h3>

                <div className="price-form-grid">

                  <div className="price-form-group">
                    <label>Price List Code</label>
                    <input type="text" value={viewingPrice.listCode || "-"} readOnly />
                  </div>

                  <div className="price-form-group">
                    <label>Product Name</label>
                    <input
                      type="text"
                      value={viewingPrice.productName || "-"}
                      readOnly
                    />
                  </div>

                  <div className="price-form-group">
                    <label>SKU</label>
                    <input
                      type="text"
                      value={viewingPrice.sku || "-"}
                      readOnly
                    />
                  </div>

                  <div className="price-form-group">
                    <label>Barcode</label>
                    <input
                      type="text"
                      value={viewingPrice.barcode || "-"}
                      readOnly
                    />
                  </div>

                  <div className="price-form-group">
                    <label>Category</label>
                    <input
                      type="text"
                      value={viewingPrice.category || "-"}
                      readOnly
                    />
                  </div>

                  <div className="price-form-group">
                    <label>Brand</label>
                    <input
                      type="text"
                      value={viewingPrice.brand || "-"}
                      readOnly
                    />
                  </div>

                  <div className="price-form-group">
                    <label>Packing Size</label>
                    <input
                      type="text"
                      value={viewingPrice.packingSize || "-"}
                      readOnly
                    />
                  </div>

                </div>
              </div>

              <div className="price-form-section">
                <h3>Price Information</h3>

                <div className="price-form-grid">

                  <div className="price-form-group">
                    <label>Base Price (MRP)</label>
                    <input
                      type="text"
                      value={`₹${formatCurrency(viewingPrice.basePrice)}`}
                      readOnly
                    />
                  </div>

                  <div className="price-form-group">
                    <label>GST %</label>
                    <input
                      type="text"
                      value={`${Number(viewingPrice.gstPercent || 0)}%`}
                      readOnly
                    />
                  </div>

                  <div className="price-form-group">
                    <label>Discount %</label>
                    <input
                      type="text"
                      value={`${Number(viewingPrice.discountPercent || 0)}%`}
                      readOnly
                    />
                  </div>

                  <div className="price-form-group">
                    <label>Discount Price</label>
                    <input
                      type="text"
                      value={`₹${formatCurrency(viewingPrice.discountPrice)}`}
                      readOnly
                    />
                  </div>

                  <div className="price-form-group">
                    <label>Effective Date</label>
                    <input
                      type="text"
                      value={formatDate(viewingPrice.effectiveDate)}
                      readOnly
                    />
                  </div>

                  <div className="price-form-group">
                    <label>Price List</label>
                    <input
                      type="text"
                      value={getPriceListLabel(viewingPrice.priceListType)}
                      readOnly
                    />
                  </div>

                  <div className="price-form-group">
                    <label>Approval Status</label>
                    <input
                      type="text"
                      value={viewingPrice.approvalStatus || "-"}
                      readOnly
                    />
                  </div>

                </div>
              </div>

              <div className="price-modal-footer">
                <button
                  type="button"
                  className="price-modal-close"
                  onClick={handleCloseViewModal}
                >
                  Close
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

      {/*         CREATE / EDIT PRICE LIST MODAL      */}

      {showPriceModal && (
        <div className="price-modal-overlay">

          <div className="price-modal">

            {/* HEADER */}

            <div className="price-modal-header">

              <div>
                <h2>
                  {editingPrice
                    ? "Edit Price List"
                    : "Create Price List"}
                </h2>

                <p>
                  {editingPrice
                    ? "Update price list details"
                    : "Create a new price list"}
                </p>
              </div>
            </div>


            {/* FORM */}

            <form
              className="price-modal-form"
              onSubmit={handleSubmitPrice}
            >

              {/* LIST DETAILS */}

              <div className="price-form-section">
                <h3>List Details</h3>
                <div className="price-form-grid">
                  <div className="price-form-group">
                    <label>Price List Name <span>*</span></label>
                    <input name="listName" value={priceForm.listName} onChange={handlePriceFormChange} required />
                  </div>
                  <div className="price-form-group">
                    <label>Price List Code</label>
                    <input
                      name="listCode"
                      value={editingPrice ? priceForm.listCode : priceReservation?.listCode || ""}
                      placeholder={reservingPrice ? "Generating code..." : ""}
                      readOnly
                    />
                    {!editingPrice && priceReservationError && (
                      <p role="alert">
                        {priceReservationError}{" "}
                        <button type="button" onClick={reservePriceCode}>Retry</button>
                      </p>
                    )}
                  </div>
                  <div className="price-form-group">
                    <label>Company <span>*</span></label>
                    <select name="company" value={priceForm.company} onChange={handlePriceFormChange} required>
                      <option value="">Select company</option>
                      {productAttributes.companies.map((company) => <option key={company} value={company}>{company}</option>)}
                    </select>
                  </div>
                  <div className="price-form-group">
                    <label>Price Type <span>*</span></label>
                    <select name="priceType" value={priceForm.priceType} onChange={handlePriceFormChange} required>
                      <option value="">Select price type</option>
                      {priceListOptions.filter((option) => option.value).map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="price-form-group">
                    <label>Customer Scope <span>*</span></label>
                    <select name="customerScope" value={priceForm.customerScope} onChange={handlePriceFormChange}>
                      <option value="ALL_ELIGIBLE">All Eligible</option>
                      <option value="CUSTOMER_GROUP">Customer Group</option>
                      <option value="SELECTED_CUSTOMERS">Selected Customers</option>
                    </select>
                  </div>
                  <div className="price-form-group">
                    <label>Location Scope</label>
                    <select name="locationScope" value={priceForm.locationScope} onChange={handlePriceFormChange}>
                      <option value="ALL_LOCATIONS">All Locations</option>
                      <option value="SELECTED_LOCATIONS">Selected Branch/Territory</option>
                    </select>
                  </div>
                  <div className="price-form-group">
                    <label>Effective From <span>*</span></label>
                    <input type="datetime-local" name="effectiveFrom" value={priceForm.effectiveFrom} onChange={handlePriceFormChange} required />
                  </div>
                  <div className="price-form-group">
                    <label>Effective To</label>
                    <input type="datetime-local" name="effectiveTo" value={priceForm.effectiveTo} onChange={handlePriceFormChange} />
                  </div>
                  <div className="price-form-group price-form-group-wide">
                    <label>Revision Reason <span>*</span></label>
                    <input name="revisionReason" value={priceForm.revisionReason} onChange={handlePriceFormChange} required placeholder="Reason for changing prices" />
                  </div>
                </div>
              </div>

              {/* PRODUCT INFORMATION */}

              <div className="price-form-section">

                <h3>
                  Product Information
                </h3>

                <div className="price-form-grid">

                  {/* PRODUCT NAME */}

                  <div className="price-form-group">

                    <label>
                      Product Name
                      <span>*</span>
                    </label>

                    <input
                      type="search"
                      name="productSearch"
                      value={productSearch}
                      onChange={(event) => setProductSearch(event.target.value)}
                      placeholder="Search approved Tally-linked stock items"
                      required
                    />
                    {productSearch && (
                      <div className="price-product-search-results">
                        {tallyProducts
                          .filter((product) => `${product.productName || ""} ${product.sku || ""} ${product.barcode || ""}`.toLowerCase().includes(productSearch.toLowerCase()))
                          .slice(0, 8)
                          .map((product) => (
                            <button type="button" key={product._id} onClick={() => selectTallyProduct(product)}>
                              <strong>{product.productName}</strong>
                              <span>{product.sku} · {product.packingSize}</span>
                            </button>
                          ))}
                      </div>
                    )}

                  </div>


                  {/* SKU */}

                  <div className="price-form-group">

                    <label>
                      SKU
                      <span>*</span>
                    </label>

                    <input
                      type="text"
                      name="sku"
                      value={priceForm.sku}
                      onChange={handlePriceFormChange}
                      readOnly
                      required
                    />

                  </div>


                  {/* BARCODE */}

                  <div className="price-form-group">

                    <label>
                      Barcode
                    </label>

                    <input
                      type="text"
                      name="barcode"
                      value={priceForm.barcode}
                      onChange={handlePriceFormChange}
                      readOnly
                    />

                  </div>


                  {/* CATEGORY */}

                  <div className="price-form-group">

                    <label>
                      Category
                      <span>*</span>
                    </label>

                    <select
                      name="category"
                      value={priceForm.category}
                      onChange={handlePriceFormChange}
                      disabled
                      required
                    >
                      <option value="">Select category</option>
                      {formCategoryOptions.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>

                  </div>


                  {/* BRAND */}

                  <div className="price-form-group">

                    <label>
                      Brand
                      <span>*</span>
                    </label>

                    <select
                      name="brand"
                      value={priceForm.brand}
                      onChange={handlePriceFormChange}
                      disabled
                      required
                    >
                      <option value="">Select brand</option>
                      {formBrandOptions.map((brand) => (
                        <option key={brand} value={brand}>
                          {brand}
                        </option>
                      ))}
                    </select>

                  </div>

                  {productAttributesError && (
                    <p className="price-form-options-error" role="alert">
                      {productAttributesError} Create categories and brands in
                      Product Management, then reopen this form.
                    </p>
                  )}


                  {/* PACKING SIZE */}

                  <div className="price-form-group">

                    <label>
                      Packing Size
                      <span>*</span>
                    </label>

                    <input
                      type="text"
                      name="packingSize"
                      value={priceForm.packingSize}
                      onChange={handlePriceFormChange}
                      readOnly
                      required
                    />

                  </div>

                </div>

              </div>


              {/* PRICE INFORMATION */}

              <div className="price-form-section">

                <h3>
                  Price Information
                </h3>

                <div className="price-form-grid">

                  {/* BASE PRICE */}

                  <div className="price-form-group">
                    <label>
                      Pack MRP
                      <span>*</span>
                    </label>

                    <input
                      type="number"
                      name="packMrp"
                      value={priceForm.packMrp}
                      onChange={(e) => {
                        const value = e.target.value;

                        // Only positive numbers with up to 2 decimal places
                        if (/^\d*(\.\d{0,2})?$/.test(value)) {
                          handlePriceFormChange(e);
                        }
                      }}
                      placeholder="Enter base price"
                      min="0"
                      step="0.01"
                      required
                    />
                  </div>

                  <div className="price-form-group">
                    <label>List Rate <span>*</span></label>
                    <input type="number" name="listRate" value={priceForm.listRate} onChange={handlePriceFormChange} min="0" step="0.01" required />
                  </div>

                  <div className="price-form-group">
                    <label>Tax Basis <span>*</span></label>
                    <select name="taxBasis" value={priceForm.taxBasis} onChange={handlePriceFormChange}>
                      <option value="GST_EXCLUSIVE">GST Exclusive</option>
                      <option value="GST_INCLUSIVE">GST Inclusive</option>
                    </select>
                  </div>

                  {/* GST */}

                  <div className="price-form-group">
                    <label>
                      GST %
                    </label>

                    <input
                      type="number"
                      name="gstPercent"
                      value={priceForm.gstPercent}
                      onChange={(e) => {
                        const value = e.target.value;

                        // Only 0–100 with up to 2 decimal places
                        if (
                          /^\d*(\.\d{0,2})?$/.test(value) &&
                          (value === "" || Number(value) <= 100)
                        ) {
                          handlePriceFormChange(e);
                        }
                      }}
                      placeholder="0"
                      min="0"
                      max="100"
                      step="0.01"
                    />
                  </div>


                  {/* DISCOUNT */}

                  <div className="price-form-group">
                    <label>
                      Discount %
                    </label>

                    <input
                      type="number"
                      name="discountPercent"
                      value={priceForm.discountPercent}
                      onChange={(e) => {
                        const value = e.target.value;

                        // Only 0–100 with up to 2 decimal places
                        if (
                          /^\d*(\.\d{0,2})?$/.test(value) &&
                          (value === "" || Number(value) <= 100)
                        ) {
                          setPriceForm((prev) => ({
                            ...prev,
                            discountPercent: value,
                            discountAmount: "",
                          }));
                        }
                      }}
                      placeholder="0"
                      min="0"
                      max="100"
                      step="0.01"
                    />
                  </div>


                  {/* DISCOUNT PRICE */}

                  <div className="price-form-group">

                    <label>
                      Discount Amount
                    </label>

                    <input
                      type="number"
                      name="discountAmount"
                      value={priceForm.discountAmount}
                      onChange={(e) => setPriceForm((prev) => ({ ...prev, discountAmount: e.target.value, discountPercent: "" }))}
                      placeholder="Calculated from discount"
                      min="0"
                      step="0.01"
                    />

                  </div>

                  <div className="price-form-group">
                    <label>Fixed Final Rate Mode</label>
                    <select
                      name="fixedPriceMode"
                      value={priceForm.fixedPriceMode ? "FIXED" : "DISCOUNT"}
                      onChange={(e) => setPriceForm((prev) => ({ ...prev, fixedPriceMode: e.target.value === "FIXED" }))}
                    >
                      <option value="DISCOUNT">Discount mode</option>
                      <option value="FIXED">Fixed final rate</option>
                    </select>
                  </div>

                  {priceForm.fixedPriceMode && (
                    <div className="price-form-group">
                      <label>Fixed Final Rate <span>*</span></label>
                      <input type="number" name="fixedPrice" value={priceForm.fixedPrice} onChange={handlePriceFormChange} min="0" step="0.01" required />
                    </div>
                  )}

                  <div className="price-form-group">
                    <label>Net Taxable Rate</label>
                    <input value={priceCalculation.netTaxableRate.toFixed(2)} readOnly />
                  </div>

                  <div className="price-form-group">
                    <label>GST Amount</label>
                    <input value={priceCalculation.gstAmount.toFixed(2)} readOnly />
                  </div>

                  <div className="price-form-group">
                    <label>Final Payable per Pack</label>
                    <input className="price-final-payable" value={priceCalculation.finalPayable.toFixed(2)} readOnly />
                  </div>


                  {/* EFFECTIVE DATE */}

                  <div className="price-form-group">

                    <label>
                      Effective Date
                      <span>*</span>
                    </label>

                    <input
                      type="date"
                      name="effectiveDate"
                      value={priceForm.effectiveDate}
                      onChange={handlePriceFormChange}
                      required
                    />

                  </div>


                  {/* PRICE LIST */}

                  <div className="price-form-group">

                    <label>
                      Price Lists
                      <span>*</span>
                    </label>

                    <div className="price-list-multi-select">
                      <button
                        type="button"
                        className="price-list-multi-select-trigger"
                        aria-expanded={priceListMenuOpen}
                        onClick={() =>
                          setPriceListMenuOpen((isOpen) => !isOpen)
                        }
                      >
                        {priceForm.priceListType.length
                          ? priceForm.priceListType
                              .map((value) =>
                                priceListOptions.find(
                                  (option) => option.value === value
                                )?.label
                              )
                              .filter(Boolean)
                              .join(", ")
                          : "Select price lists"}
                        <span aria-hidden="true">▾</span>
                      </button>

                      {priceListMenuOpen && (
                        <div
                          className="price-list-multi-select-options"
                          role="group"
                          aria-label="Select price lists"
                        >
                          {priceListOptions
                            .filter((option) => option.value)
                            .map((option) => (
                              <label key={option.value}>
                                <input
                                  type="checkbox"
                                  checked={priceForm.priceListType.includes(
                                    option.value
                                  )}
                                  onChange={() =>
                                    togglePriceListType(option.value)
                                  }
                                />
                                <span>{option.label}</span>
                              </label>
                            ))}
                        </div>
                      )}
                    </div>
                    {priceListError && (
                      <span className="price-form-options-error" role="alert">
                        {priceListError}
                      </span>
                    )}

                  </div>

                </div>

              </div>


              {/* FOOTER */}

              <div className="price-modal-footer">

                <button
                  type="button"
                  className="price-modal-cancel"
                  onClick={handleClosePriceModal}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="price-modal-cancel"
                  onClick={() => window.alert(
                    `Preview: ${priceForm.productName || "No product selected"} · Final payable ₹${priceCalculation.finalPayable.toFixed(2)}`
                  )}
                >
                  Preview Changes
                </button>

                <button
                  type="submit"
                  onClick={() => setPriceSubmitAction("DRAFT")}
                  className="price-modal-submit"
                  disabled={!editingPrice && !priceReservation?.reservationToken}
                >
                  Save Draft
                </button>

                <button
                  type="submit"
                  onClick={() => setPriceSubmitAction("SUBMIT")}
                  className="price-modal-submit"
                  disabled={!editingPrice && !priceReservation?.reservationToken}
                >
                  Submit for Approval
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

    </div>
  );
};

export default PriceManagement;