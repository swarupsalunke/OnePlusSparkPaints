import React, { useCallback, useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import * as XLSX from "xlsx";
import {
  Award,
  Ban,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileSpreadsheet,
  Plus,
  Pencil,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { API_BASE_URL } from "../../config/api";
import { formatPackingSize } from "../../utils/packingSize";
import "../../css/superadmin/tokenManagement.css";

const API_URL = `${API_BASE_URL}/api/token-management`;
const PAGE_SIZE = 20;
const TOKEN_STATUSES = ["Not Used", "Used", "Expired", "Blocked"];
const TOKEN_ID_CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const TOKEN_ID_PATTERN = /^SPK[A-Z0-9]{9}$/;
const TODAY = (() => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
})();

const authHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem("token")}`,
});

const request = async (path, options = {}) => {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...authHeaders(),
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("json")) {
    const message = response.status === 404
      ? "Token Management API was not found. Deploy or restart the backend with the token-management routes."
      : `Token Management API returned a non-JSON response (HTTP ${response.status}).`;
    throw new Error(message);
  }
  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.message || "Request failed");
  }
  return data;
};

const exportWorkbook = (rows, filename, sheetName) => {
  if (!rows.length) {
    toast.error("There is no data to export");
    return;
  }
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(rows),
    sheetName.slice(0, 31)
  );
  XLSX.writeFile(workbook, filename);
};

const numberFormat = (value) => Number(value || 0).toLocaleString("en-IN");
const moneyFormat = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;
const dateFormat = (value) =>
  value ? new Date(value).toLocaleDateString("en-IN") : "-";
const timeFormat = (value) =>
  value ? new Date(value).toLocaleTimeString("en-IN") : "-";
const dateTimeFormat = (value) =>
  value ? new Date(value).toLocaleString("en-IN") : "-";

const emptyConfiguration = {
  productKey: "",
  productName: "",
  bucketSize: "",
  painterPoints: "",
  dealerPoints: "",
  painterCashback: "0",
  dealerCashback: "0",
  aliases: "",
};

const getRewardValues = (configuration) => ({
  painterPoints: configuration ? String(configuration.painterPoints) : "",
  dealerPoints: configuration ? String(configuration.dealerPoints) : "",
  painterCashback: configuration ? String(configuration.painterCashback) : "",
  dealerCashback: configuration ? String(configuration.dealerCashback) : "",
});

const TokenManagement = ({ configOnly = false }) => {
  const [activeTab, setActiveTab] = useState(configOnly ? "configuration" : "generate");
  const [catalog, setCatalog] = useState([]);
  const [configurations, setConfigurations] = useState([]);
  const [summary, setSummary] = useState({});
  const [tokens, setTokens] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [transactionPagination, setTransactionPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [manualProductKey, setManualProductKey] = useState("");
  const [manualBucketSize, setManualBucketSize] = useState("");
  const [manualTokenId, setManualTokenId] = useState("");
  const [manualExpiryDate, setManualExpiryDate] = useState("");
  const [manualRewards, setManualRewards] = useState(getRewardValues(null));
  const [bulkProductKey, setBulkProductKey] = useState("");
  const [bulkBucketSize, setBulkBucketSize] = useState("");
  const [bulkTokenCount, setBulkTokenCount] = useState(10);
  const [bulkExpiryDate, setBulkExpiryDate] = useState("");
  const [bulkRewards, setBulkRewards] = useState(getRewardValues(null));
  const [generatedTokens, setGeneratedTokens] = useState([]);
  const [configurationForm, setConfigurationForm] = useState(emptyConfiguration);
  const [editingConfiguration, setEditingConfiguration] = useState(null);
  const [selectedTokenIds, setSelectedTokenIds] = useState([]);
  const [selectedTransactionIds, setSelectedTransactionIds] = useState([]);
  const [viewingToken, setViewingToken] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [bucketFilter, setBucketFilter] = useState("");
  const [productFilter, setProductFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const manualProduct = useMemo(
    () => catalog.find((product) => product.productKey === manualProductKey),
    [catalog, manualProductKey]
  );
  const manualBucket = manualProduct?.buckets?.[manualBucketSize];
  const bulkProduct = useMemo(
    () => catalog.find((product) => product.productKey === bulkProductKey),
    [catalog, bulkProductKey]
  );
  const bulkBucket = bulkProduct?.buckets?.[bulkBucketSize];
  const configurationProduct = useMemo(
    () => catalog.find((product) => product.productKey === configurationForm.productKey),
    [catalog, configurationForm.productKey]
  );
  const configurationPackingSizes = Object.keys(configurationProduct?.buckets || {});
  const availablePackingSizes = useMemo(
    () => [...new Set([
      ...catalog.flatMap((product) => Object.keys(product.buckets || {})),
      ...tokens.map((token) => token.bucketSize),
      ...transactions.map((transaction) => transaction.bucketSize),
    ].filter(Boolean))].sort((left, right) => left.localeCompare(right)),
    [catalog, tokens, transactions]
  );
  const configRows = useMemo(
    () => configurations.filter((configuration) =>
      `${configuration.productName} ${configuration.bucketSize}`.toLowerCase().includes(search.toLowerCase())
    ),
    [configurations, search]
  );

  const loadCatalogAndConfigs = useCallback(async () => {
    const [catalogResponse, configResponse] = await Promise.all([
      request("/catalog"),
      request("/configurations"),
    ]);
    setCatalog(catalogResponse.products || []);
    setConfigurations(configResponse.configurations || []);
  }, []);

  const loadSummary = useCallback(async () => {
    const data = await request("/summary");
    setSummary(data.summary || {});
  }, []);

  const loadTokens = useCallback(async (page = 1) => {
    const query = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE),
      search,
      product: productFilter,
      bucketSize: bucketFilter,
      status: statusFilter,
      from: fromDate,
      to: toDate,
    });
    const data = await request(`/tokens?${query}`);
    setTokens(data.tokens || []);
    setPagination(data.pagination || { page: 1, pages: 1, total: 0 });
    setSelectedTokenIds([]);
  }, [search, productFilter, bucketFilter, statusFilter, fromDate, toDate]);

  const loadTransactions = useCallback(async (page = 1) => {
    const query = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE),
      search,
      product: productFilter,
      bucketSize: bucketFilter,
      from: fromDate,
      to: toDate,
    });
    const data = await request(`/transactions?${query}`);
    setTransactions(data.transactions || []);
    setTransactionPagination(data.pagination || { page: 1, pages: 1, total: 0 });
    setSelectedTransactionIds([]);
  }, [search, productFilter, bucketFilter, fromDate, toDate]);

  const loadInitialData = useCallback(async () => {
    try {
      setLoading(true);
      await Promise.all([loadCatalogAndConfigs(), loadSummary()]);
    } catch (error) {
      toast.error(error.message || "Could not load token management data");
    } finally {
      setLoading(false);
    }
  }, [loadCatalogAndConfigs, loadSummary]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    const refreshCatalog = () => loadCatalogAndConfigs()
      .catch((error) => toast.error(error.message || "Could not refresh the product catalogue"));
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") refreshCatalog();
    }, 30000);
    window.addEventListener("focus", refreshCatalog);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshCatalog);
    };
  }, [loadCatalogAndConfigs]);

  useEffect(() => {
    if (!manualProductKey) return;
    if (!manualProduct) {
      setManualProductKey("");
      setManualBucketSize("");
      return;
    }
    const packingSizes = Object.keys(manualProduct.buckets || {});
    if (!packingSizes.includes(manualBucketSize)) setManualBucketSize(packingSizes[0] || "");
  }, [catalog, manualBucketSize, manualProduct, manualProductKey]);

  useEffect(() => {
    if (!bulkProductKey) return;
    if (!bulkProduct) {
      setBulkProductKey("");
      setBulkBucketSize("");
      return;
    }
    const packingSizes = Object.keys(bulkProduct.buckets || {});
    if (!packingSizes.includes(bulkBucketSize)) setBulkBucketSize(packingSizes[0] || "");
  }, [catalog, bulkBucket, bulkBucketSize, bulkProduct, bulkProductKey]);

  useEffect(() => {
    if (activeTab === "tokens") {
      loadTokens(1).catch((error) => toast.error(error.message));
    }
    if (activeTab === "transactions") {
      loadTransactions(1).catch((error) => toast.error(error.message));
    }
  }, [activeTab, search, productFilter, bucketFilter, statusFilter, fromDate, toDate, loadTokens, loadTransactions]);

  const chooseManualProduct = (key) => {
    setManualProductKey(key);
    const product = catalog.find((item) => item.productKey === key);
    const packingSizes = Object.keys(product?.buckets || {});
    const bucketSize = packingSizes.includes(manualBucketSize)
      ? manualBucketSize
      : packingSizes[0] || "";
    setManualBucketSize(bucketSize);
    setManualRewards(getRewardValues(product?.buckets?.[bucketSize]?.configuration));
  };

  const chooseBulkProduct = (key) => {
    setBulkProductKey(key);
    const product = catalog.find((item) => item.productKey === key);
    const packingSizes = Object.keys(product?.buckets || {});
    const bucketSize = packingSizes.includes(bulkBucketSize)
      ? bulkBucketSize
      : packingSizes[0] || "";
    setBulkBucketSize(bucketSize);
    setBulkRewards(getRewardValues(product?.buckets?.[bucketSize]?.configuration));
  };

  const chooseManualBucket = (bucketSize) => {
    setManualBucketSize(bucketSize);
    setManualRewards(getRewardValues(manualProduct?.buckets?.[bucketSize]?.configuration));
  };

  const chooseBulkBucket = (bucketSize) => {
    setBulkBucketSize(bucketSize);
    setBulkRewards(getRewardValues(bulkProduct?.buckets?.[bucketSize]?.configuration));
  };

  const generateManualId = () => {
    if (!window.crypto?.getRandomValues) {
      toast.error("Secure ID generation is unavailable in this browser");
      return;
    }
    let suffix = "";
    while (suffix.length < 9) {
      const bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      for (const byte of bytes) {
        if (byte < 252) suffix += TOKEN_ID_CHARACTERS[byte % TOKEN_ID_CHARACTERS.length];
        if (suffix.length === 9) break;
      }
    }
    setManualTokenId(`SPK${suffix}`);
  };

  const submitTokenGeneration = async (event, {
    product,
    bucketSize: tokenBucketSize,
    expiryDate: tokenExpiry,
    count,
    tokenId,
    rewards,
  }) => {
    event.preventDefault();
    const selectedBucket = product?.buckets?.[tokenBucketSize];
    if (!selectedBucket || !tokenExpiry) {
      toast.error("Select an available product, packing size, and expiry date");
      return;
    }
    if (!selectedBucket.configuration) {
      toast.error(`No active point configuration exists for ${product.productName} (${formatPackingSize(selectedBucket.packingSize)}). Configure points and cashback before generating a token.`);
      return;
    }
    if (!Number.isInteger(Number(count)) || Number(count) < 1 || Number(count) > 5000) {
      toast.error("Token count must be between 1 and 5,000");
      return;
    }
    const normalizedTokenId = String(tokenId || "").trim().toUpperCase();
    if (normalizedTokenId && !TOKEN_ID_PATTERN.test(normalizedTokenId)) {
      toast.error("Token ID must be 12 characters: SPK followed by 9 letters or numbers");
      return;
    }
    try {
      setSaving(true);
      const data = await request("/tokens", {
        method: "POST",
        body: JSON.stringify({
          productId: selectedBucket.productId,
          packingSize: selectedBucket.packingSize,
          expiryDate: tokenExpiry,
          count: Number(count),
          painterPoints: Number(rewards.painterPoints),
          dealerPoints: Number(rewards.dealerPoints),
          painterCashback: Number(rewards.painterCashback),
          dealerCashback: Number(rewards.dealerCashback),
          ...(normalizedTokenId ? { tokenId: normalizedTokenId } : {}),
        }),
      });
      setGeneratedTokens(data.tokens || []);
      toast.success(data.message || "Tokens generated");
      await Promise.all([loadSummary(), loadTokens(1)]);
      setActiveTab("generate");
    } catch (error) {
      toast.error(error.message || "Could not generate tokens");
    } finally {
      setSaving(false);
    }
  };

  const resetConfigurationForm = () => {
    setEditingConfiguration(null);
    setConfigurationForm(emptyConfiguration);
  };

  const saveConfiguration = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      const selectedProduct = catalog.find(
        (product) => product.productKey === configurationForm.productKey
      );
      if (!selectedProduct && configurationForm.productKey !== "__existing__") {
        throw new Error("Select a product from the Product Management catalogue");
      }
      const bucketSize = String(configurationForm.bucketSize || "").trim();
      const hasPackingSize = selectedProduct
        ? Boolean(selectedProduct.buckets?.[bucketSize])
        : Boolean(editingConfiguration && configurationForm.productKey === "__existing__" && bucketSize);
      if (!hasPackingSize) {
        throw new Error("Select a packing size configured for the selected product");
      }
      const body = {
        productName: selectedProduct?.productName || configurationForm.productName,
        bucketSize,
        painterPoints: Number(configurationForm.painterPoints),
        dealerPoints: Number(configurationForm.dealerPoints),
        painterCashback: Number(configurationForm.painterCashback),
        dealerCashback: Number(configurationForm.dealerCashback),
        aliases: configurationForm.aliases.split(",").map((alias) => alias.trim()).filter(Boolean),
      };
      await request(editingConfiguration ? `/configurations/${editingConfiguration._id}` : "/configurations", {
        method: editingConfiguration ? "PUT" : "POST",
        body: JSON.stringify(body),
      });
      toast.success("Point configuration saved");
      resetConfigurationForm();
      await loadCatalogAndConfigs();
    } catch (error) {
      toast.error(error.message || "Could not save point configuration");
    } finally {
      setSaving(false);
    }
  };

  const editConfiguration = (configuration) => {
    const selectedProduct = catalog.find((product) =>
      Object.values(product.buckets || {}).some((bucket) =>
        bucket.configuration?._id === String(configuration._id)
      ) || (
        (product.productKey === configuration.productKey ||
          product.productName === configuration.productName) &&
        Boolean(product.buckets?.[configuration.bucketSize])
      )
    );
    const configuredBucket = selectedProduct && Object.values(selectedProduct.buckets || {}).find(
      (bucket) => bucket.configuration?._id === String(configuration._id)
    );
    setEditingConfiguration(configuration);
    setConfigurationForm({
      productKey: selectedProduct?.productKey || "__existing__",
      productName: selectedProduct?.productName || configuration.productName,
      bucketSize: configuredBucket?.packingSize || configuration.bucketSize,
      painterPoints: String(configuration.painterPoints),
      dealerPoints: String(configuration.dealerPoints),
      painterCashback: String(configuration.painterCashback),
      dealerCashback: String(configuration.dealerCashback),
      aliases: (configuration.aliases || []).join(", "),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleConfiguration = async (configuration) => {
    try {
      await request(`/configurations/${configuration._id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !configuration.isActive }),
      });
      toast.success(`Configuration ${configuration.isActive ? "deactivated" : "activated"}`);
      await loadCatalogAndConfigs();
    } catch (error) {
      toast.error(error.message || "Could not update configuration");
    }
  };

  const getAllTokens = async () => {
    const allTokens = [];
    let page = 1;
    let pages = 1;
    do {
      const query = new URLSearchParams({
        page: String(page),
        limit: "100",
        search,
        product: productFilter,
        bucketSize: bucketFilter,
        status: statusFilter,
        from: fromDate,
        to: toDate,
      });
      const data = await request(`/tokens?${query}`);
      allTokens.push(...(data.tokens || []));
      pages = data.pagination?.pages || 1;
      page += 1;
    } while (page <= pages);
    return allTokens;
  };

  const exportTokens = async () => {
    try {
      const rows = selectedTokenIds.length
        ? tokens.filter((token) => selectedTokenIds.includes(token._id))
        : await getAllTokens();
      exportWorkbook(rows.map((token) => ({
        ID: token._id,
        "Token ID": token.tokenId,
        Product: token.productName,
        "Packing Size": formatPackingSize(token.bucketSize),
        "Painter Points": token.painterPoints,
        "Dealer Points": token.dealerPoints,
        "Total Points": token.totalPoints,
        "Token Cash": token.tokenCash || token.totalCashback,
        "Painter Cashback": token.painterCashback,
        "Dealer Cashback": token.dealerCashback,
        "Total Cashback": token.totalCashback,
        "Token Expiry": dateFormat(token.expiresAt),
        Status: token.status,
        "Created Date": dateFormat(token.createdAt),
        "Created Time": timeFormat(token.createdAt),
      })), "token-list.xlsx", "Tokens");
    } catch (error) {
      toast.error(error.message || "Could not export tokens");
    }
  };

  const exportTransactions = async () => {
    try {
      const allRows = [];
      if (selectedTransactionIds.length) {
        allRows.push(...transactions.filter((item) => selectedTransactionIds.includes(item._id)));
      } else {
        let page = 1;
        let pages = 1;
        do {
          const query = new URLSearchParams({
            page: String(page),
            limit: "100",
            search,
            product: productFilter,
            bucketSize: bucketFilter,
            from: fromDate,
            to: toDate,
          });
          const data = await request(`/transactions?${query}`);
          allRows.push(...(data.transactions || []));
          pages = data.pagination?.pages || 1;
          page += 1;
        } while (page <= pages);
      }
      exportWorkbook(allRows.map((item) => ({
        "Token ID": item.tokenId,
        Product: item.productName,
        "Packing Size": formatPackingSize(item.bucketSize),
        Painter: item.painterName,
        "Painter Mobile": item.painterMobile,
        "Linked Dealer": item.dealerName,
        "Dealer Mobile": item.dealerMobile,
        "Painter Points": item.painterPoints,
        "Dealer Points": item.dealerPoints,
        "Token Cash": item.tokenCash || Number(item.painterCashback || 0) + Number(item.dealerCashback || 0),
        "Painter Cashback": item.painterCashback,
        "Dealer Cashback": item.dealerCashback,
        "Scan Date": dateFormat(item.scannedAt),
        "Scan Time": timeFormat(item.scannedAt),
        Status: item.status,
      })), "token-transactions.xlsx", "Transactions");
    } catch (error) {
      toast.error(error.message || "Could not export transactions");
    }
  };

  const downloadQr = async (token) => {
    try {
      const url = await QRCode.toDataURL(token.qrPayload || token.tokenId, { width: 512, margin: 2 });
      const link = document.createElement("a");
      link.href = url;
      link.download = `${token.tokenId}.png`;
      link.click();
    } catch (error) {
      toast.error(error.message || "Could not create QR image");
    }
  };

  const printGeneratedQrs = async () => {
    if (!generatedTokens.length) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast.error("Allow pop-ups to print QR codes");
      return;
    }
    const documentNode = printWindow.document;
    documentNode.title = "Generated token QR codes";
    const style = documentNode.createElement("style");
    style.textContent = "body{font-family:Arial,sans-serif}.sheet{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.item{text-align:center;border:1px solid #ccc;padding:12px;break-inside:avoid}.item img{width:160px;height:160px}.item h3{font-size:12px;overflow-wrap:anywhere}@media print{.item{border:0}}";
    documentNode.head.appendChild(style);
    const sheet = documentNode.createElement("main");
    sheet.className = "sheet";
    documentNode.body.appendChild(sheet);
    try {
      for (const token of generatedTokens) {
        const image = documentNode.createElement("img");
        const imageData = await QRCode.toDataURL(token.qrPayload || token.tokenId, { width: 240, margin: 1 });
        const imageReady = new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
        });
        image.src = imageData;
        await imageReady;
        const item = documentNode.createElement("section");
        item.className = "item";
        const heading = documentNode.createElement("h3");
        heading.textContent = token.tokenId;
        const product = documentNode.createElement("p");
        product.textContent = `${token.productName} · ${formatPackingSize(token.bucketSize)} · ${moneyFormat(token.tokenCash)}`;
        item.append(image, heading, product);
        sheet.appendChild(item);
      }
      printWindow.focus();
      printWindow.print();
    } catch (error) {
      printWindow.close();
      toast.error(error.message || "Could not prepare QR print sheet");
    }
  };

  const updateToken = async (token) => {
    const newExpiry = window.prompt("Enter the new expiry date (YYYY-MM-DD)", token.expiresAt?.slice(0, 10));
    if (!newExpiry || newExpiry === token.expiresAt?.slice(0, 10)) return;
    try {
      await request(`/tokens/${token._id}`, {
        method: "PUT",
        body: JSON.stringify({ expiresAt: newExpiry }),
      });
      toast.success("Token expiry updated");
      await loadTokens(pagination.page);
    } catch (error) {
      toast.error(error.message || "Could not update token");
    }
  };

  const blockToken = async (token) => {
    if (!window.confirm(`Block token ${token.tokenId}?`)) return;
    try {
      await request(`/tokens/${token._id}`, {
        method: "PUT",
        body: JSON.stringify({ action: "block" }),
      });
      toast.success("Token blocked");
      await Promise.all([loadTokens(pagination.page), loadSummary()]);
    } catch (error) {
      toast.error(error.message || "Could not block token");
    }
  };

  const deleteToken = async (token) => {
    if (!window.confirm(`Delete token ${token.tokenId}? This cannot be undone.`)) return;
    try {
      await request(`/tokens/${token._id}`, { method: "DELETE" });
      toast.success("Token deleted");
      await Promise.all([loadTokens(pagination.page), loadSummary()]);
    } catch (error) {
      toast.error(error.message || "Could not delete token");
    }
  };

  const selectCurrentPage = (checked) => {
    setSelectedTokenIds(checked ? tokens.map((token) => token._id) : []);
  };

  const selectCurrentTransactionPage = (checked) => {
    setSelectedTransactionIds(checked ? transactions.map((item) => item._id) : []);
  };

  const exportConfiguration = () => exportWorkbook(configurations.map((item) => ({
    Product: item.productName,
    "Bucket Size": formatPackingSize(item.bucketSize),
    "Painter Points": item.painterPoints,
    "Dealer Points": item.dealerPoints,
    "Total Points": item.totalPoints,
    "Painter Cashback": item.painterCashback,
    "Dealer Cashback": item.dealerCashback,
    "Total Cashback": item.totalCashback,
    Status: item.isActive ? "Active" : "Inactive",
  })), "product-point-configurations.xlsx", "Configurations");

  const paginationControls = (state, onPage) => (
    <div className="token-pagination">
      <span>{state.total.toLocaleString("en-IN")} records</span>
      <div>
        <button type="button" disabled={state.page <= 1} onClick={() => onPage(state.page - 1)} aria-label="Previous page">
          <ChevronLeft size={17} />
        </button>
        <span>Page {state.page} of {Math.max(1, state.pages)}</span>
        <button type="button" disabled={state.page >= state.pages} onClick={() => onPage(state.page + 1)} aria-label="Next page">
          <ChevronRight size={17} />
        </button>
      </div>
    </div>
  );

  const renderConfigurations = () => (
    <section className="token-panel">
      <div className="token-panel-header">
        <div>
          <h2>Product Point Configuration</h2>
          <p>Configure rewards for products and packing sizes from the Product Management catalogue.</p>
        </div>
        <button type="button" className="token-secondary-button" onClick={exportConfiguration}>
          <FileSpreadsheet size={16} /> Export Excel
        </button>
      </div>
      <form className="token-config-form" onSubmit={saveConfiguration}>
        <label>
          Product name
          <select
            required
            value={configurationForm.productKey}
            onChange={(event) => {
              const product = catalog.find((item) => item.productKey === event.target.value);
              const packingSizes = Object.keys(product?.buckets || {});
              setConfigurationForm({
                ...configurationForm,
                productKey: product?.productKey || "",
                productName: product?.productName || "",
                bucketSize: packingSizes[0] || "",
              });
            }}
          >
            <option value="">Select product</option>
            {catalog.map((product) => <option value={product.productKey} key={product.productKey}>{product.productName}</option>)}
            {configurationForm.productKey === "__existing__" && (
              <option value="__existing__">{configurationForm.productName} (not currently eligible for token generation)</option>
            )}
          </select>
        </label>
        <label>
          Packing size
          <select
            required
            value={configurationForm.bucketSize}
            onChange={(event) => setConfigurationForm({ ...configurationForm, bucketSize: event.target.value })}
            disabled={!configurationProduct && configurationForm.productKey !== "__existing__"}
          >
            {!configurationForm.bucketSize && <option value="">Select packing size</option>}
            {configurationPackingSizes.map((packingSize) => <option key={packingSize} value={packingSize}>{formatPackingSize(packingSize)}</option>)}
            {configurationForm.productKey === "__existing__" &&
              configurationForm.bucketSize &&
              !configurationPackingSizes.includes(configurationForm.bucketSize) && (
                <option value={configurationForm.bucketSize}>{formatPackingSize(configurationForm.bucketSize)}</option>
              )}
          </select>
        </label>
        <label>
          Painter points
          <input required type="number" min="0" step="1" value={configurationForm.painterPoints} onChange={(event) => setConfigurationForm({ ...configurationForm, painterPoints: event.target.value })} />
        </label>
        <label>
          Dealer points
          <input required type="number" min="0" step="1" value={configurationForm.dealerPoints} onChange={(event) => setConfigurationForm({ ...configurationForm, dealerPoints: event.target.value })} />
        </label>
        <label>
          Total points
          <input readOnly value={Number(configurationForm.painterPoints || 0) + Number(configurationForm.dealerPoints || 0)} />
        </label>
        <label>
          Painter cashback (₹)
          <input required type="number" min="0" step="0.01" value={configurationForm.painterCashback} onChange={(event) => setConfigurationForm({ ...configurationForm, painterCashback: event.target.value })} />
        </label>
        <label>
          Dealer cashback (₹)
          <input required type="number" min="0" step="0.01" value={configurationForm.dealerCashback} onChange={(event) => setConfigurationForm({ ...configurationForm, dealerCashback: event.target.value })} />
        </label>
        <label>
          Total cashback (₹)
          <input readOnly value={(Number(configurationForm.painterCashback || 0) + Number(configurationForm.dealerCashback || 0)).toFixed(2)} />
        </label>
        {/* <label className="token-config-alias">
          Product-name aliases (comma separated)
          <input value={configurationForm.aliases} onChange={(event) => setConfigurationForm({ ...configurationForm, aliases: event.target.value })} placeholder="Optional catalog name variations" />
        </label> */}
        <div className="token-config-actions">
          <button type="submit" className="token-primary-button" disabled={saving}>
            {saving ? <RefreshCw size={16} className="token-spin" /> : <Check size={16} />}
            {editingConfiguration ? "Update configuration" : "Add configuration"}
          </button>
          {editingConfiguration && <button type="button" className="token-secondary-button" onClick={resetConfigurationForm}>Cancel edit</button>}
        </div>
      </form>

      <div className="token-table-tools">
        <label className="token-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search product configurations" /></label>
      </div>
      <div className="token-table-wrap">
        <table>
          <thead><tr>
            <th>Product</th><th>Packing size</th><th>Painter points</th><th>Dealer points</th><th>Total points</th>
            <th>Painter cashback</th><th>Dealer cashback</th><th>Total cashback</th><th>Status</th><th>Actions</th>
          </tr></thead>
          <tbody>
            {configRows.map((item) => (
              <tr key={item._id}>
                <td>{item.productName}</td><td>{formatPackingSize(item.bucketSize)}</td>
                <td>{numberFormat(item.painterPoints)}</td><td>{numberFormat(item.dealerPoints)}</td><td>{numberFormat(item.totalPoints)}</td>
                <td>{moneyFormat(item.painterCashback)}</td><td>{moneyFormat(item.dealerCashback)}</td><td>{moneyFormat(item.totalCashback)}</td>
                <td><span className={`token-status ${item.isActive ? "is-active" : "is-inactive"}`}>{item.isActive ? "Active" : "Inactive"}</span></td>
                <td className="token-actions">
                  <button type="button" title="Edit" onClick={() => editConfiguration(item)}><Pencil size={16} /></button>
                  <button type="button" title={item.isActive ? "Deactivate" : "Activate"} onClick={() => toggleConfiguration(item)}>{item.isActive ? <Ban size={16} /> : <Check size={16} />}</button>
                </td>
              </tr>
            ))}
            {!configRows.length && <tr><td colSpan="10" className="token-empty">{loading ? "Loading configurations…" : "No configurations found."}</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );

  const renderRewardInputs = (rewards, setRewards, disabled) => (
    <div className="token-reward-fields">
      <label>
        Painter points
        <input required disabled={disabled} type="number" min="0" step="1" value={rewards.painterPoints} onChange={(event) => setRewards({ ...rewards, painterPoints: event.target.value })} />
      </label>
      <label>
        Dealer points
        <input required disabled={disabled} type="number" min="0" step="1" value={rewards.dealerPoints} onChange={(event) => setRewards({ ...rewards, dealerPoints: event.target.value })} />
      </label>
      <label>
        Painter cashback (₹)
        <input required disabled={disabled} type="number" min="0" step="0.01" value={rewards.painterCashback} onChange={(event) => setRewards({ ...rewards, painterCashback: event.target.value })} />
      </label>
      <label>
        Dealer cashback (₹)
        <input required disabled={disabled} type="number" min="0" step="0.01" value={rewards.dealerCashback} onChange={(event) => setRewards({ ...rewards, dealerCashback: event.target.value })} />
      </label>
    </div>
  );

  const renderRewardSnapshot = (bucket, rewards) => {
    const configuration = bucket?.configuration;
    return (
      <div className="token-reward-snapshot">
        <div><span>Total points</span><strong>{configuration ? numberFormat(Number(rewards.painterPoints || 0) + Number(rewards.dealerPoints || 0)) : "-"}</strong></div>
        <div><span>Total cashback</span><strong>{configuration ? moneyFormat(Number(rewards.painterCashback || 0) + Number(rewards.dealerCashback || 0)) : "-"}</strong></div>
      </div>
    );
  };

  const renderGeneration = () => (
    <section className="token-panel">
      <div className="token-panel-header">
        <div>
          <h2>Token Generation</h2>
          <p>Original manual and bulk workflows, with product rewards added to each token.</p>
        </div>
      </div>
      <div className="token-generation-panels">
        <form className="token-generation-card" onSubmit={(event) => submitTokenGeneration(event, {
          product: manualProduct,
          bucketSize: manualBucketSize,
          expiryDate: manualExpiryDate,
          count: 1,
          tokenId: manualTokenId,
          rewards: manualRewards,
        })}>
          <h3>Token List Page (Manual)</h3>
          <label>
            Product name
            <select required value={manualProductKey} onChange={(event) => chooseManualProduct(event.target.value)}>
              <option value="">Select product</option>
              {catalog.map((product) => <option value={product.productKey} key={product.productKey}>{product.productName}</option>)}
            </select>
          </label>
          <label>
            Packing size
            <select required value={manualBucketSize} onChange={(event) => chooseManualBucket(event.target.value)} disabled={!manualProduct}>
              <option value="">Select packing size</option>
              {Object.keys(manualProduct?.buckets || {}).map((packingSize) => <option key={packingSize} value={packingSize}>{formatPackingSize(packingSize)}</option>)}
            </select>
          </label>
          <label>
            Token ID (12 characters) *
            <span className="token-id-input">
              <input required maxLength="12" value={manualTokenId} onChange={(event) => setManualTokenId(event.target.value.toUpperCase())} placeholder="SPK + 9 letters or numbers" />
              <button type="button" className="token-secondary-button" onClick={generateManualId}>Generate ID</button>
            </span>
          </label>
          <label>
            Token Expiry *
            <input required type="date" min={TODAY} value={manualExpiryDate} onChange={(event) => setManualExpiryDate(event.target.value)} />
          </label>
          {renderRewardInputs(manualRewards, setManualRewards, !manualBucket?.configuration)}
          {renderRewardSnapshot(manualBucket, manualRewards)}
          {manualBucket && !manualBucket.configuration && (
            <p className="token-config-missing" role="alert">
              No active point configuration exists for {manualBucket.productName} ({formatPackingSize(manualBucket.packingSize)}). Add or activate one in{" "}
              <Link to="/product-point-configuration">Product Point Configuration</Link> before generating tokens.
            </p>
          )}
          <p className="token-cash-hint">Reward values are prefilled from the selected product's point configuration and can be edited for this generation.</p>
          <button type="submit" className="token-primary-button" disabled={saving || !manualBucket?.configuration}>
            {saving ? <RefreshCw size={16} className="token-spin" /> : <Plus size={16} />}
            Save Single Token
          </button>
        </form>

        <form className="token-generation-card" onSubmit={(event) => submitTokenGeneration(event, {
          product: bulkProduct,
          bucketSize: bulkBucketSize,
          expiryDate: bulkExpiryDate,
          count: bulkTokenCount,
          rewards: bulkRewards,
        })}>
          <h3>Token Point Auto Generation (Bulk)</h3>
          <label>
            Product name
            <select required value={bulkProductKey} onChange={(event) => chooseBulkProduct(event.target.value)}>
              <option value="">Select product</option>
              {catalog.map((product) => <option value={product.productKey} key={product.productKey}>{product.productName}</option>)}
            </select>
          </label>
          <label>
            Packing size
            <select required value={bulkBucketSize} onChange={(event) => chooseBulkBucket(event.target.value)} disabled={!bulkProduct}>
              <option value="">Select packing size</option>
              {Object.keys(bulkProduct?.buckets || {}).map((packingSize) => <option key={packingSize} value={packingSize}>{formatPackingSize(packingSize)}</option>)}
            </select>
          </label>
          <label>
            No Of Token *
            <input required type="number" min="1" max="5000" step="1" value={bulkTokenCount} onChange={(event) => setBulkTokenCount(event.target.value)} placeholder="Enter number of tokens" />
          </label>
          <label>
            Token Expiry *
            <input required type="date" min={TODAY} value={bulkExpiryDate} onChange={(event) => setBulkExpiryDate(event.target.value)} />
          </label>
          {renderRewardInputs(bulkRewards, setBulkRewards, !bulkBucket?.configuration)}
          {renderRewardSnapshot(bulkBucket, bulkRewards)}
          {bulkBucket && !bulkBucket.configuration && (
            <p className="token-config-missing" role="alert">
              No active point configuration exists for {bulkBucket.productName} ({formatPackingSize(bulkBucket.packingSize)}). Add or activate one in{" "}
              <Link to="/product-point-configuration">Product Point Configuration</Link> before generating tokens.
            </p>
          )}
          <p className="token-cash-hint">Reward values are prefilled from the selected product's point configuration and can be edited for this generation.</p>
          <button type="submit" className="token-primary-button" disabled={saving || !bulkBucket?.configuration}>
            {saving ? <RefreshCw size={16} className="token-spin" /> : <Plus size={16} />}
            Save & Generate Tokens
          </button>
        </form>
      </div>

      {generatedTokens.length > 0 && (
        <div className="token-generation-result">
          <div className="token-success-banner">
            <Check size={18} />
            <span>Successfully generated {generatedTokens.length.toLocaleString("en-IN")} token{generatedTokens.length === 1 ? "" : "s"}.</span>
            <button type="button" className="token-secondary-button" onClick={() => exportWorkbook(generatedTokens.map((token) => ({
              "Token ID": token.tokenId, Product: token.productName, "Packing Size": formatPackingSize(token.bucketSize),
              "Painter Points": token.painterPoints, "Dealer Points": token.dealerPoints, "Total Points": token.totalPoints,
              "Token Cash": token.tokenCash, "Painter Cashback": token.painterCashback, "Dealer Cashback": token.dealerCashback, "Total Cashback": token.totalCashback,
              "Token Expiry": dateFormat(token.expiresAt),
            })), "generated-tokens.xlsx", "Generated Tokens")}><Download size={15} /> Excel</button>
            <button type="button" className="token-secondary-button" onClick={printGeneratedQrs}><Printer size={15} /> Print all QRs</button>
          </div>
          <div className="token-generated-list">
            {generatedTokens.slice(0, 12).map((token) => (
              <div className="token-generated-item" key={token._id}>
                <QrCode size={18} /><code>{token.tokenId}</code>
                <button type="button" onClick={() => downloadQr(token)} aria-label={`Download QR for ${token.tokenId}`}><Download size={15} /></button>
              </div>
            ))}
            {generatedTokens.length > 12 && <p>Showing 12 IDs. Excel and print include all generated tokens.</p>}
          </div>
        </div>
      )}
      {!catalog.length && !loading && <p className="token-empty-note">No active products with Sale Enabled status were found in Product Management.</p>}
    </section>
  );

  const renderFilters = (
    includeStatus = false,
    searchPlaceholder = "Search token, product, or name/mobile"
  ) => (
    <div className="token-table-tools token-filter-tools">
      <label className="token-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={searchPlaceholder} /></label>
      <select value={productFilter} onChange={(event) => setProductFilter(event.target.value)} aria-label="Filter product">
        <option value="">All products</option>
        {catalog.flatMap((product) => Object.values(product.buckets).map((bucket) => (
          <option value={bucket.productId} key={`${product.productKey}-${bucket.productId}`}>{product.productName} ({bucket.productName})</option>
        )))}
      </select>
      <select value={bucketFilter} onChange={(event) => setBucketFilter(event.target.value)} aria-label="Filter packing size">
        <option value="">All packing sizes</option>{availablePackingSizes.map((packingSize) => <option key={packingSize} value={packingSize}>{formatPackingSize(packingSize)}</option>)}
      </select>
      {includeStatus && <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter token status">
        <option value="">All statuses</option>{TOKEN_STATUSES.map((status) => <option key={status}>{status}</option>)}
      </select>}
      <label className="token-date-filter"><span>From</span><input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} /></label>
      <label className="token-date-filter"><span>To</span><input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} /></label>
      <button type="button" className="token-icon-button" title="Reset filters" onClick={() => {
        setSearch(""); setProductFilter(""); setBucketFilter(""); setStatusFilter(""); setFromDate(""); setToDate("");
      }}><RefreshCw size={16} /></button>
    </div>
  );

  const renderTokens = () => (
    <section className="token-panel">
      <div className="token-panel-header">
        <div><h2>Token List</h2><p>Select rows to export only those tokens, or export all matching tokens when none are selected.</p></div>
        <button type="button" className="token-secondary-button" onClick={exportTokens}>
          <FileSpreadsheet size={16} /> {selectedTokenIds.length ? `Export selected (${selectedTokenIds.length})` : "Export Excel"}
        </button>
      </div>
      {renderFilters(true)}
      <div className="token-table-wrap">
        <table>
          <thead><tr>
            <th><input type="checkbox" checked={tokens.length > 0 && selectedTokenIds.length === tokens.length} onChange={(event) => selectCurrentPage(event.target.checked)} aria-label="Select current page" /></th>
            <th>ID</th><th>Token ID</th><th>Product</th><th>Packing size</th><th>Painter points</th><th>Dealer points</th><th>Total points</th><th>Token Cash</th>
            <th>Painter cashback</th><th>Dealer cashback</th><th>Total cashback</th><th>Expiry</th><th>Status</th><th>Created date</th><th>Created time</th><th>Actions</th>
          </tr></thead>
          <tbody>
            {tokens.map((token) => (
              <tr key={token._id}>
                <td><input type="checkbox" checked={selectedTokenIds.includes(token._id)} onChange={(event) => setSelectedTokenIds((selected) => event.target.checked ? [...selected, token._id] : selected.filter((id) => id !== token._id))} aria-label={`Select ${token.tokenId}`} /></td>
                <td>{token._id.slice(-7)}</td><td><code>{token.tokenId}</code></td><td>{token.productName}</td><td>{formatPackingSize(token.bucketSize)}</td>
                <td>{numberFormat(token.painterPoints)}</td><td>{numberFormat(token.dealerPoints)}</td><td>{numberFormat(token.totalPoints)}</td><td>{moneyFormat(token.tokenCash || token.totalCashback)}</td>
                <td>{moneyFormat(token.painterCashback)}</td><td>{moneyFormat(token.dealerCashback)}</td><td>{moneyFormat(token.totalCashback)}</td>
                <td>{dateFormat(token.expiresAt)}</td><td><span className={`token-status status-${token.status.toLowerCase().replace(/\s/g, "-")}`}>{token.status}</span></td>
                <td>{dateFormat(token.createdAt)}</td><td>{timeFormat(token.createdAt)}</td>
                <td className="token-actions">
                  <button type="button" title="View details" onClick={() => setViewingToken(token)}><Eye size={15} /></button>
                  <button type="button" title="Download QR" onClick={() => downloadQr(token)}><Download size={15} /></button>
                  {token.status === "Not Used" && <button type="button" title="Update expiry" onClick={() => updateToken(token)}><RefreshCw size={15} /></button>}
                  {(token.status === "Not Used" || token.status === "Expired") && <button type="button" title="Block" onClick={() => blockToken(token)}><Ban size={15} /></button>}
                  {token.status !== "Used" && <button type="button" title="Delete" onClick={() => deleteToken(token)}><Trash2 size={15} /></button>}
                </td>
              </tr>
            ))}
            {!tokens.length && <tr><td colSpan="17" className="token-empty">{loading ? "Loading tokens…" : "No tokens match the selected filters."}</td></tr>}
          </tbody>
        </table>
      </div>
      {paginationControls(pagination, (page) => loadTokens(page).catch((error) => toast.error(error.message)))}
    </section>
  );

  const renderTransactions = () => (
    <section className="token-panel">
      <div className="token-panel-header">
        <div><h2>Token Transaction History</h2><p>Select rows to export only those transactions, or export all matching transactions when none are selected.</p></div>
        <button type="button" className="token-secondary-button" onClick={exportTransactions}>
          <FileSpreadsheet size={16} /> {selectedTransactionIds.length ? `Export selected (${selectedTransactionIds.length})` : "Export Excel"}
        </button>
      </div>
      {renderFilters(false, "Search token, product, name/mobile, or painter/dealer User ID (USR…)")}
      <div className="token-table-wrap">
        <table>
          <thead><tr>
            <th><input type="checkbox" checked={transactions.length > 0 && selectedTransactionIds.length === transactions.length} onChange={(event) => selectCurrentTransactionPage(event.target.checked)} aria-label="Select current transaction page" /></th>
            <th>Token ID</th><th>Product</th><th>Packing size</th><th>Painter</th><th>Painter mobile</th><th>Linked dealer</th><th>Dealer mobile</th>
            <th>Painter points</th><th>Dealer points</th><th>Token Cash</th><th>Painter cashback</th><th>Dealer cashback</th><th>Scan date</th><th>Scan time</th><th>Status</th>
          </tr></thead>
          <tbody>
            {transactions.map((item) => (
              <tr key={item._id}>
                <td><input type="checkbox" checked={selectedTransactionIds.includes(item._id)} onChange={(event) => setSelectedTransactionIds((selected) => event.target.checked ? [...selected, item._id] : selected.filter((id) => id !== item._id))} aria-label={`Select transaction ${item.tokenId}`} /></td>
                <td><code>{item.tokenId}</code></td><td>{item.productName}</td><td>{formatPackingSize(item.bucketSize)}</td>
                <td>{item.painterName || item.painter?.name || "-"}</td><td>{item.painterMobile || item.painter?.mobile || "-"}</td>
                <td>{item.dealerName || item.dealer?.name || "-"}</td><td>{item.dealerMobile || item.dealer?.mobile || "-"}</td>
                <td>{numberFormat(item.painterPoints)}</td><td>{numberFormat(item.dealerPoints)}</td><td>{moneyFormat(item.tokenCash || Number(item.painterCashback || 0) + Number(item.dealerCashback || 0))}</td>
                <td>{moneyFormat(item.painterCashback)}</td><td>{moneyFormat(item.dealerCashback)}</td>
                <td>{dateFormat(item.scannedAt)}</td><td>{timeFormat(item.scannedAt)}</td><td><span className="token-status is-active">{item.status}</span></td>
              </tr>
            ))}
            {!transactions.length && <tr><td colSpan="16" className="token-empty">{loading ? "Loading history…" : "No completed token transactions found."}</td></tr>}
          </tbody>
        </table>
      </div>
      {paginationControls(transactionPagination, (page) => loadTransactions(page).catch((error) => toast.error(error.message)))}
    </section>
  );

  const renderSummary = () => (
    <div className="token-summary-grid">
      {[
        ["Total Generated Tokens", summary.totalGenerated, QrCode],
        ["Used Tokens", summary.usedTokens, Check],
        ["Unused Tokens", summary.unusedTokens, Award],
        ["Expired Tokens", summary.expiredTokens, Ban],
        ["Painter Points Distributed", summary.painterPointsDistributed, Award],
        ["Dealer Points Distributed", summary.dealerPointsDistributed, Award],
        ["Painter Cashback Distributed", moneyFormat(summary.painterCashbackDistributed), Award],
        ["Dealer Cashback Distributed", moneyFormat(summary.dealerCashbackDistributed), Award],
      ].map(([label, value, Icon]) => (
        <div className="token-summary-card" key={label}>
          <span className="token-summary-icon">{React.createElement(Icon, { size: 18 })}</span>
          <div><small>{label}</small><strong>{typeof value === "number" ? numberFormat(value) : value || "₹0"}</strong></div>
        </div>
      ))}
    </div>
  );

  const tabs = [
    ["generate", "Generate Tokens"],
    ["tokens", "Token List"],
    ["transactions", "Transaction History"],
    ["configuration", "Point Configuration"],
  ];

  return (
    <main className="token-management-page">
      <header className="token-page-header">
        <div>
          <h1>{configOnly ? "Product Point Configuration" : "Token Management"}</h1>
          <p>{configOnly ? "Configure product-wise and bucket-size-wise points and cashback." : "Generate product reward tokens and review all redemptions."}</p>
        </div>
      </header>
      {!configOnly && renderSummary()}
      {!configOnly && <nav className="token-tabs" aria-label="Token management sections">
        {tabs.map(([value, label]) => (
          <button type="button" className={activeTab === value ? "active" : ""} key={value} onClick={() => setActiveTab(value)}>{label}</button>
        ))}
      </nav>}
      {loading && activeTab !== "configuration" && !catalog.length ? (
        <div className="token-loading"><RefreshCw size={18} className="token-spin" /> Loading token management…</div>
      ) : (
        <>
          {(configOnly || activeTab === "configuration") && renderConfigurations()}
          {!configOnly && activeTab === "generate" && renderGeneration()}
          {!configOnly && activeTab === "tokens" && renderTokens()}
          {!configOnly && activeTab === "transactions" && renderTransactions()}
        </>
      )}

      {viewingToken && (
        <div className="token-modal-backdrop" role="presentation" onClick={() => setViewingToken(null)}>
          <section className="token-detail-modal" role="dialog" aria-modal="true" aria-labelledby="token-detail-heading" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="token-modal-close" onClick={() => setViewingToken(null)} aria-label="Close token details"><X size={18} /></button>
            <h2 id="token-detail-heading">Token Details</h2>
            <dl>
              <dt>Token ID</dt><dd><code>{viewingToken.tokenId}</code></dd>
              <dt>Product / packing size</dt><dd>{viewingToken.productName} · {formatPackingSize(viewingToken.bucketSize)}</dd>
              <dt>Token Cash</dt><dd>{moneyFormat(viewingToken.tokenCash || viewingToken.totalCashback)}</dd>
              <dt>Painter rewards</dt><dd>{numberFormat(viewingToken.painterPoints)} points · {moneyFormat(viewingToken.painterCashback)}</dd>
              <dt>Dealer rewards</dt><dd>{numberFormat(viewingToken.dealerPoints)} points · {moneyFormat(viewingToken.dealerCashback)}</dd>
              <dt>Expiry</dt><dd>{dateFormat(viewingToken.expiresAt)}</dd>
              <dt>Status</dt><dd>{viewingToken.status}</dd>
              <dt>Scanned</dt><dd>{dateTimeFormat(viewingToken.scannedAt)}</dd>
            </dl>
            <button type="button" className="token-primary-button" onClick={() => downloadQr(viewingToken)}><Download size={16} /> Download QR</button>
          </section>
        </div>
      )}
    </main>
  );
};

export const ProductPointConfiguration = () => <TokenManagement configOnly />;
export default TokenManagement;
