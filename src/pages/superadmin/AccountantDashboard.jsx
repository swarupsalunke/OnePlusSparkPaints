import { WalletCards, ReceiptText, Landmark, FileSpreadsheet } from "lucide-react";
import { Link } from "react-router-dom";

const AccountantDashboard = () => {
    const cards = [
        { title: "Finance", value: "Transactions & ledger", icon: WalletCards, path: "/finance-dashboard" },
        { title: "Bank Payments", value: "Payment sheet", icon: Landmark, path: "/bank-payment-sheet" },
        { title: "Daily Cash Report", value: "Cash position", icon: ReceiptText, path: "/daily-cash-report" },
        { title: "Reports", value: "Financial reports", icon: FileSpreadsheet, path: "/reports" },
    ];

    return (
        <div className="accountant-dashboard">
            <h2>Accountant Dashboard</h2>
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

export default AccountantDashboard;
