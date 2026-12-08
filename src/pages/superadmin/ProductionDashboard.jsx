import { Factory, PackageCheck, Boxes, Truck } from "lucide-react";
import { Link } from "react-router-dom";

const ProductionDashboard = () => {
    const cards = [
        { title: "Manufacturing Batches", value: "Open batches", icon: Factory, path: "/manufacturing-batch-management" },
        { title: "Inventory", value: "Stock & movements", icon: Boxes, path: "/inventory-management" },
        { title: "Inbound Material", value: "Receipts & GRN", icon: PackageCheck, path: "/inbound-material-management" },
        { title: "Dispatch", value: "Fulfillment status", icon: Truck, path: "/dispatch-management" },
    ];

    return (
        <div className="production-dashboard">
            <h2>Production Manager Dashboard</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, marginTop: 20 }}>
                {cards.map(({ title, value, icon: Icon, path }) => (
                    <Link key={path} to={path} style={{ textDecoration: "none", color: "inherit", background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, padding: 20 }}>
                        <Icon size={24} />
                        <h3>{title}</h3>
                        <p>{value}</p>
                    </Link>
                ))}
            </div>
        </div>
    );
};

export default ProductionDashboard;
