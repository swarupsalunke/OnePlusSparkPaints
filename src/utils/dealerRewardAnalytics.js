export const getDealerRewardAnalytics = (transactions, now = new Date()) => {
    const credits = transactions.filter((transaction) =>
        ["ADD", "APPROVE", "RELEASE"].includes(transaction.transactionType)
    );
    const posted = credits.filter((transaction) =>
        ["COMPLETED", "RELEASED"].includes(transaction.status)
    );
    const pending = credits.filter((transaction) =>
        ["PENDING", "APPROVED"].includes(transaction.status)
    );
    const sum = (items, type) => items
        .filter((item) => item.rewardType === type)
        .reduce((total, item) => total + Number(
            type === "POINTS" ? item.points || 0 : item.cashAmount || 0
        ), 0);
    const monthly = posted.filter((transaction) => {
        const date = new Date(transaction.createdAt);
        return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
    });

    return {
        pendingPoints: sum(pending, "POINTS"),
        pendingCash: sum(pending, "CASH"),
        totalPoints: sum(posted, "POINTS"),
        totalCash: sum(posted, "CASH"),
        monthlyPoints: sum(monthly, "POINTS"),
        monthlyCash: sum(monthly, "CASH"),
        lastReward: posted[0] || null,
    };
};
