import React, { useEffect, useState } from "react";
import { Eye, Mail, Phone, RefreshCw, UserRound } from "lucide-react";
import { toast } from "sonner";
import { getMediaUrl } from "../../utils/mediaUrl";
import "../../css/dealer/DealerPainterEnquiries.css";

const API_BASE_URL = import.meta.env.VITE_API_URL || "";

const DealerPainterEnquiries = () => {
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const fetchEnquiries = async () => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_BASE_URL}/api/dealer/painter-enquiries`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Failed to fetch enquiries"
        );
      }

      if (!Array.isArray(data.enquiries)) {
        throw new Error("Invalid enquiries response");
      }
      setEnquiries(data.enquiries);
      setSelectedEnquiry(null);
    } catch (error) {
      console.error("Fetch painter enquiries error:", error);
      setEnquiries([]);
      setError(error.message || "Failed to fetch enquiries");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEnquiries();
  }, []);

  const formatDate = (date) => {
    if (!date) return "N/A";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case "PENDING":
        return "New";

      case "ACCEPTED":
        return "Accepted";

      case "REJECTED":
        return "Rejected";

      case "CONVERTED_TO_ORDER":
        return "Converted";

      default:
        return status || "New";
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!selectedEnquiry?._id) return;
    const enquiryId = selectedEnquiry._id;

    try {
      setUpdatingStatus(true);

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_BASE_URL}/api/dealer/painter-enquiries/${enquiryId}/status`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status: newStatus,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Failed to update enquiry status"
        );
      }

      if (data.enquiry?.status !== newStatus) {
        throw new Error("Invalid status update response");
      }

      setSelectedEnquiry((prev) =>
        prev?._id === enquiryId ? { ...prev, status: data.enquiry.status } : prev
      );

      setEnquiries((prev) =>
        prev.map((item) =>
          item._id === enquiryId
            ? {
                ...item,
                status: data.enquiry.status,
              }
            : item
        )
      );
    } catch (error) {
      console.error(
        "Update enquiry status error:",
        error
      );

      toast.error(
        error.message ||
          "Failed to update enquiry status"
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  const query = search.trim().toLowerCase();
  const filteredEnquiries = enquiries.filter((enquiry) => {
    const matchesSearch = !query || [
      enquiry.painter?.name,
      enquiry.painter?.mobile,
      enquiry.painter?.email,
      ...(enquiry.products || []).map((item) => item.product?.productName),
    ].some((value) => String(value || "").toLowerCase().includes(query));
    return matchesSearch && (!statusFilter || enquiry.status === statusFilter);
  });

  return (
    <div className="dealer-painter-enquiries">
      <div className="dealer-painter-enquiries-header">
        <div>
          <h1>Painter Enquiries</h1>
          <p>View enquiries received from painters.</p>
        </div>
        <button type="button" className="dealer-enquiry-refresh-btn" onClick={fetchEnquiries} disabled={loading || updatingStatus}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <div className="dealer-enquiry-filters">
        <input aria-label="Search enquiries" placeholder="Search painter, contact or product" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select aria-label="Filter enquiries by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          <option value="PENDING">New</option>
          <option value="ACCEPTED">Accepted</option>
          <option value="REJECTED">Rejected</option>
          <option value="CONVERTED_TO_ORDER">Converted</option>
        </select>
      </div>

      {loading ? (
        <div className="dealer-painter-enquiries-empty">
          <p>Loading enquiries...</p>
        </div>
      ) : error ? (
        <div role="alert" className="dealer-painter-enquiries-empty">
          <p>{error}</p>
          <button type="button" className="dealer-enquiry-refresh-btn" onClick={fetchEnquiries}>Try Again</button>
        </div>
      ) : enquiries.length === 0 ? (
        <div className="dealer-painter-enquiries-empty">
          <UserRound size={42} />

          <h3>No Painter Enquiries Found</h3>

          <p>
            No enquiries have been received from painters yet.
          </p>
        </div>
      ) : filteredEnquiries.length === 0 ? (
        <div className="dealer-painter-enquiries-empty"><p>No enquiries match the selected filters.</p></div>
      ) : (
        <div className="dealer-painter-enquiries-table-wrapper">
          <table className="dealer-painter-enquiries-table">
            <thead>
              <tr>
                <th>Painter</th>
                <th>Contact</th>
                <th>Products</th>
                <th>Quantity</th>
                <th>Date</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredEnquiries.map((enquiry) => {
                const totalQuantity = (
                  enquiry.products || []
                ).reduce(
                  (total, item) =>
                    total + Number(item.quantity || 0),
                  0
                );

                return (
                  <tr key={enquiry._id}>
                    <td>
                      <div className="dealer-painter-info">
                        <div className="dealer-painter-image">
                          {enquiry.painter?.profileImage ? (
                            <img
                              src={
                                getMediaUrl(enquiry.painter.profileImage, API_BASE_URL)
                              }
                              alt={
                                enquiry.painter?.name ||
                                "Painter"
                              }
                            />
                          ) : (
                            <UserRound size={20} />
                          )}
                        </div>

                        <div>
                          <strong>
                            {enquiry.painter?.name ||
                              "N/A"}
                          </strong>

                          <span>
                            {enquiry.painter?.city ||
                              "N/A"}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="dealer-contact-info">
                        {enquiry.painter?.mobile && (
                          <span>
                            <Phone size={14} />
                            {enquiry.painter.mobile}
                          </span>
                        )}

                        {enquiry.painter?.email && (
                          <span>
                            <Mail size={14} />
                            {enquiry.painter.email}
                          </span>
                        )}
                      </div>
                    </td>

                    <td>
                      <div className="dealer-product-list">
                        {(enquiry.products || []).map(
                          (item, index) => (
                            <span key={index}>
                              {item.product?.productName ||
                                "Product"}
                            </span>
                          )
                        )}
                      </div>
                    </td>

                    <td>{totalQuantity}</td>

                    <td>
                      {formatDate(enquiry.createdAt)}
                    </td>

                    <td>
                      <span
                        className={`dealer-enquiry-status status-${enquiry.status?.toLowerCase()}`}
                      >
                        {getStatusLabel(
                          enquiry.status
                        )}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="dealer-view-enquiry-btn"
                        onClick={() =>
                          setSelectedEnquiry(enquiry)
                        }
                      >
                        <Eye size={16} />
                        View Details
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selectedEnquiry && (
        <div
          className="dealer-enquiry-modal-overlay"
          onClick={() =>
            setSelectedEnquiry(null)
          }
          onKeyDown={(e) => {
            if (e.key === "Escape") setSelectedEnquiry(null);
          }}
        >
          <div
            className="dealer-enquiry-modal"
            role="dialog"
            aria-labelledby="dealer-enquiry-modal-title"
            onClick={(e) =>
              e.stopPropagation()
            }
          >
            <div className="dealer-enquiry-modal-header">
              <div>
                <span>Painter Enquiry</span>

                <h2 id="dealer-enquiry-modal-title">Enquiry Details</h2>
              </div>

              <button
                type="button"
                autoFocus
                aria-label="Close enquiry details"
                onClick={() =>
                  setSelectedEnquiry(null)
                }
              >
                ×
              </button>
            </div>

            <div className="dealer-enquiry-modal-body">
              <div className="dealer-enquiry-painter-profile">
                <div className="dealer-enquiry-profile-image">
                  {selectedEnquiry.painter
                    ?.profileImage ? (
                    <img
                      src={
                        getMediaUrl(selectedEnquiry.painter.profileImage, API_BASE_URL)
                      }
                      alt={
                        selectedEnquiry.painter?.name ||
                        "Painter"
                      }
                    />
                  ) : (
                    <UserRound size={30} />
                  )}
                </div>

                <div>
                  <h3>
                    {selectedEnquiry.painter?.name ||
                      "N/A"}
                  </h3>

                  <p>
                    {selectedEnquiry.painter?.tier ||
                      "Painter"}
                  </p>
                </div>
              </div>

              <div className="dealer-enquiry-details-grid">
                <div>
                  <span>Mobile</span>

                  <strong>
                    {selectedEnquiry.painter?.mobile ||
                      "N/A"}
                  </strong>
                </div>

                <div>
                  <span>Email</span>

                  <strong>
                    {selectedEnquiry.painter?.email ||
                      "N/A"}
                  </strong>
                </div>

                <div>
                  <span>City</span>

                  <strong>
                    {selectedEnquiry.painter?.city ||
                      "N/A"}
                  </strong>
                </div>

                <div>
                  <span>Serviceable Area</span>

                  <strong>
                    {selectedEnquiry.painter
                      ?.serviceableArea || "N/A"}
                  </strong>
                </div>

                <div>
                  <span>Enquiry Date</span>

                  <strong>
                    {formatDate(
                      selectedEnquiry.createdAt
                    )}
                  </strong>
                </div>

                <div>
                  <span>Status</span>

                  <select
                    aria-label="Enquiry status"
                    className="dealer-enquiry-status-select"
                    value={
                      selectedEnquiry.status ||
                      "PENDING"
                    }
                    onChange={(e) =>
                      handleStatusChange(
                        e.target.value
                      )
                    }
                    disabled={updatingStatus}
                  >
                    <option value="PENDING">
                      New
                    </option>

                    <option value="ACCEPTED">
                      Accepted
                    </option>

                    <option value="REJECTED">
                      Rejected
                    </option>

                    <option value="CONVERTED_TO_ORDER">
                      Converted
                    </option>
                  </select>
                </div>
              </div>

              {updatingStatus && (
                <div className="dealer-enquiry-status-updating">
                  Updating status...
                </div>
              )}
              <p>Marking an enquiry as Converted only updates its status; it does not create an order.</p>

              <div className="dealer-enquiry-products">
                <h3>Product Details</h3>

                {(selectedEnquiry.products || []).map(
                  (item, index) => (
                    <div
                      className="dealer-enquiry-product-row"
                      key={index}
                    >
                      <div>
                        <strong>
                          {item.product?.productName ||
                            "Product"}
                        </strong>

                        {item.product?.sku && (
                          <span>
                            SKU: {item.product.sku}
                          </span>
                        )}
                      </div>

                      <strong>
                        Qty: {item.quantity}
                      </strong>
                    </div>
                  )
                )}
              </div>

              {selectedEnquiry.remarks && (
                <div className="dealer-enquiry-remarks">
                  <h3>Remarks</h3>

                  <p>
                    {selectedEnquiry.remarks}
                  </p>
                </div>
              )}
            </div>

            <div className="dealer-enquiry-modal-footer">
              <button
                type="button"
                onClick={() =>
                  setSelectedEnquiry(null)
                }
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DealerPainterEnquiries;