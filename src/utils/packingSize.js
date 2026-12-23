export const formatPackingSize = (value) => {
  const text = String(value ?? "").trim();
  if (!text) return "";

  const match = text.match(
    /^(\d+(?:\.\d+)?)(?:\s*(?:L|LTR|LITRE|LITER))?(?:\s*(?:BUCKET|DRUM|CAN))?$/i
  );
  if (!match) return text;

  const [whole, fraction = ""] = match[1].split(".");
  const normalizedWhole = whole.replace(/^0+(?=\d)/, "");
  const normalizedFraction = fraction.replace(/0+$/, "");
  const number = normalizedFraction
    ? `${normalizedWhole}.${normalizedFraction}`
    : normalizedWhole;

  return `${number} LTR`;
};
