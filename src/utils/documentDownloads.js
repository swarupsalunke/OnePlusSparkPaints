import axios from "axios";
import { API_BASE_URL } from "../config/api";

export const fetchDocumentBlob = async (documentId, baseUrl = API_BASE_URL) => {
    const token = localStorage.getItem("token") || localStorage.getItem("authToken") || localStorage.getItem("accessToken");
    if (!token) throw new Error("Please log in again.");
    const response = await axios.get(
        `${baseUrl}/api/documents/${encodeURIComponent(documentId)}/download`,
        {
            headers: {
                Authorization: `Bearer ${token}`,
            },
            responseType: "blob",
        }
    );

    return response.data;
};

export const saveBlob = (blob, fileName) => {
    const url = window.URL.createObjectURL(blob);
    const link = window.document.createElement("a");

    link.href = url;
    link.download = fileName || "download";
    window.document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
};

export const getDownloadErrorMessage = async (error, fallback) => {
    const responseData = error?.response?.data;

    if (typeof Blob !== "undefined" && responseData instanceof Blob) {
        try {
            const responseBody = JSON.parse(await responseData.text());
            return responseBody.message || fallback;
        } catch {
            return fallback;
        }
    }

    return responseData?.message || error?.message || fallback;
};
