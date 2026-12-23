import { toast } from "sonner";
import { API_BASE_URL } from "../config/api";
import { saveBlob } from "./documentDownloads";
import { getMediaUrl } from "./mediaUrl";

export const SCHEME_API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL?.trim() || API_BASE_URL;

export const getSchemeFileUrl = (filePath) =>
    getMediaUrl(filePath, SCHEME_API_BASE_URL);

export const downloadSchemePdf = async (pdf, name) => {
    const url = getSchemeFileUrl(pdf);

    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`PDF request failed (${response.status})`);
        }

        saveBlob(await response.blob(), `${name || "scheme"}.pdf`);
    } catch (error) {
        console.error("Scheme PDF download error:", error);
        toast.error("Could not download the PDF. You can try opening it instead.", {
            action: {
                label: "Open PDF",
                onClick: () => window.open(url, "_blank", "noopener,noreferrer"),
            },
        });
    }
};
