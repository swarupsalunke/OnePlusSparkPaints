import React, { useCallback, useEffect, useState } from "react";
import { getMediaUrl } from "../../utils/mediaUrl";
import axios from "axios";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { API_BASE_URL } from "../../config/api";
import { saveBlob } from "../../utils/documentDownloads";
import "../../css/painter/PainterDownloadProductImages.css";

const PRODUCT_API = `${API_BASE_URL}/api/painter/products`;

const PainterDownloadProductImages = () => {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [downloadingId, setDownloadingId] = useState(null);

    const fetchProducts = useCallback(async () => {
        try {
            setLoading(true);
            setLoadError("");

            const response = await axios.get(PRODUCT_API, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem("token")}`,
                },
            });

            if (response.data?.success) {
                setProducts(response.data.products || []);
            } else {
                throw new Error(response.data?.message || "Failed to load product images.");
            }
        } catch (error) {
            console.error("Fetch product images error:", error);
            setProducts([]);
            setLoadError(
                error.response?.data?.message ||
                error.message ||
                "Failed to load product images."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    const handleDownload = async (product) => {
        const imageUrl = getMediaUrl(product.image);

        if (!imageUrl) {
            toast.error("This product image is not available.");
            return;
        }

        try {
            setDownloadingId(product._id);
            const response = await axios.get(imageUrl, {
                responseType: "blob",
            });
            const extension =
                imageUrl.match(/\.(png|jpe?g|webp)(?:[?#]|$)/i)?.[1] || "jpg";

            saveBlob(
                response.data,
                `${product.productName || "product"}-image.${extension}`
            );
        } catch (error) {
            console.error("Download product image error:", error);
            toast.error("Failed to download this product image.");
        } finally {
            setDownloadingId(null);
        }
    };

    useEffect(() => {
        fetchProducts();
    }, [fetchProducts]);

    return (
        <div className="painter-product-images-page">

            <div className="painter-product-images-header">
                <h1>Product Images</h1>

                <p>
                    Oneplus Spark PAINTS • Painter experience
                </p>
            </div>

            <div className="painter-product-images-card">

                <h2>Product Images</h2>

                {loading ? (
                    <div className="painter-product-images-message">
                        Loading product images...
                    </div>
                ) : loadError ? (
                    <div className="painter-product-images-message" role="alert">
                        <p>{loadError}</p>
                        <button type="button" onClick={fetchProducts}>
                            Retry
                        </button>
                    </div>
                ) : products.length === 0 ? (
                    <div className="painter-product-images-message">
                        No product images available.
                    </div>
                ) : (
                    <div className="painter-product-images-grid">

                        {products.map((product) => (
                            <div className="painter-product-image-card" key={product._id}>
                                <div className="painter-product-image-box">
                                    {product.image ? (
                                        <img
                                            src={getMediaUrl(product.image)}
                                            alt={product.productName || "Product"}
                                        />
                                    ) : (
                                        <span>PRODUCT IMAGE</span>
                                    )}
                                </div>
                                <div className="painter-product-image-actions">
                                    <strong>{product.productName || "Product"}</strong>
                                    <button
                                        type="button"
                                        onClick={() => handleDownload(product)}
                                        disabled={!product.image || downloadingId === product._id}
                                        aria-label={`Download image for ${product.productName || "product"}`}
                                    >
                                        <Download size={15} />
                                        {downloadingId === product._id ? "Downloading..." : "Download"}
                                    </button>
                                </div>
                            </div>
                        ))}

                    </div>
                )}

            </div>

            <div className="painter-product-images-footer">
                © Oneplus Spark PAINTS • Painter Mobile App UI
            </div>

        </div>
    );
};

export default PainterDownloadProductImages;