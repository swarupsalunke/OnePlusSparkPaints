import { test } from "node:test";
import assert from "node:assert/strict";
import { getFollowUpDueDate, localDateKey } from "../src/utils/followUpDates.js";

test("rescheduled follow-ups use their next date while retaining the original date", () => {
  const item = { status: "Rescheduled", followUpDate: "2026-03-01", nextFollowUpDate: "2026-03-05" };
  assert.equal(getFollowUpDueDate(item), "2026-03-05");
  assert.equal(item.followUpDate, "2026-03-01");
  assert.equal(getFollowUpDueDate({ ...item, status: "Pending" }), "2026-03-01");
  assert.equal(getFollowUpDueDate({ ...item, nextFollowUpDate: "" }), "2026-03-01");
});

test("today's date key is derived from local calendar fields", () => {
  assert.equal(localDateKey(new Date(2026, 0, 9, 23, 30)), "2026-01-09");
});
