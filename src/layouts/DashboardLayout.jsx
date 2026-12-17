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

  const isStoreManager = ["STORE_MANAGER", "MANAGER"].includes(
    String(user.role || "").toUpperCase()
  );
  const allowedStoreManagerPaths = [
    "/dashboard",
    "/store-management",
    "/daily-cash-report",
    "/document-management",
    "/feedback-management",
    "/follow-up-management",
    "/social-media-activities",
    "/notification-management",
    "/internal-communication",
  ];

  const isStoreManagementOperation = /^\/daily-cash-report\/[^/]+\/operations$/.test(
    location.pathname
  );
  if (
    isStoreManager &&
    !allowedStoreManagerPaths.includes(location.pathname) &&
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