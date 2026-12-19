import React, { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";

import DealerNavbar from "../components/DealerNavbar.jsx";
import DealerSidebar from "../components/DealerSidebar.jsx";
import DealerFooter from "../components/DealerFooter.jsx";

import "../css/dealer/DealerLayout.css";

const API_BASE_URL = import.meta.env.VITE_API_URL || "";

const DealerLayout = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [kycStatus, setKycStatus] = useState(null);
  const [checkingKyc, setCheckingKyc] = useState(true);
  const [kycCheckError, setKycCheckError] = useState("");
  const location = useLocation();
  const kycOnly = kycStatus !== "APPROVED";

  useEffect(() => {
    let active = true;
    const fetchKycStatus = async () => {
      try {
        setCheckingKyc(true);
        setKycCheckError("");
        const response = await fetch(`${API_BASE_URL}/api/dealer/profile/kyc-status`, {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to verify Dealer KYC");
        }
        if (active) setKycStatus(result.kycStatus || "NOT_SUBMITTED");
      } catch (error) {
        if (active) setKycCheckError(error.message || "Unable to verify Dealer KYC");
      } finally {
        if (active) setCheckingKyc(false);
      }
    };
    fetchKycStatus();
    return () => { active = false; };
  }, [location.pathname]);

  if (checkingKyc && location.pathname !== "/dealer/profile") {
    return <div className="dealer-layout-kyc-check">Checking Dealer KYC access...</div>;
  }

  if (kycCheckError && location.pathname !== "/dealer/profile") {
    return <div className="dealer-layout-kyc-check">{kycCheckError}. Please open Profile to resolve this.</div>;
  }

  if (!checkingKyc && !kycCheckError && kycOnly && location.pathname !== "/dealer/profile") {
    return <Navigate to="/dealer/profile" replace />;
  }

  const handleMenuClick = () => {
    setSidebarOpen(false);
  };

  const handleSidebarClose = () => {
    setSidebarOpen(false);
  };

  const getActiveMenu = () => {
    if (location.pathname === "/dealer/dashboard") {
      return "Dashboard";
    }

    if (location.pathname === "/dealer/product-ordering") {
      return "Product Ordering";
    }

    if (location.pathname.startsWith("/dealer/product-ordering/")) {
      return "Product Ordering";
    }

    if (location.pathname === "/dealer/shopping-cart") {
      return "Product Ordering";
    }

    if (location.pathname === "/dealer/order-history") {
      return "Order History & Tracking";
    }

    if (location.pathname.startsWith("/dealer/order-history/")) {
      return "Order History & Tracking";
    }

    if (location.pathname === "/dealer/reward-wallet") {
      return "Rewards & Redemption";
    }

    if (location.pathname === "/dealer/reward-redemption") {
      return "Rewards & Redemption";
    }

    if (location.pathname === "/dealer/reward-redemption-history") {
      return "Rewards & Redemption";
    }

    if (location.pathname.startsWith("/dealer/reward-redemption-history/")) {
      return "Rewards & Redemption";
    }

    if (location.pathname === "/dealer/loyalty-tier") {
      return "Loyalty Tier";
    }

    if (location.pathname === "/dealer/schemes") {
      return "Schemes & Offers";
    }

    if (location.pathname === "/dealer/offers") {
      return "Schemes & Offers";
    }

    if (location.pathname === "/dealer/product-catalogue") {
      return "Product Catalogue";
    }

    if (location.pathname === "/dealer/download-centre") {
      return "Download Center";
    }

    if (location.pathname === "/dealer/painter-enquiries") {
      return "Painter Enquiries";
    }

    if (location.pathname.startsWith("/dealer/spark-club/")) {
      return "Spark Club – My Painters";
    }

    if (location.pathname === "/painter-crm") {
      return "Painter CRM";
    }

    if (location.pathname === "/dealer/payment-outstanding") {
      return "Payment & Outstanding";
    }

    if (location.pathname === "/dealer/purchase-analytics") {
      return "Purchase Analytics";
    }

    if (location.pathname === "/dealer/refer-earn") {
      return "Refer & Earn";
    }

    if (location.pathname === "/dealer/notifications") {
      return "Notification";
    }

    if (location.pathname === "/dealer/complaints") {
      return "Complaint Management";
    }

    if (location.pathname === "/dealer/profile") {
      return "Profile & Support";
    }

    if (location.pathname === "/dealer/contact-support") {
      return "Contact Support";
    }

    return "Dashboard";
  };

  return (
    <div className="dealer-layout">
      <DealerNavbar
        kycOnly={kycOnly}
        onMenuClick={() => setSidebarOpen((prev) => !prev)}
      />

      <DealerSidebar
        activeMenu={getActiveMenu()}
        isOpen={sidebarOpen}
        kycOnly={kycOnly}
        onMenuClick={handleMenuClick}
        onClose={handleSidebarClose}
      />

      <main className="dealer-layout-content">
        {children}
      </main>
      <DealerFooter kycOnly={kycOnly} />
    </div>
  );
};
export default DealerLayout;
