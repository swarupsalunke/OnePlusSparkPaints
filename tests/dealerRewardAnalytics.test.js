import test from "node:test";
import assert from "node:assert/strict";
import { getDealerRewardAnalytics } from "../src/utils/dealerRewardAnalytics.js";

test("reward analytics separates units and only counts posted credits as earned", () => {
    const now = new Date(2026, 5, 15);
    const transactions = [
        { rewardType: "POINTS", transactionType: "DEDUCT", status: "COMPLETED", points: 3, createdAt: now },
        { rewardType: "CASH", transactionType: "ADD", status: "PENDING", cashAmount: 7, createdAt: now },
        { rewardType: "POINTS", transactionType: "ADD", status: "APPROVED", points: 20, createdAt: now },
        { rewardType: "POINTS", transactionType: "ADD", status: "REVERSED", points: 50, createdAt: now },
        { rewardType: "POINTS", transactionType: "ADD", status: "COMPLETED", points: 10, createdAt: now },
        { rewardType: "CASH", transactionType: "ADD", status: "RELEASED", cashAmount: 8, createdAt: new Date(2026, 4, 1) },
    ];
    const result = getDealerRewardAnalytics(transactions, now);
    assert.deepEqual({
        pendingPoints: result.pendingPoints,
        pendingCash: result.pendingCash,
        totalPoints: result.totalPoints,
        totalCash: result.totalCash,
        monthlyPoints: result.monthlyPoints,
        monthlyCash: result.monthlyCash,
        lastReward: result.lastReward.points,
    }, {
        pendingPoints: 20,
        pendingCash: 7,
        totalPoints: 10,
        totalCash: 8,
        monthlyPoints: 10,
        monthlyCash: 0,
        lastReward: 10,
    });
});
