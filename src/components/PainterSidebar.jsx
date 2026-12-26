import React from "react";
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  FileText,
  Gift,
  HelpCircle,
  Home,
  MessageSquare,
  Package,
  QrCode,
  Share2,
  ShoppingBag,
  Star,
  Target,
  Trophy,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { useLocation } from "react-router-dom";
import "../css/painter/PainterSidebar.css";

const menuItems = [
  {
    label: "Dashboard",
    icon: Home,
    path: "/painter/dashboard",
    activePaths: ["/painter/monthly-reward-summary"],
  },
  {
    label: "QR / Barcode Scanner",
    icon: QrCode,
    path: "/painter/barcode-scanner",
    activePaths: [
      "/painter/quick-scan",
      "/painter/manual-code-entry",
      "/painter/scan-result",
      "/painter/invalid-qr",
      "/painter/duplicate-qr",
      "/painter/product-verification",
      "/painter/scan-history",
    ],
  },
  {
    label: "My Rewards",
    icon: Gift,
    path: "/painter/reward-dashboard",
    activePaths: [
      "/painter/quick-rewards",
      "/painter/reward-wallet",
      "/painter/reward-ledger",
      "/painter/reward-transaction-history",
      "/painter/reward-analytics",
      "/painter/scheme-performance",
    ],
  },
  {
    label: "Reward Redemption",
    icon: Award,
    path: "/painter/redemption-dashboard",
    activePaths: [
      "/painter/redeem-rewards",
      "/painter/redemption-request",
      "/painter/redemption-history",
      "/painter/redemption-status",
    ],
  },
  {
    label: "Loyalty Tier",
    icon: Trophy,
    path: "/painter/loyalty-dashboard",
    activePaths: ["/painter/tier-progress", "/painter/tier-benefits"],
  },
  // {
  //   label: "Schemes",
  //   icon: Target,
  //   path: "/painter/scheme-listing",
  //   activePaths: [
  //     "/painter/scheme-details",
  //     "/painter/scheme-claims",
  //     "/painter/scheme-pdf-preview",
  //   ],
  // },
  // {
  //   label: "Offers",
  //   icon: Star,
  //   path: "/painter/offers-listing",
  //   activePaths: ["/painter/offer-details"],
  // },
  {
    label: "Notifications",
    icon: Bell,
    path: "/painter/notification-listing",
    activePaths: [
      "/painter/notification-details",
      "/painter/notifications",
    ],
  },
  {
    label: "Refer & Earn",
    icon: UserPlus,
    path: "/painter/referral-dashboard",
    activePaths: [
      "/painter/share-referral",
      "/painter/referral-history",
      "/painter/referral-status",
    ],
  },
  {
    label: "Download Centre",
    icon: FileText,
    path: "/painter/download-category-listing",
    activePaths: [
      "/painter/download-product-listing",
      "/painter/download-product-details",
      "/painter/download-product-images",
      "/painter/download-document-preview",
    ],
  },
  {
    label: "Product Catalogue",
    icon: Package,
    path: "/painter/shop-product-listing",
    activePaths: ["/painter/shop-product-details"],
  },
  {
    label: "Shop",
    icon: ShoppingBag,
    path: "/painter/shop",
    activePaths: [
      "/painter/quick-shop",
      "/painter/shop-cart",
      "/painter/shop-submit-enquiry",
      "/painter/shop-enquiry-history",
      "/painter/shop-enquiry-details",
    ],
  },
  {
    label: "Voice of the Painter",
    icon: MessageSquare,
    path: "/painter/voice-of-painter",
    activePaths: [
      "/painter/voice-of-painter/upload-video",
      "/painter/voice-of-painter/upload-images",
      "/painter/voice-of-painter/submit-feedback",
      "/painter/voice-of-painter/complaint",
      "/painter/voice-of-painter/submission-history",
    ],
  },
  {
    label: "Lead Management",
    icon: BookOpen,
    path: "/painter/leads",
    activePaths: [
      "/painter/lead-details",
      "/painter/customer-details",
      "/painter/lead-status",
      "/painter/follow-up-notes",
    ],
  },
  {
    label: "QR / Reward History",
    icon: QrCode,
    path: "/painter/scan-history",
    activePaths: ["/painter/reward-history", "/painter/wallet-ledger"],
  },
  {
    label: "Purchase & Reward Analytics",
    icon: BarChart3,
    path: "/painter/analytics/performance-dashboard",
    activePaths: [
      "/painter/analytics/monthly-performance",
      "/painter/analytics/milestone-progress",
      "/painter/analytics/leaderboard",
    ],
  },
  {
    label: "Contact Support",
    icon: HelpCircle,
    path: "/painter/contact-us",
    activePaths: ["/painter/whatsapp-support", "/painter/email-support"],
  },
  {
    label: "Complaint Management",
    icon: MessageSquare,
    path: "/painter/complaints",
    activePaths: [
      "/painter/raise-complaint",
      "/painter/complaint-details",
      "/painter/complaint-history",
    ],
  },
  {
    label: "Profile Management",
    icon: User,
    path: "/painter/profile",
    activePaths: ["/painter/profile/change-password"],
  },
  {
    label: "Share Painter Profile",
    icon: Share2,
    path: "/painter/profile/share",
    activePaths: ["/painter/profile/preview"],
  },
];

const PainterSidebar = ({ isOpen, onClose }) => {
  const location = useLocation();

  const handleNavigation = (path) => {
    if (window.innerWidth <= 768) {
      onClose?.();
    }

    window.location.href = path;
  };

  return (
    <>
      {isOpen && (
        <div className="painter-sidebar-overlay" onClick={onClose} />
      )}

      <aside
        className={`painter-sidebar ${isOpen ? "painter-sidebar-open" : ""}`}
      >
        <div className="painter-sidebar-header">
          <div>
            <h2>Painter Portal</h2>
            <span>OnePlus Spark</span>
          </div>

          <button
            type="button"
            className="painter-sidebar-close-btn"
            onClick={onClose}
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="painter-sidebar-menu" aria-label="Painter navigation">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive =
            location.pathname === item.path ||
            (item.activePaths || []).some(
              (path) =>
                location.pathname === path ||
                location.pathname.startsWith(`${path}/`),
            );

            return (
              <button
                key={item.path}
                type="button"
                className={`painter-sidebar-item ${
                  isActive ? "painter-sidebar-main-active" : ""
                }`}
                onClick={() => handleNavigation(item.path)}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="painter-sidebar-footer">
          <button
            type="button"
            className="painter-sidebar-collapse-btn"
            onClick={onClose}
          >
            <span>
              Need Help
              <br />
              WhatsApp Support
            </span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default PainterSidebar;
