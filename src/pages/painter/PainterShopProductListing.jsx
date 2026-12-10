import React, { useEffect, useState } from "react";
import { getMediaUrl } from "../../utils/mediaUrl";
import { Search, Package, Check } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { API_BASE_URL } from "../../config/api";
import { readPainterShopCart, writePainterShopCart } from "../../utils/painterShopCart";
import "../../css/painter/PainterShopProductListing.css";

const PRODUCT_API = `${API_BASE_URL}/api/painter/products`;

const PainterShopProductListing = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const [products, setProducts] = useState([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [selectedProducts, setSelectedProducts] = useState(readPainterShopCart);

    const fetchProducts = async () => {
        try {
            setLoading(true);

            const token = localStorage.getItem("token");

            const response = await axios.get(PRODUCT_API, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            if (response.data?.success) {
                setProducts(response.data.products || []);
            } else {
                throw new Error(response.data?.message || "Failed to load products");
            }
        } catch (error) {
            console.error("Fetch shop products error:", error);
            setError(error.response?.data?.message || error.message || "Failed to load products");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProducts();
    }, []);

    const filteredProducts = products.filter((product) => {
        const searchValue = search.toLowerCase().trim();
        const category = location.state?.category;

        if (category && product.category !== category) return false;

        if (!searchValue) {
            return true;
        }

        return (
            product.productName
                ?.toLowerCase()
                .includes(searchValue) ||
            product.sku
                ?.toLowerCase()
                .includes(searchValue) ||
            product.category
                ?.toLowerCase()
                .includes(searchValue) ||
            product.brand
                ?.toLowerCase()
                .includes(searchValue)
        );
    });

    const handleView = (id) => {
        navigate(`/painter/shop-product-details/${id}`);
    };

    const handleAdd = (product) => {
            const alreadySelected = selectedProducts.some(
                (item) => item.product?._id === product._id
            );
            const nextProducts = alreadySelected
                ? selectedProducts.filter(
                    (item) => item.product?._id !== product._id
                )
                : [...selectedProducts, { product, quantity: 1 }];
            try {
                writePainterShopCart(nextProducts);
                setSelectedProducts(nextProducts);
            } catch {
                toast.error("Could not save cart. Please try again.");
            }
    };

    const handleGoToCart = () => {
        if (selectedProducts.length === 0) {
            return;
        }

        navigate("/painter/shop-cart", {
            state: {
                products: selectedProducts,
            },
        });
    };

    const isProductSelected = (productId) => {
        return selectedProducts.some(
            (item) => item.product?._id === productId
        );
    };

    return (
        <div className="painter-shop-product-listing-page">

            <div className="painter-shop-product-listing-header">
                <div>
                    <h1>Product Listing</h1>

                    <p>
                        Oneplus Spark PAINTS • Painter experience
                    </p>
                </div>
            </div>

            <div className="painter-shop-product-listing-top">
                <h2>{location.state?.category || "Products"}</h2>
                {location.state?.category && (
                    <button className="painter-shop-show-all-btn" type="button" onClick={() => navigate("/painter/shop-product-listing", { replace: true })}>
                        Show all products
                    </button>
                )}

                <div className="painter-shop-product-search">
                    <Search size={15} />

                    <input
                        type="text"
                        placeholder="Search products"
                        value={search}
                        onChange={(e) =>
                            setSearch(e.target.value)
                        }
                    />
                </div>
            </div>

            {loading ? (
                <div className="painter-shop-product-listing-message">
                    Loading products...
                </div>
            ) : error ? (
                <div role="alert" className="painter-shop-product-listing-message">{error}</div>
            ) : filteredProducts.length === 0 ? (
                <div className="painter-shop-product-listing-message">
                    No products found.
                </div>
            ) : (
                <div className="painter-shop-product-grid">
                    {filteredProducts.map((product) => {
                        const selected = isProductSelected(
                            product._id
                        );

                        return (
                            <div
                                className={`painter-shop-product-card ${selected
                                        ? "painter-shop-product-card-selected"
                                        : ""
                                    }`}
                                key={product._id}
                            >
                                <div className="painter-shop-product-image">
                                    {product.image ? (
                                        <img
                                            src={getMediaUrl(product.image)}
                                            alt={product.productName || "Product"}
                                        />
                                    ) : (
                                        <Package size={34} />
                                    )}

                                    {selected && (
                                        <div className="painter-shop-product-selected-icon">
                                            <Check size={16} />
                                        </div>
                                    )}
                                </div>

                                <div className="painter-shop-product-content">
                                    <h3>
                                        {product.productName}
                                    </h3>

                                    <p>
                                        Dealer / painter pricing
                                    </p>

                                    <div className="painter-shop-product-actions">
                                        <button
                                            type="button"
                                            className="painter-shop-view-btn"
                                            onClick={() =>
                                                handleView(
                                                    product._id
                                                )
                                            }
                                        >
                                            View
                                        </button>

                                        <button
                                            type="button"
                                            className={`painter-shop-add-btn ${selected
                                                    ? "painter-shop-add-btn-selected"
                                                    : ""
                                                }`}
                                            onClick={() =>
                                                handleAdd(product)
                                            }
                                        >
                                            {selected
                                                ? "Selected"
                                                : "Add"}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {selectedProducts.length > 0 && (
                <div className="painter-shop-selected-bar">
                    <div>
                        <strong>
                            {selectedProducts.length}
                        </strong>{" "}
                        product
                        {selectedProducts.length > 1
                            ? "s"
                            : ""}{" "}
                        selected
                    </div>

                    <button
                        type="button"
                        onClick={handleGoToCart}
                    >
                        Go to Cart
                    </button>
                </div>
            )}
        </div>
    );
};

export default PainterShopProductListing;