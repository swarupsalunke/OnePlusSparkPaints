export const localDateKey = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const getFollowUpDueDate = (item) =>
    item.status === "Rescheduled" && item.nextFollowUpDate
        ? item.nextFollowUpDate
        : item.followUpDate;
