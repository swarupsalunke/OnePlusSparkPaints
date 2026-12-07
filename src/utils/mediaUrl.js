import { API_BASE_URL } from "../config/api";

export const getMediaUrl = (mediaPath, baseUrl = API_BASE_URL) => {
  if (typeof mediaPath !== "string" || !mediaPath.trim()) {
    return "";
  }

  const normalizedPath = mediaPath.trim();
  if (
    /^[a-z][a-z\d+.-]*:/i.test(normalizedPath) ||
    normalizedPath.startsWith("//")
  ) {
    return normalizedPath;
  }

  return `${baseUrl.replace(/\/+$/, "")}/${normalizedPath.replace(/^\/+/, "")}`;
};
