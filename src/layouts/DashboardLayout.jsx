import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import { Navigate, useLocation } from "react-router-dom";

import "../css/superadmin/DashboardLayout.css";

const DashboardLayout = ({ children }) => {
  const location = useLocation();
  let user = {};
  try {
    user = JSON.parse(localStorage.getItem("user") || "{}") || {};
  } catch (error) {
    console.error("Could not read dashboard user:", error);
  }

  const isStoreManager = ["STORE_OWNER", "STORE_MANAGER", "MANAGER", "FRANCHISE_MANAGER"].includes(
    String(user.role || "").toUpperCase()
  );
  const allowedStoreManagerPaths = [
    "/dashboard",
    "/store-management",
    "/daily-cash-report",
    "/document-management",
    "/feedback-management",
    "/follow-up-management",
    "/painter-crm",
    "/social-media-activities",
    "/notifications",
    "/internal-communication",
  ];

  const isStoreManagementOperation = /^\/daily-cash-report\/[^/]+\/operations$/.test(
    location.pathname
  );
  const isStoreSparkClubPath = location.pathname.startsWith(
    "/store-management/spark-club/"
  );
  if (
    isStoreManager &&
    !allowedStoreManagerPaths.includes(location.pathname) &&
    !isStoreSparkClubPath &&
    !isStoreManagementOperation
  ) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="dashboard">

      {/* CONSTANT SIDEBAR */}
      <Sidebar />

      {/* RIGHT SIDE */}
      <main className="dashboard-main">

        {/* CONSTANT NAVBAR */}
        <Navbar />

        {/* PAGE CONTENT */}
        <section className="dashboard-content">
          {children}
        </section>

      </main>

    </div>
  );
};

export default DashboardLayout;