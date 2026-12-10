import { toast } from "sonner";

const CART_KEY = "painterShopCart";

export const readPainterShopCart = () => {
    try {
        const saved = JSON.parse(sessionStorage.getItem(CART_KEY) || "null");
        return saved?.owner === localStorage.getItem("token") && Array.isArray(saved.items)
            ? saved.items
            : [];
    } catch (error) {
        console.error("Could not read shop cart:", error);
        toast.error("Could not read the saved cart.");
        return [];
    }
};

export const writePainterShopCart = (items) => {
    try {
        sessionStorage.setItem(CART_KEY, JSON.stringify({
            owner: localStorage.getItem("token"),
            items,
        }));
    } catch (error) {
        console.error("Could not save shop cart:", error);
        throw error;
    }
};

