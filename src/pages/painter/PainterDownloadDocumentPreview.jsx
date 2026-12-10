import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { Download, FileText } from "lucide-react";
import { toast } from "sonner";
import { API_BASE_URL } from "../../config/api";
import { getMediaUrl } from "../../utils/mediaUrl";
import {
    fetchDocumentBlob,
    getDownloadErrorMessage,
    saveBlob,
} from "../../utils/documentDownloads";
import "../../css/painter/PainterDownloadDocumentPreview.css";

const DOCUMENT_API = `${API_BASE_URL}/api/painter/documents/categories`;

const PainterDownloadDocumentPreview = () => {
    const [documents, setDocuments] = useState([]);
    const [selectedId, setSelectedId] = useState("");
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [downloading, setDownloading] = useState(false);

    const fetchDocuments = useCallback(async () => {
        try {
            setLoading(true);
            setLoadError("");

            const response = await axios.get(DOCUMENT_API, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem("token")}`,
                },
            });

            if (!response.data?.success) {
                throw new Error(
                    response.data?.message || "Failed to load documents."
                );
            }

            const availableDocuments = (response.data.categories || []).flatMap(
                (category) =>
                    (category.documents || []).map((document) => ({
                        ...document,
                        categoryLabel: category.label,
                    }))
            );

            setDocuments(availableDocuments);
            setSelectedId((currentId) => {
                if (availableDocuments.some((document) => document._id === currentId)) {
                    return currentId;
                }

                return (
                    availableDocuments.find((document) => document.category === "BROCHURE")?._id ||
                    availableDocuments[0]?._id ||
                    ""
                );
            });
        } catch (error) {
            console.error("Fetch preview documents error:", error);
            setDocuments([]);
            setSelectedId("");
            setLoadError(
                error.response?.data?.message ||
                error.message ||
                "Failed to load documents."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchDocuments();
    }, [fetchDocuments]);

    const document = documents.find((item) => item._id === selectedId);

    const handleDownload = async () => {
        if (!document?._id) return;

        try {
            setDownloading(true);
            const blob = await fetchDocumentBlob(document._id);
            saveBlob(
                blob,
                document.fileName || document.documentName || "document"
            );
        } catch (error) {
            console.error("Download document error:", error);
            toast.error(await getDownloadErrorMessage(error, "Failed to download document."));
        } finally {
            setDownloading(false);
        }
    };

    return (
        <div className="painter-document-preview-page">
            <div className="painter-document-preview-header">
                <div>
                    <h1>Document Preview</h1>
                    <p>Oneplus Spark PAINTS • Painter experience</p>
                </div>
            </div>

            <div className="painter-document-preview-card">
                <h2>Document Preview</h2>

                {!loading && documents.length > 0 && (
                    <label className="painter-document-preview-select">
                        <span>Select a document</span>
                        <select
                            value={selectedId}
                            onChange={(event) => setSelectedId(event.target.value)}
                        >
                            {documents.map((item) => (
                                <option key={item._id} value={item._id}>
                                    {item.documentName} — {item.categoryLabel}
                                </option>
                            ))}
                        </select>
                    </label>
                )}

                {loading ? (
                    <div className="painter-document-preview-loading">
                        Loading documents...
                    </div>
                ) : loadError ? (
                    <div className="painter-document-preview-empty" role="alert">
                        <h3>{loadError}</h3>
                        <button type="button" onClick={fetchDocuments}>
                            Retry
                        </button>
                    </div>
                ) : !document ? (
                    <div className="painter-document-preview-empty">
                        <div className="painter-document-preview-empty-icon">
                            <FileText size={28} />
                        </div>
                        <h3>Document not available</h3>
                        <p>No published documents are currently available.</p>
                    </div>
                ) : (
                    <>
                        <div className="painter-document-preview-area">
                            {document.fileType === "PDF" ? (
                                <iframe
                                    className="painter-document-preview-frame"
                                    src={getMediaUrl(document.fileUrl)}
                                    title={document.documentName}
                                />
                            ) : document.fileType === "IMAGE" ? (
                                <img
                                    className="painter-document-preview-image"
                                    src={getMediaUrl(document.fileUrl)}
                                    alt={document.documentName}
                                />
                            ) : (
                                <div className="painter-document-preview-content">
                                    <FileText size={42} />
                                    <h3>Preview is not available for this file type</h3>
                                    <p>{document.fileName || document.documentName}</p>
                                    <a
                                        href={getMediaUrl(document.fileUrl)}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        Open document
                                    </a>
                                </div>
                            )}
                        </div>

                        <div className="painter-document-preview-file">
                            <FileText size={18} />
                            <span>{document.fileName || document.documentName}</span>
                        </div>

                        <button
                            type="button"
                            className="painter-document-preview-download-btn"
                            onClick={handleDownload}
                            disabled={downloading}
                        >
                            <Download size={16} />
                            {downloading ? "Downloading..." : "Download"}
                        </button>
                    </>
                )}
            </div>

            <div className="painter-document-preview-footer">
                © Oneplus Spark PAINTS • Painter Mobile App UI
            </div>
        </div>
    );
};

export default PainterDownloadDocumentPreview;
