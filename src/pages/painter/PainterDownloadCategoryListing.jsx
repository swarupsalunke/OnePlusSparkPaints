import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
    FileText,
    Palette,
    FileSpreadsheet,
    BookOpen,
    ShieldCheck,
    Megaphone,
    Download,
    Search,
    FilePlus2,
} from "lucide-react";
import { toast } from "sonner";
import {
    fetchDocumentBlob,
    getDownloadErrorMessage,
    saveBlob,
} from "../../utils/documentDownloads";
import { API_BASE_URL } from "../../config/api";

import "../../css/painter/PainterDownloadCategoryListing.css";

const API_URL = `${API_BASE_URL}/api/painter/documents/categories`;

const CATEGORY_ICONS = {
    BROCHURE: BookOpen,
    COLOUR_PALETTE: Palette,
    PRICE_LIST: FileSpreadsheet,
    PRODUCT_CATALOGUE: FileText,
    TECHNICAL_DATA_SHEET: FileText,
    WARRANTY: ShieldCheck,
    APPLICATION_GUIDE: BookOpen,
    MARKETING_MATERIALS: Megaphone,
    CUSTOM: FilePlus2,
};

const PainterDownloadCategoryListing = () => {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [search, setSearch] = useState("");
    const [downloadingId, setDownloadingId] = useState(null);

    const fetchCategories = useCallback(async () => {
        try {
            setLoading(true);
            setLoadError("");

            const response = await axios.get(API_URL, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem("token")}`,
                },
            });

            if (response.data?.success) {
                setCategories(response.data.categories || []);
            } else {
                throw new Error(response.data?.message || "Failed to load document categories.");
            }
        } catch (error) {
            console.error(
                "Fetch painter document categories error:",
                error
            );

            setCategories([]);
            const message = error.response?.data?.message || error.message || "Failed to load document categories.";
            setLoadError(message);
            toast.error(message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchCategories();
    }, [fetchCategories]);

    const handleDownload = async (document) => {
        if (!document?._id) return;

        try {
            setDownloadingId(document._id);
            const blob = await fetchDocumentBlob(document._id);
            saveBlob(
                blob,
                document.fileName ||
                document.documentName ||
                "document"
            );
        } catch (error) {
            console.error("Download document error:", error);
            toast.error(await getDownloadErrorMessage(error, "Failed to download document."));
        } finally {
            setDownloadingId(null);
        }
    };

    const searchedCategories = categories.filter((category) => {
        const query = search.trim().toLowerCase();
        return (
            category.label?.toLowerCase().includes(query) ||
            category.documents?.some((document) =>
                document.documentName?.toLowerCase().includes(query)
            )
        );
    });

    return (
        <div className="painter-download-category-page">
            <div className="painter-download-category-header">
                <div>
                    <h1>Download Centre</h1>

                    <p>
                        Access product documents and resources
                    </p>
                </div>
            </div>

            <div className="painter-download-category-search">
                <Search size={18} />

                <input
                    type="text"
                    placeholder="Search document categories..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </div>

            {loading ? (
                <div className="painter-download-category-loading">
                    Loading categories...
                </div>
            ) : loadError ? (
                <div className="painter-download-category-empty" role="alert">
                    {loadError}
                </div>
            ) : (
                <div className="painter-download-category-grid">
                    {searchedCategories.map((category) => {
                        const Icon =
                            CATEGORY_ICONS[category.value] ||
                            FileText;

                        return (
                            <div
                                className="painter-download-category-card"
                                key={category.value}
                            >
                                <div className="painter-download-category-icon">
                                    <Icon size={25} />
                                </div>

                                <div className="painter-download-category-content">
                                    <h3>{category.label}</h3>

                                    <p>
                                        {category.documents.length}{" "}
                                        {category.documents.length === 1
                                            ? "document"
                                            : "documents"}{" "}
                                        available
                                    </p>
                                </div>

                                {category.documents.length > 0 && (
                                    <div className="painter-download-category-documents">
                                        {category.documents.map(
                                            (document) => (
                                                <div
                                                    className="painter-download-category-document"
                                                    key={document._id}
                                                >
                                                    <div>
                                                        <strong>
                                                            {
                                                                document.documentName
                                                            }
                                                        </strong>

                                                        <span>
                                                            {document.customCategory || document.fileType}
                                                        </span>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        title={`Download ${document.documentName}`}
                                                        aria-label={`Download ${document.documentName}`}
                                                        disabled={downloadingId === document._id}
                                                        onClick={() =>
                                                            handleDownload(
                                                                document
                                                            )
                                                        }
                                                    >
                                                        <Download
                                                            size={16}
                                                        />
                                                        {downloadingId === document._id && (
                                                            <span className="sr-only">Downloading</span>
                                                        )}
                                                    </button>
                                                </div>
                                            )
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {!loading && !loadError &&
                searchedCategories.length === 0 && (
                    <div className="painter-download-category-empty">
                        No document categories found.
                    </div>
                )}
        </div>
    );
};

export default PainterDownloadCategoryListing;