import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { API_BASE_URL } from "../../config/api";
import "../../css/painter/PainterWalletLedger.css";

const PainterWalletLedger = () => {
  const [summary, setSummary] = useState({
    currentPoints: 0,
    cashBalance: 0,
    lifetimeEarned: 0,
    redeemed: 0,
  });

  const [ledger, setLedger] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchWalletLedger = async () => {
    try {
      setLoading(true);

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_BASE_URL}/api/painter/wallet-ledger`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Failed to fetch wallet ledger"
        );
      }

      setSummary(
        data.summary || {
          currentPoints: 0,
          cashBalance: 0,
          lifetimeEarned: 0,
          redeemed: 0,
        }
      );

      setLedger(data.ledger || []);
    } catch (err) {
      console.error("Wallet ledger error:", err);
      toast.error(
        err.message || "Failed to fetch wallet ledger"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWalletLedger();
  }, []);

  const formatDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="painter-wallet-ledger-page">
      <div className="painter-wallet-ledger-header">
        <div>
          <h1>Wallet Ledger</h1>
          <p>Oneplus Spark PAINTS • Painter experience</p>
        </div>
      </div>

      {loading ? (
        <div className="painter-wallet-ledger-state">
          Loading wallet ledger...
        </div>
      ) : (
        <>
          <div className="painter-wallet-ledger-summary">
            <div className="painter-wallet-ledger-summary-card">
              <span>Current Points</span>
              <strong>{summary.currentPoints}</strong>
            </div>

            <div className="painter-wallet-ledger-summary-card">
              <span>Cash Balance</span>
              <strong>₹{summary.cashBalance}</strong>
            </div>

            <div className="painter-wallet-ledger-summary-card">
              <span>Lifetime Earned</span>
              <strong>{Number(summary.lifetimePointsEarned || 0).toLocaleString("en-IN")} pts</strong>
              <small>₹{Number(summary.lifetimeCashEarned || 0).toLocaleString("en-IN")} cash</small>
            </div>

            <div className="painter-wallet-ledger-summary-card">
              <span>Redeemed</span>
              <strong>{Number(summary.redeemedPoints || 0).toLocaleString("en-IN")} pts</strong>
              <small>₹{Number(summary.redeemedCash || 0).toLocaleString("en-IN")} cash</small>
            </div>
          </div>

          <div className="painter-wallet-ledger-card">
            <div className="painter-wallet-ledger-card-header">
              <div>
                <h2>Wallet Ledger</h2>
                <p>Track your points and cash transactions</p>
              </div>
            </div>

            {ledger.length === 0 ? (
              <div className="painter-wallet-ledger-state">
                No wallet transactions available.
              </div>
            ) : (
              <div className="painter-wallet-ledger-table-wrapper">
                <table className="painter-wallet-ledger-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Description</th>
                      <th>Points</th>
                      <th>Cash</th>
                      <th>Points Balance</th>
                      <th>Cash Balance</th>
                    </tr>
                  </thead>

                  <tbody>
                    {ledger.map((item) => (
                      <tr key={item.id}>
                        <td>{formatDate(item.date)}</td>

                        <td>{item.description || "-"}</td>

                        <td
                          className={
                            item.points > 0
                              ? "painter-wallet-ledger-positive"
                              : item.points < 0
                              ? "painter-wallet-ledger-negative"
                              : ""
                          }
                        >
                          {item.points > 0
                            ? `+${item.points}`
                            : item.points || "-"}
                        </td>

                        <td
                          className={
                            item.cash > 0
                              ? "painter-wallet-ledger-positive"
                              : item.cash < 0
                              ? "painter-wallet-ledger-negative"
                              : ""
                          }
                        >
                          {item.cash > 0
                            ? `+₹${item.cash}`
                            : item.cash < 0
                            ? `-₹${Math.abs(item.cash)}`
                            : "-"}
                        </td>

                        <td>{Number(item.pointsBalance || 0).toLocaleString("en-IN")}</td>

                        <td>₹{Number(item.cashBalance || 0).toLocaleString("en-IN")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default PainterWalletLedger;