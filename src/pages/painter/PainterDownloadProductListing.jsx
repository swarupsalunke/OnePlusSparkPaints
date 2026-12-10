import React, { useCallback, useEffect, useState } from "react";
import { getMediaUrl } from "../../utils/mediaUrl";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../../config/api";
import "../../css/painter/PainterDownloadProductListing.css";

const API_URL = `${API_BASE_URL}/api/painter/products`;

const PainterDownloadProductListing = () => {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const navigate = useNavigate();

    const fetchProducts = useCallback(async () => {
        try {
            setLoading(true);
            setLoadError("");

            const response = await axios.get(API_URL, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem("token")}`,
                },
            });

            if (response.data?.success) {
                setProducts(response.data.products || []);
            } else {
                throw new Error(response.data?.message || "Failed to load products.");
            }
        } catch (error) {
            console.error("Fetch painter products error:", error);
            setProducts([]);
            setLoadError(
                error.response?.data?.message ||
                error.message ||
                "Failed to load products."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchProducts();
    }, [fetchProducts]);

    const handleView = (product) => {
        navigate(`/painter/download-product-details/${product._id}`);
    };

    return (
        <div className="painter-product-listing-page">
            <div className="painter-product-listing-header">
                <div>
                    <h1>Product Listing</h1>
                    <p>Oneplus Spark PAINTS • Painter experience</p>
                </div>
            </div>

            {loading ? (
                <div className="painter-product-listing-loading">
                    Loading products...
                </div>
            ) : loadError ? (
                <div className="painter-product-listing-empty" role="alert">
                    <p>{loadError}</p>
                    <button type="button" onClick={fetchProducts}>
                        Retry
                    </button>
                </div>
            ) : products.length === 0 ? (
                <div className="painter-product-listing-empty">
                    No products available.
                </div>
            ) : (
                <div className="painter-product-listing-grid">
                    {products.map((product) => (
                        <div
                            className="painter-product-listing-card"
                            key={product._id}
                        >
                            <div className="painter-product-listing-image">
                                {product.image ? (
                                    <img
                                        src={getMediaUrl(product.image)}
                                        alt={product.productName || "Product"}
                                    />
                                ) : (
                                    <span>P</span>
                                )}
                            </div>

                            <div className="painter-product-listing-info">
                                <h3>{product.productName}</h3>

                                <p>
                                    Catalogue <span>•</span> TDS{" "}
                                    <span>•</span> Usage Guide
                                </p>

                                <button
                                    type="button"
                                    onClick={() => handleView(product)}
                                >
                                    View
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <div className="painter-product-listing-footer">
                © Oneplus Spark PAINTS • Painter Mobile App UI
            </div>
        </div>
    );
};

export default PainterDownloadProductListing;