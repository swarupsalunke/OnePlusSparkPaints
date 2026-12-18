import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import "../../css/painter/PainterEmailSupport.css";

const API_BASE_URL = import.meta.env.VITE_API_URL || "";

const PainterEmailSupport = () => {
  const [requests, setRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [formData, setFormData] = useState({
    subject: "",
    email: "",
    message: "",
  });

  const [loading, setLoading] = useState(false);

  const fetchRequests = useCallback(async () => {
    try {
      setRequestsLoading(true);
      const response = await fetch(`${API_BASE_URL}/api/painter/support/email`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
        },
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to fetch support requests");
      }
      setRequests(result.requests || []);
    } catch (error) {
      console.error("Painter support request history error:", error);
      toast.error(error.message || "Failed to load support request history");
    } finally {
      setRequestsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);

      const response = await fetch(
        `${API_BASE_URL}/api/painter/support/email`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
          },
          body: JSON.stringify(formData),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to submit support request");
      }

      toast.success("Support request submitted successfully.");
      await fetchRequests();

      setFormData({
        subject: "",
        email: "",
        message: "",
      });
    } catch (error) {
      console.error("Email Support Error:", error);
      toast.error(error.message || "Failed to submit support request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="painter-email-support-page">
      <div className="painter-email-support-header">
        <h1>Email Support</h1>
        <p>Oneplus Spark PAINTS • Painter experience</p>
      </div>

      <div className="painter-email-support-card">
        <h2>Email Support</h2>

        <form
          className="painter-email-support-form"
          onSubmit={handleSubmit}
        >
          <div className="painter-email-support-field">
            <label htmlFor="subject">Subject *</label>
            <input
              id="subject"
              type="text"
              name="subject"
              value={formData.subject}
              onChange={handleChange}
              required
            />
          </div>

          <div className="painter-email-support-field">
            <label htmlFor="email">Email *</label>
            <input
              id="email"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="painter-email-support-field">
            <label htmlFor="message">Message *</label>
            <textarea
              id="message"
              name="message"
              value={formData.message}
              onChange={handleChange}
              required
            />
          </div>

          <div className="painter-email-support-submit">
            <button type="submit" disabled={loading}>
              {loading ? "Sending..." : "Send Email"}
            </button>
          </div>
        </form>
      </div>

      <div className="painter-email-support-history">
        <h2>My Support Requests</h2>
        {requestsLoading ? (
          <p>Loading your support requests...</p>
        ) : requests.length ? (
          requests.map((request) => (
            <article className="painter-email-support-request" key={request._id}>
              <div>
                <strong>{request.subject}</strong>
                <time dateTime={request.createdAt}>
                  {new Date(request.createdAt).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </time>
              </div>
              <p>{request.message}</p>
            </article>
          ))
        ) : (
          <p>No support requests submitted yet.</p>
        )}
      </div>
    </div>
  );
};

export default PainterEmailSupport;