import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
    Search,
    Download,
    FileText,
    FileImage,
    BookOpen,
    Palette,
    Tag,
    FolderOpen,
    RefreshCw,
    File,
} from "lucide-react";
import "../../css/salesExecutive/DownloadCentre.css";
import { API_BASE_URL } from "../../config/api";
import { fetchDocumentBlob, getDownloadErrorMessage, saveBlob } from "../../utils/documentDownloads";

const CATEGORIES = [
    { value: "ALL", label: "All Documents", icon: FolderOpen },
    { value: "BROCHURE", label: "Product Brochures", icon: BookOpen },
    { value: "COLOUR_PALETTE", label: "Colour Palette", icon: Palette },
    { value: "PRODUCT_CATALOGUE", label: "Product Catalogue", icon: FileText },
    { value: "PRICE_LIST", label: "Price List", icon: Tag },
    { value: "WARRANTY", label: "Warranty", icon: FileText },
    { value: "APPLICATION_GUIDE", label: "Application Guide", icon: BookOpen },
    {
        value: "TECHNICAL_DATA_SHEET",
        label: "Technical Data Sheets",
        icon: FileText,
    },
    {
        value: "MARKETING_MATERIALS",
        label: "Marketing Materials",
        icon: BookOpen,
    },
    { value: "CUSTOM", label: "Other Documents", icon: File },
];

const getCategoryLabel = (document) => {
    if (document.category === "CUSTOM" && document.customCategory) {
        return document.customCategory;
    }

    return (
        CATEGORIES.find((item) => item.value === document.category)?.label ||
        document.category?.replaceAll("_", " ") ||
        "Document"
    );
};

