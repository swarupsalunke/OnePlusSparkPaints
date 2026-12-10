import React, { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { readPainterShopCart, writePainterShopCart } from "../../utils/painterShopCart";
import "../../css/painter/PainterShopCart.css";

const PainterShopCart = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const [cartItems, setCartItems] = useState(readPainterShopCart);

    const updateCart = (items) => {
        try {
            writePainterShopCart(items);
            setCartItems(items);
        } catch {
            toast.error("Could not save cart. Please try again.");
        }
    };

    const subtotal = useMemo(() => {
        return cartItems.reduce((total, item) => {
            const price = Number(
                item.product?.discountPrice ||
                item.product?.mrp ||
                0
            );

            const quantity = Number(item.quantity) || 1;

            return total + price * quantity;
        }, 0);
    }, [cartItems]);

    const offer = 0;

    const total = subtotal - offer;

    const handleQuantityChange = (index, value) => {
        if (value === "") {
            updateCart(
                cartItems.map((item, itemIndex) =>
                    itemIndex === index
                        ? {
                              ...item,
                              quantity: "",
                          }
                        : item
                )
            );

            return;
        }

        const newQuantity = Number(value);

        if (!Number.isSafeInteger(newQuantity) || newQuantity < 1) {
            return;
        }

        updateCart(
            cartItems.map((item, itemIndex) =>
                itemIndex === index
                    ? {
                          ...item,
                          quantity: newQuantity,
                      }
                    : item
            )
        );
    };

    const handleQuantityBlur = (index) => {
        updateCart(
            cartItems.map((item, itemIndex) =>
                itemIndex === index
                    ? {
                          ...item,
                          quantity:
                              Number(item.quantity) >= 1
                                  ? Number(item.quantity)
                                  : 1,
                      }
                    : item
            )
        );
    };

    const handleSubmitEnquiry = () => {
        if (cartItems.length === 0) {
            return;
        }

        const validCartItems = cartItems.map((item) => ({
            ...item,
            quantity:
                Number(item.quantity) >= 1
                    ? Number(item.quantity)
                    : 1,
        }));

        try {
            writePainterShopCart(validCartItems);
            navigate("/painter/shop-submit-enquiry", { state: location.state });
        } catch {
            toast.error("Could not save cart. Please try again.");
        }
    };

    if (cartItems.length === 0) {
        return (
            <div className="painter-shop-cart-page">
                <div className="painter-shop-cart-header">
                    <h1>Shopping Cart</h1>

                    <p>
                        Oneplus Spark PAINTS • Painter experience
                    </p>
                </div>

                <div className="painter-shop-cart-empty">
                    <h2>Please add a product</h2>

                    <p>
                        Select a product from the Product Listing
                        and add it to your cart.
                    </p>

                    <button
                        type="button"
                        onClick={() =>
                            navigate(
                                "/painter/shop-product-listing"
                            )
                        }
                    >
                        Go to Product Listing
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="painter-shop-cart-page">

            {/* HEADER */}
            <div className="painter-shop-cart-header">
                <h1>Shopping Cart</h1>

                <p>
                    Oneplus Spark PAINTS • Painter experience
                </p>
            </div>

            {/* CART LAYOUT */}
            <div className="painter-shop-cart-layout">

                {/* CART TABLE */}
                <div className="painter-shop-cart-card">

                    <h2>Shopping Cart</h2>

                    <div className="painter-shop-cart-table">

                        <div className="painter-shop-cart-table-header">
                            <span>Product</span>
                            <span>Qty</span>
                            <span>Price</span>
                            <span>Total</span>
                        </div>

                        {cartItems.map((item, index) => {
                            const price = Number(
                                item.product?.discountPrice ||
                                item.product?.mrp ||
                                0
                            );

                            const quantity =
                                Number(item.quantity) || 0;

                            const itemTotal =
                                price * quantity;

                            return (
                                <div
                                    className="painter-shop-cart-table-row"
                                    key={
                                        item.product?._id ||
                                        index
                                    }
                                >
                                    <div className="painter-shop-cart-product-name">
                                        {item.product?.productName ||
                                            "Product"}
                                        <button className="painter-shop-cart-remove-btn" type="button" onClick={() => updateCart(cartItems.filter((_, itemIndex) => itemIndex !== index))}>
                                            Remove
                                        </button>
                                    </div>

                                    {/* EDITABLE QUANTITY */}
                                    <div className="painter-shop-cart-quantity">
                                        <input
                                            type="number"
                                            min="1"
                                            step="1"
                                            value={item.quantity}
                                            onChange={(e) =>
                                                handleQuantityChange(
                                                    index,
                                                    e.target.value
                                                )
                                            }
                                            onBlur={() =>
                                                handleQuantityBlur(
                                                    index
                                                )
                                            }
                                        />
                                    </div>

                                    <div className="painter-shop-cart-price">
                                        ₹
                                        {price.toLocaleString(
                                            "en-IN"
                                        )}
                                    </div>

                                    <div className="painter-shop-cart-total">
                                        ₹
                                        {itemTotal.toLocaleString(
                                            "en-IN"
                                        )}
                                    </div>
                                </div>
                            );
                        })}

                    </div>
                </div>

                {/* ORDER SUMMARY */}
                <div className="painter-shop-order-summary">

                    <h2>Order Summary</h2>

                    <div className="painter-shop-summary-row">
                        <span>Subtotal</span>

                        <strong>
                            ₹
                            {subtotal.toLocaleString(
                                "en-IN"
                            )}
                        </strong>
                    </div>

                    <div className="painter-shop-summary-row painter-shop-offer-row">
                        <span>Offer</span>

                        <strong>
                            -₹
                            {offer.toLocaleString(
                                "en-IN"
                            )}
                        </strong>
                    </div>

                    <div className="painter-shop-summary-divider"></div>

                    <div className="painter-shop-summary-total">
                        <span>Total</span>

                        <strong>
                            ₹
                            {total.toLocaleString(
                                "en-IN"
                            )}
                        </strong>
                    </div>

                    <button
                        type="button"
                        className="painter-shop-submit-enquiry-cart-btn"
                        onClick={handleSubmitEnquiry}
                    >
                        Submit Enquiry
                    </button>
                    <button className="painter-shop-cart-continue-btn" type="button" onClick={() => navigate("/painter/shop-product-listing")}>
                        Add more products
                    </button>

                </div>
            </div>
        </div>
    );
};

export default PainterShopCart;