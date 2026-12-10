import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Coins, Wallet, Clock, Gift, History } from "lucide-react";
import { getDealerRewardAnalytics } from "../../utils/dealerRewardAnalytics";
import "../../css/dealer/DealerRewardWallet.css";


const API_BASE_URL = import.meta.env.VITE_API_URL || "";

const DealerRewardWallet = () => {
    const navigate = useNavigate();

    const [wallet, setWallet] = useState(null);
    const [transactions, setTransactions] = useState(null);
    const [loading, setLoading] = useState(true);
    const [errors, setErrors] = useState([]);
    const [showAllTransactions, setShowAllTransactions] = useState(false);

    useEffect(() => {
        const fetchData = async () => {
            const token = localStorage.getItem("token");
            const fetchSection = async (path) => {
                const response = await fetch(`${API_BASE_URL}${path}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const data = await response.json();
                if (!response.ok || !data.success) {
                    throw new Error(data.message || `Request failed (${response.status})`);
                }
                return data;
            };

            const [walletResult, transactionsResult] = await Promise.allSettled([
                fetchSection("/api/dealer/reward-wallet"),
                fetchSection("/api/dealer/reward-wallet/transactions"),
            ]);
            const failures = [];
            if (walletResult.status === "fulfilled") {
                setWallet(walletResult.value.wallet);
            } else {
                console.error("Reward wallet error:", walletResult.reason);
                failures.push(`Wallet: ${walletResult.reason.message}`);
            }
            if (transactionsResult.status === "fulfilled") {
                setTransactions(transactionsResult.value.transactions);
            } else {
                console.error("Reward transactions error:", transactionsResult.reason);
                failures.push(`Transactions: ${transactionsResult.reason.message}`);
            }
            setErrors(failures);
            setLoading(false);
        };
        fetchData();
    }, []);

    const analytics = transactions ? getDealerRewardAnalytics(transactions) : null;
    const lastReward = analytics?.lastReward;

    if (loading) {
        return (
            <div className="dealer-reward-wallet-page">
                <div className="dealer-reward-wallet-loading">
                    Loading reward wallet...
                </div>
            </div>
        );
    }

    return (
        <div className="dealer-reward-wallet-page">
            <div className="dealer-reward-wallet-header">
                <div className="dealer-reward-wallet-header-left">
                    

                    <div>
                        <h1>Reward Wallet</h1>
                        <p>View your available rewards and reward activity</p>
                    </div>
                </div>

                <button
                    type="button"
                    className="dealer-reward-wallet-redeem-btn"
                    onClick={() => navigate("/dealer/reward-redemption")}
                    disabled={!wallet}
                >
                    Redeem Reward
                    <ArrowRight size={18} />
                </button>
            </div>

            {errors.length > 0 && (
                <div className="dealer-reward-wallet-error" role="alert">
                    {errors.join(" | ")}
                </div>
            )}

            <div className="dealer-reward-wallet-cards">
                <div className="dealer-reward-wallet-card">
                    <div className="dealer-reward-wallet-card-icon">
                        <Coins size={22} />
                    </div>
                    <div>
                        <span>Available Reward Points</span>
                        <strong>{wallet ? wallet.currentPoints : "—"}</strong>
                    </div>
                </div>

                <div className="dealer-reward-wallet-card">
                    <div className="dealer-reward-wallet-card-icon">
                        <Wallet size={22} />
                    </div>
                    <div>
                        <span>Available Cash Rewards</span>
                        <strong>{wallet ? `₹${wallet.currentCashBalance}` : "—"}</strong>
                    </div>
                </div>

                <div className="dealer-reward-wallet-card">
                    <div className="dealer-reward-wallet-card-icon">
                        <Clock size={22} />
                    </div>
                    <div>
                        <span>Pending Points</span>
                        <strong>{analytics ? analytics.pendingPoints : "—"}</strong>
                    </div>
                </div>

                <div className="dealer-reward-wallet-card">
                    <div className="dealer-reward-wallet-card-icon">
                        <Gift size={22} />
                    </div>
                    <div>
                        <span>Pending Cash Rewards</span>
                        <strong>{analytics ? `₹${analytics.pendingCash}` : "—"}</strong>
                    </div>
                </div>

                <div className="dealer-reward-wallet-card">
                    <div className="dealer-reward-wallet-card-icon">
                        <Gift size={22} />
                    </div>
                    <div>
                        <span>Redeemed Cash Rewards</span>
                        <strong>{wallet ? `₹${wallet.redeemedAmount}` : "—"}</strong>
                    </div>
                </div>
            </div>

            <div className="dealer-reward-wallet-analytics">
                <div className="dealer-reward-wallet-section">
                    <div className="dealer-reward-wallet-section-title">
                        <h2>Reward Analytics</h2>
                    </div>

                    <div className="dealer-reward-wallet-analytics-grid">
                        <div>
                            <span>Total Points Earned</span>
                            <strong>{analytics ? analytics.totalPoints : "—"}</strong>
                        </div>

                        <div>
                            <span>Total Cash Earned</span>
                            <strong>{analytics ? `₹${analytics.totalCash}` : "—"}</strong>
                        </div>

                        <div>
                            <span>Points Earned (Recorded This Month)</span>
                            <strong>{analytics ? analytics.monthlyPoints : "—"}</strong>
                        </div>

                        <div>
                            <span>Cash Earned (Recorded This Month)</span>
                            <strong>{analytics ? `₹${analytics.monthlyCash}` : "—"}</strong>
                        </div>

                        <div>
                            <span>Last Reward</span>
                            <strong>
                                {!analytics ? "—" : lastReward
                                    ? `${lastReward.rewardType === "POINTS"
                                        ? `${lastReward.points} Points`
                                        : `₹${lastReward.cashAmount}`}`
                                    : "No Reward"}
                            </strong>
                        </div>
                    </div>
                </div>

                <div className="dealer-reward-wallet-section">
                    <div className="dealer-reward-wallet-section-title">
                        <h2>Reward Transaction History</h2>

                        <button
                            type="button"
                            onClick={() => navigate("/dealer/reward-redemption-history")}
                        >
                            <History size={17} />
                            Redemption History
                        </button>
                    </div>

                    {!transactions ? (
                        <div className="dealer-reward-wallet-empty">
                            Reward transactions unavailable.
                        </div>
                    ) : transactions.length === 0 ? (
                        <div className="dealer-reward-wallet-empty">
                            No reward transactions found.
                        </div>
                    ) : (
                        <div className="dealer-reward-wallet-table-wrapper">
                            <table className="dealer-reward-wallet-table">
                                <thead>
                                    <tr>
                                        <th>Date</th>
                                        <th>Type</th>
                                        <th>Transaction</th>
                                        <th>Reward</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {(showAllTransactions ? transactions : transactions.slice(0, 5)).map((transaction) => (
                                        <tr key={transaction._id}>
                                            <td>
                                                {new Date(transaction.createdAt).toLocaleDateString()}
                                            </td>

                                            <td>{transaction.rewardType}</td>

                                            <td>{transaction.transactionType}</td>

                                            <td>
                                                {transaction.rewardType === "POINTS"
                                                    ? `${transaction.points} Points`
                                                    : `₹${transaction.cashAmount}`}
                                            </td>

                                            <td>
                                                <span
                                                    className={`dealer-reward-wallet-status dealer-reward-wallet-status-${transaction.status?.toLowerCase() || ""}`}
                                                >
                                                    {transaction.status}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    {transactions?.length > 5 && (
                        <div className="dealer-reward-wallet-history-actions">
                            <button type="button" onClick={() => setShowAllTransactions(!showAllTransactions)}>
                                {showAllTransactions ? "Show Recent" : "View All Transactions"}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default DealerRewardWallet;