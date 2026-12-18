const STORAGE_KEY = "recovery_due_alert_seen";

export const getRecoveryAlertFingerprint = (items = []) =>
  JSON.stringify([...items]
    .sort((first, second) => {
      const firstKey = `${first.customerId || ""}:${first.storeId || ""}:${first.invoiceId || ""}:${first.customerName || ""}`;
      const secondKey = `${second.customerId || ""}:${second.storeId || ""}:${second.invoiceId || ""}:${second.customerName || ""}`;
      return firstKey.localeCompare(secondKey);
    })
    .map((item) => [
      item.customerId || "",
      item.storeId || "",
      item.invoiceId || "",
      item.customerName || "",
      Number(item.outstandingAmount) || 0,
    ]));

export const isRecoveryAlertSeen = (items = []) => {
  if (!items.length) return true;
  const fingerprint = getRecoveryAlertFingerprint(items);
  try {
    const seen = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(seen) && seen.includes(fingerprint);
  } catch {
    return false;
  }
};

export const markRecoveryAlertSeen = (items = []) => {
  if (!items.length) return;
  const fingerprint = getRecoveryAlertFingerprint(items);
  try {
    const seen = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    const nextSeen = Array.isArray(seen) ? seen.filter((item) => item !== fingerprint) : [];
    nextSeen.push(fingerprint);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSeen.slice(-100)));
  } catch {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([fingerprint]));
  }
};
