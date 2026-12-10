import React, { useEffect, useState } from "react";
import {
  Wallet,
  Clock3,
  IndianRupee,
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";
import { toast } from "sonner";
import { API_BASE_URL } from "../../config/api";
import "../../css/painter/PainterRewardWallet.css";

const PainterRewardWallet = () => {
  const [wallet, setWallet] = useState({
    currentPoints: 0,
    currentCashBalance: 0,
    lifetimePointsEarned: 0,
    lifetimeCashEarned: 0,
  });

  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchRewardWallet = async () => {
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
          data.message || "Failed to fetch reward wallet"
        );
      }

      setWallet({
        currentPoints: data.summary?.currentPoints || 0,
        currentCashBalance: data.summary?.cashBalance || 0,
        lifetimePointsEarned: data.summary?.lifetimePointsEarned || 0,
        lifetimeCashEarned: data.summary?.lifetimeCashEarned || 0,
      });

      setTransactions(
        Array.isArray(data.ledger)
          ? data.ledger.slice(-10).reverse()
          : []
      );
    } catch (err) {
      console.error("Reward wallet error:", err);
      toast.error(
        err.message || "Failed to load reward wallet"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRewardWallet();
  }, []);

  const formatDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const getTransactionLabel = (transaction) => {
    if (transaction.description) {
      return transaction.description;
    }

    if (transaction.reference && transaction.reference !== "-") {
      return `Reward - ${transaction.reference}`;
    }

    return "Reward Transaction";
  };

  const getStatusClass = (status) => {
    return String(status || "")
      .toLowerCase()
      .replace(/\s+/g, "-");
  };

  if (loading) {
    return (
      <div className="painter-reward-wallet-page">
        <div className="painter-reward-wallet-loading">
          Loading reward wallet...
        </div>
      </div>
    );
  }

  return (
    <div className="painter-reward-wallet-page">
      {/* Header */}
      <div className="painter-reward-wallet-header">
        <div>
          <h1>Reward Wallet</h1>
          <p>
            Manage your points, cash rewards and wallet
            transactions
          </p>
        </div>
      </div>

      {/* Wallet Summary */}
      <div className="painter-reward-wallet-summary">
        <div className="painter-reward-wallet-card">
          <div className="painter-reward-wallet-card-icon">
            <Wallet size={22} />
          </div>

          <div className="painter-reward-wallet-card-content">
            <span>Points Wallet</span>
            <strong>{wallet.currentPoints}</strong>
            <small>Available Points</small>
          </div>
        </div>

        <div className="painter-reward-wallet-card">
          <div className="painter-reward-wallet-card-icon">
            <IndianRupee size={22} />
          </div>

          <div className="painter-reward-wallet-card-content">
            <span>Cash Wallet</span>
            <strong>
              ₹{wallet.currentCashBalance.toLocaleString("en-IN")}
            </strong>
            <small>Available Cash</small>
          </div>
        </div>

        <div className="painter-reward-wallet-card">
          <div className="painter-reward-wallet-card-icon">
            <TrendingUp size={22} />
          </div>

          <div className="painter-reward-wallet-card-content">
            <span>Lifetime Earnings</span>
            <strong>
              {Number(wallet.lifetimePointsEarned).toLocaleString("en-IN")} pts
            </strong>
            <small>
              ₹{Number(wallet.lifetimeCashEarned).toLocaleString("en-IN")} cash earned
            </small>
          </div>
        </div>
      </div>

      {/* Transactions */}
      <div className="painter-reward-wallet-transactions">
        <div className="painter-reward-wallet-section-header">
          <div>
            <h2>Wallet Transactions</h2>
            <p>Recent reward wallet activity</p>
          </div>
        </div>

        {transactions.length === 0 ? (
          <div className="painter-reward-wallet-empty">
            <Wallet size={32} />
            <h3>No transactions found</h3>
            <p>
              Your reward wallet transactions will appear
              here.
            </p>
          </div>
        ) : (
          <div className="painter-reward-wallet-table-wrapper">
            <table className="painter-reward-wallet-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Transaction</th>
                  <th>Points</th>
                  <th>Cash</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {transactions.map((transaction) => {
                  const isCredit =
                    transaction.points > 0 || transaction.cash > 0;
                  const isDebit =
                    transaction.points < 0 || transaction.cash < 0;
                  const iconType = isCredit
                    ? "credit"
                    : isDebit
                    ? "debit"
                    : "pending";

                  return (
                    <tr key={transaction.id}>
                      <td>
                        {formatDate(transaction.date)}
                      </td>

                      <td>
                        <div className="painter-reward-wallet-transaction-info">
                          <div
                            className={`painter-reward-wallet-transaction-icon ${
                              iconType
                            }`}
                          >
                            {isCredit ? (
                              <ArrowDownLeft size={16} />
                            ) : isDebit ? (
                              <ArrowUpRight size={16} />
                            ) : (
                              <Clock3 size={16} />
                            )}
                          </div>

                          <div>
                            <strong>
                              {getTransactionLabel(
                                transaction
                              )}
                            </strong>

                            {transaction.reference && transaction.reference !== "-" && (
                              <span>
                                Ref: {transaction.reference}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td>
                        <span
                          className={
                            transaction.points > 0
                              ? "painter-reward-wallet-credit"
                              : transaction.points < 0
                              ? "painter-reward-wallet-debit"
                              : ""
                          }
                        >
                          {transaction.points > 0
                            ? `+${transaction.points}`
                            : transaction.points < 0
                            ? transaction.points
                            : "-"}
                        </span>
                      </td>

                      <td>
                        {transaction.cash > 0
                          ? `+₹${Number(transaction.cash).toLocaleString("en-IN")}`
                          : transaction.cash < 0
                          ? `-₹${Math.abs(Number(transaction.cash)).toLocaleString("en-IN")}`
                          : "-"}
                      </td>

                      <td>
                        <span
                          className={`painter-reward-wallet-status ${getStatusClass(
                            transaction.status
                          )}`}
                        >
                          {transaction.status || "-"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default PainterRewardWallet;
