import React, { useEffect, useMemo, useState } from "react";
import { ShoppingBag, CheckCircle } from "lucide-react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../../config/api";
import "../../css/painter/PainterShopDashboard.css";

const PRODUCT_API = `${API_BASE_URL}/api/painter/products`;

const PainterShopDashboard = () => {
    const navigate = useNavigate();

    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [enquiries, setEnquiries] = useState([]);
    const [productError, setProductError] = useState("");
    const [enquiryError, setEnquiryError] = useState("");
    const [enquiriesLoading, setEnquiriesLoading] = useState(true);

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
            setProductError(error.response?.data?.message || error.message || "Failed to load products");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProducts();
        const fetchEnquiries = async () => {
            try {
                const response = await axios.get(`${API_BASE_URL}/api/painter/shop-enquiries`, {
                    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
                });
                if (!response.data?.success) throw new Error(response.data?.message || "Failed to load enquiries");
                setEnquiries(response.data.enquiries || []);
            } catch (error) {
                console.error("Fetch shop enquiries error:", error);
                setEnquiryError(error.response?.data?.message || error.message || "Failed to load enquiries");
            } finally {
                setEnquiriesLoading(false);
            }
        };
        fetchEnquiries();
    }, []);

    const productCategories = useMemo(() => {
        const counts = new Map();
        products.forEach((product) => {
            if (product.category) counts.set(product.category, (counts.get(product.category) || 0) + 1);
        });
        return Array.from(counts, ([title, count]) => ({ title, count }));
    }, [products]);

    const monthlyEnquiries = useMemo(() => Array.from({ length: 6 }, (_, index) => {
        const date = new Date();
        date.setDate(1);
        date.setMonth(date.getMonth() - (5 - index));
        return {
            label: date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }),
            count: enquiries.filter((enquiry) => {
                const created = new Date(enquiry.createdAt);
                return created.getMonth() === date.getMonth() && created.getFullYear() === date.getFullYear();
            }).length,
        };
    }), [enquiries]);
    const maxMonthly = Math.max(1, ...monthlyEnquiries.map((month) => month.count));

    return (
        <div className="painter-shop-dashboard-page">

            <div className="painter-shop-dashboard-header">
                <div>
                    <h1>Shop Dashboard</h1>
                    <p>
                        Oneplus Spark PAINTS • Painter experience
                    </p>
                </div>
            </div>

            <section className="painter-shop-products-section">
                <h2>Explore Products</h2>
                {loading && <p>Loading products...</p>}
                {productError && <p role="alert">{productError}</p>}
                {!loading && !productError && !productCategories.length && <p>No products available.</p>}

                <div className="painter-shop-category-grid">
                    {productCategories.map((category) => (
                        <div
                            className="painter-shop-category-card"
                            key={category.title}
                        >
                            <div className="painter-shop-category-top">
                                <div className="painter-shop-category-icon">
                                    P
                                </div>

                                <div className="painter-shop-category-info">
                                    <h3>{category.title}</h3>

                                    <span>
                                        {loading
                                            ? "Loading..."
                                            : `${category.count} products`}
                                    </span>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => navigate("/painter/shop-product-listing", { state: { category: category.title } })}
                            >
                                Browse
                            </button>
                        </div>
                    ))}
                </div>
            </section>

            <section className="painter-shop-dashboard-bottom">

                <div className="painter-shop-enquiries-card">
                    <h2>My Enquiries</h2>
                    <button className="painter-shop-history-btn" type="button" onClick={() => navigate("/painter/shop-enquiry-history")}>View enquiry history</button>
                    {enquiriesLoading && <p>Loading enquiries...</p>}
                    {enquiryError && <p role="alert">{enquiryError}</p>}

                    {!enquiriesLoading && !enquiryError && <div className="painter-shop-chart">
                        {monthlyEnquiries.map(
                            (month, index) => {
                                return (
                                    <div
                                        className="painter-shop-chart-column"
                                        key={month.label}
                                    >
                                        <div
                                            className={`painter-shop-chart-bar ${
                                                index === 5
                                                    ? "current"
                                                    : ""
                                            }`}
                                            style={{
                                                height: `${month.count ? Math.max(8, month.count / maxMonthly * 205) : 0}px`,
                                            }}
                                            title={`${month.count} enquiries`}
                                        />

                                        <span>{month.count} · {month.label}</span>
                                    </div>
                                );
                            }
                        )}
                    </div>}
                </div>

                <div className="painter-shop-stats">

                    <div className="painter-shop-stat-card">
                        <div className="painter-shop-stat-icon">
                            <ShoppingBag size={16} />
                        </div>

                        <div>
                            <span>Open Enquiries</span>
                            <strong>{enquiriesLoading ? "..." : enquiryError ? "—" : enquiries.filter((item) => item.status === "PENDING" || item.status === "ACCEPTED").length}</strong>
                            <small>Pending or accepted enquiries</small>
                        </div>
                    </div>

                    <div className="painter-shop-stat-card">
                        <div className="painter-shop-stat-icon success">
                            <CheckCircle size={16} />
                        </div>

                        <div>
                            <span>Converted Enquiries</span>
                            <strong>{enquiriesLoading ? "..." : enquiryError ? "—" : enquiries.filter((item) => item.status === "CONVERTED_TO_ORDER").length}</strong>
                            <small>Enquiries marked as converted</small>
                        </div>
                    </div>

                </div>
            </section>

        </div>
    );
};

export default PainterShopDashboard;