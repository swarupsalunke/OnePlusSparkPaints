export const getSellingPrice = (product) => {
    const price = Number(product?.discountPrice) > 0 ? product.discountPrice : product?.mrp;
    if (price == null || price === "") return null;
    const amount = Number(price);
    return Number.isFinite(amount) && amount >= 0 ? amount : null;
};