const formatFileSize = (bytes = 0) => {
    if (!bytes) return "Size unavailable";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const DownloadCentre = () => {
    const [documents, setDocuments] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("ALL");
    const [loading, setLoading] = useState(true);
    const [downloadingId, setDownloadingId] = useState(null);
    const [error, setError] = useState("");
    const [loadError, setLoadError] = useState("");

    const fetchDocuments = async () => {
        try {
            setLoading(true);
            setError("");
            setLoadError("");
            const token = localStorage.getItem("token") || localStorage.getItem("authToken") || localStorage.getItem("accessToken");
            if (!token) throw new Error("Please log in again.");

            const response = await axios.get(
                `${API_BASE_URL}/api/documents/sales-executive`,
                { headers: { Authorization: `Bearer ${token}` } }
            );

            if (!response.data?.success || !Array.isArray(response.data.documents)) {
                throw new Error(response.data?.message || "Invalid documents response.");
            }
            setDocuments(response.data.documents);
        } catch (err) {
            console.error("Fetch documents error:", err);
            setLoadError(
                err.response?.data?.message ||
                err.message ||
                "Unable to load documents. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDocuments();
    }, []);

    const filteredDocuments = useMemo(() => {
        const query = searchTerm.trim().toLowerCase();

        return documents.filter((document) => {
            const matchesCategory =
                selectedCategory === "ALL" ||
                document.category === selectedCategory;

            const matchesSearch =
                !query ||
                document.documentName?.toLowerCase().includes(query) ||
                document.description?.toLowerCase().includes(query) ||
                getCategoryLabel(document).toLowerCase().includes(query);

            return matchesCategory && matchesSearch;
        });
    }, [documents, searchTerm, selectedCategory]);

    const handleDownload = async (document) => {
        if (downloadingId) return;
        try {
            setDownloadingId(document._id);
            setError("");
            const blob = await fetchDocumentBlob(document._id, API_BASE_URL);
            saveBlob(blob, document.fileName || document.documentName);
        } catch (err) {
            console.error("Download document error:", err);
            setError(await getDownloadErrorMessage(err, "Download failed. Please try again."));
        } finally {
            setDownloadingId(null);
        }
    };

    const getFileIcon = (fileType) => {
        if (fileType === "IMAGE") return FileImage;
        if (fileType === "PDF") return FileText;
        return File;
    };

    return (
        <div className="download-centre-page">
            <div className="dc-page-header">
                <div>
                    
                    <h1>Download Centre</h1>
                    <p>
                        Access product documents, price lists and marketing resources.
                    </p>
                </div>

                <button
                    type="button"
                    className="dc-refresh-btn"
                    onClick={fetchDocuments}
                    disabled={loading}
                >
                    <RefreshCw size={16} />
                    Refresh
                </button>
            </div>

            <div className="dc-summary-card">
                <div className="dc-summary-icon">
                    <FolderOpen size={25} />
                </div>
                <div>
                    <span>Available Documents</span>
                    <strong>{loading ? "..." : loadError ? "—" : documents.length}</strong>
                </div>
            </div>

            <div className="dc-toolbar">
                <div className="dc-search-box">
                    <Search size={19} />
                    <input
                        type="text"
                        placeholder="Search documents..."
                        value={searchTerm}
                        onChange={(event) => setSearchTerm(event.target.value)}
                    />
                </div>

                <select
                    className="dc-category-select"
                    value={selectedCategory}
                    onChange={(event) => setSelectedCategory(event.target.value)}
                    aria-label="Filter documents by category"
                >
                    {CATEGORIES.map((category) => (
                        <option key={category.value} value={category.value}>
                            {category.label}
                        </option>
                    ))}
                </select>
            </div>

            <div className="dc-category-list">
                {CATEGORIES.map((category) => {
                    const CategoryIcon = category.icon;

                    return (
                        <button
                            type="button"
                            key={category.value}
                            className={`dc-category-chip ${selectedCategory === category.value ? "active" : ""
                                }`}
                            onClick={() => setSelectedCategory(category.value)}
                        >
                            <CategoryIcon size={16} />
                            <span>{category.label}</span>
                        </button>
                    );
                })}
            </div>

            {error && (
                <div className="dc-error-message" role="alert">
                    <span>{error}</span>
                    <button type="button" onClick={() => setError("")}>
                        Dismiss
                    </button>
                </div>
            )}

            {loading ? (
                <div className="dc-state-card">
                    <div className="dc-loader" />
                    <p>Loading documents...</p>
                </div>
            ) : loadError ? (
                <div className="dc-state-card" role="alert">
                    <p>{loadError}</p>
                    <button type="button" className="dc-refresh-btn" onClick={fetchDocuments}>Try Again</button>
                </div>
            ) : filteredDocuments.length === 0 ? (
                <div className="dc-state-card">
                    <div className="dc-empty-icon">
                        <FolderOpen size={30} />
                    </div>
                    <h3>No documents found</h3>
                    <p>
                        {documents.length === 0
                            ? "Published documents for the Sales Team will appear here."
                            : "Try another search term or select a different category."}
                    </p>
                </div>
            ) : (
                <div className="dc-document-grid">
                    {filteredDocuments.map((document) => {
                        const FileIcon = getFileIcon(document.fileType);

                        return (
                            <article className="dc-document-card" key={document._id}>
                                <div className="dc-document-top">
                                    <div className="dc-file-icon">
                                        <FileIcon size={24} />
                                    </div>
                                    <span className="dc-file-type">
                                        {document.fileType || "FILE"}
                                    </span>
                                </div>

                                <span className="dc-document-category">
                                    {getCategoryLabel(document)}
                                </span>

                                <h3 title={document.documentName}>
                                    {document.documentName}
                                </h3>

                                <p className="dc-document-description">
                                    {document.description || "No description available."}
                                </p>

                                <div className="dc-document-meta">
                                    <span>{formatFileSize(document.fileSize)}</span>
                                    <span>{formatDate(document.publishedAt)}</span>
                                </div>

                                <button
                                    type="button"
                                    className="dc-download-btn"
                                    onClick={() => handleDownload(document)}
                                    disabled={Boolean(downloadingId)}
                                >
                                    <Download size={17} />
                                    {downloadingId === document._id
                                        ? "Downloading..."
                                        : "Download"}
                                </button>
                            </article>
                        );
                    })}
                </div>
            )}

            {!loading && !loadError && filteredDocuments.length > 0 && (
                <div className="dc-results-footer">
                    Showing {filteredDocuments.length} of {documents.length} documents
                </div>
            )}
        </div>
    );
};

export default DownloadCentre;
