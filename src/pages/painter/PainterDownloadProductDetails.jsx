import React, { useCallback, useEffect, useState } from "react";
import { getMediaUrl } from "../../utils/mediaUrl";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { Download, FileText } from "lucide-react";
import "../../css/painter/PainterDownloadProductDetails.css";
import { toast } from "sonner";
import { API_BASE_URL } from "../../config/api";
import {
    fetchDocumentBlob,
    getDownloadErrorMessage,
    saveBlob,
} from "../../utils/documentDownloads";

const PRODUCT_API = `${API_BASE_URL}/api/painter/products`;
const DOCUMENT_API = `${API_BASE_URL}/api/painter/documents/categories`;

const DOCUMENT_TYPES = [
    {
        category: "BROCHURE",
        label: "Product Brochure",
    },
    {
        category: "TECHNICAL_DATA_SHEET",
        label: "Technical Data Sheet",
    },
    {
        category: "APPLICATION_GUIDE",
        label: "Application Guide",
    },
    {
        category: "WARRANTY",
        label: "Warranty",
    },
];

const PainterDownloadProductDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const [product, setProduct] = useState(null);
    const [documents, setDocuments] = useState({});
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [documentsError, setDocumentsError] = useState("");
    const [downloadingId, setDownloadingId] = useState(null);

    const fetchProductDetails = useCallback(async () => {
        if (!id) {
            setProduct(null);
            setDocuments({});
            setLoadError("");
            setDocumentsError("");
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setLoadError("");
            setDocumentsError("");

            const token = localStorage.getItem("token");

            const config = {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            };

            const productResponse = await axios.get(`${PRODUCT_API}/${id}`, config);

            if (!productResponse.data?.success || !productResponse.data.product) {
                throw new Error(productResponse.data?.message || "Product not found.");
            }

            setProduct(productResponse.data.product);
        } catch (error) {
            console.error("Fetch product details error:", error);
            setProduct(null);
            setLoadError(
                error.response?.data?.message ||
                error.message ||
                "Failed to load product details."
            );
        }

        try {
            const documentResponse = await axios.get(
                DOCUMENT_API,
                {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem("token")}`,
                    },
                }
            );

            if (documentResponse.data?.success) {
                const categoryDocuments = {};
                documentResponse.data.categories?.forEach(
                    (category) => {
                        categoryDocuments[category.value] =
                            category.documents || [];
                    }
                );

                setDocuments(categoryDocuments);
            } else {
                throw new Error(
                    documentResponse.data?.message ||
                    "Failed to load product documents."
                );
            }
        } catch (error) {
            console.error("Fetch product documents error:", error);
            setDocuments({});
            setDocumentsError(
                error.response?.data?.message ||
                error.message ||
                "Failed to load product documents."
            );
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        fetchProductDetails();
    }, [fetchProductDetails]);

    const handleDownload = async (document) => {
        if (!document?._id) {
            return;
        }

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

    /* ==========================================
       SIDEBAR SE DIRECT OPEN
    ========================================== */

    if (!id) {
        return (
            <div className="painter-product-details-page">

                <div className="painter-product-details-header">
                    <div>
                        <h1>Product Details</h1>

                        <p>
                            Oneplus Spark PAINTS • Painter experience
                        </p>
                    </div>
                </div>

                <div className="painter-product-details-select-message">
                    <div className="painter-product-details-select-icon">
                        <FileText size={28} />
                    </div>

                    <h2>Please select a product</h2>

                    <p>
                        Go to Product Listing and select a
                        product to view its details.
                    </p>
                    <button type="button" onClick={() => navigate("/painter/download-product-listing")}>
                        Go to Product Listing
                    </button>
                </div>

            </div>
        );
    }

    /* ==========================================
       LOADING
    ========================================== */

    if (loading) {
        return (
            <div className="painter-product-details-page">

                <div className="painter-product-details-loading">
                    Loading product details...
                </div>

            </div>
        );
    }

    /* ==========================================
       PRODUCT NOT FOUND
    ========================================== */

    if (!product) {
        return (
            <div className="painter-product-details-page">

                <div className="painter-product-details-empty">
                    <p role="alert">{loadError || "Product not found."}</p>
                    {loadError && (
                        <button type="button" onClick={fetchProductDetails}>
                            Retry
                        </button>
                    )}
                </div>

            </div>
        );
    }

    return (
        <div className="painter-product-details-page">

            {/* HEADER */}

            <div className="painter-product-details-header">
                <div>
                    <h1>Product Details</h1>

                    <p>
                        Oneplus Spark PAINTS • Painter experience
                    </p>
                </div>
            </div>

            {/* MAIN CARD */}

            <div className="painter-product-details-card">

                {/* PRODUCT IMAGE */}

                <div className="painter-product-details-image">
                    {product.image ? (
                        <img
                            src={getMediaUrl(product.image)}
                            alt={product.productName || "Product"}
                        />
                    ) : (
                        <>
                            <span>PRODUCT</span>
                            <strong>IMAGE</strong>
                        </>
                    )}
                </div>

                {/* PRODUCT CONTENT */}

                <div className="painter-product-details-content">

                    <h2>{product.productName}</h2>

                    {/* PRODUCT INFORMATION */}

                    <div className="painter-product-details-info">

                        <div>
                            <span>SKU</span>

                            <strong>
                                {product.sku || "-"}
                            </strong>
                        </div>

                        <div>
                            <span>Category</span>

                            <strong>
                                {product.category || "-"}
                            </strong>
                        </div>

                        <div>
                            <span>Brand</span>

                            <strong>
                                {product.brand || "-"}
                            </strong>
                        </div>

                        <div>
                            <span>Packing Size</span>

                            <strong>
                                {product.packingSize || "-"}
                            </strong>
                        </div>

                    </div>

                    {/* TECHNICAL DOCUMENTS */}

                    <h3>Technical documents</h3>

                    {documentsError ? (
                        <div className="painter-product-document-list" role="alert">
                            <p>{documentsError}</p>
                            <button type="button" onClick={fetchProductDetails}>
                                Retry
                            </button>
                        </div>
                    ) : (
                    <div className="painter-product-document-list">

                        {DOCUMENT_TYPES.flatMap((item) => {
                            const availableDocuments = documents[item.category] || [];

                            if (availableDocuments.length === 0) {
                                return (
                                    <div
                                        className="painter-product-document-row"
                                        key={item.category}
                                    >
                                        <div className="painter-product-document-left">
                                            <div className="painter-product-document-icon">
                                                <FileText size={17} />
                                            </div>
                                            <strong>{item.label}</strong>
                                        </div>
                                        <button type="button" disabled>
                                            Not available
                                        </button>
                                    </div>
                                );
                            }

                            return availableDocuments.map((document) => {
                                const isDownloading = downloadingId === document._id;

                                return (
                                    <div
                                        className="painter-product-document-row"
                                        key={document._id}
                                    >
                                        <div className="painter-product-document-left">
                                            <div className="painter-product-document-icon">
                                                <FileText size={17} />
                                            </div>
                                            <strong>
                                                {item.label}: {document.documentName}
                                            </strong>
                                        </div>
                                        <button
                                            type="button"
                                            disabled={isDownloading}
                                            onClick={() => handleDownload(document)}
                                        >
                                            <Download size={15} />
                                            {isDownloading ? "Downloading..." : "Download"}
                                        </button>
                                    </div>
                                );
                            });
                        })}

                    </div>
                    )}

                </div>

            </div>

        </div>
    );
};

export default PainterDownloadProductDetails;