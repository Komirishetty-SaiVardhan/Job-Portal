const HTML_ENTITIES = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};

/**
 * Strips HTML tags and decodes common HTML entities for safe plain-text rendering.
 */
export function stripHtml(input = "") {
  if (typeof input !== "string") return "";
  return input
    .replace(/<[^>]*>/g, " ")
    .replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (match) => HTML_ENTITIES[match] || match)
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Safely coerces an incoming query/input value to a trimmed string (prevents object query injection crashes).
 */
export function toCleanString(value = "") {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Escapes special regex characters to prevent ReDoS/injection in regex queries.
 */
export function escapeRegex(value = "") {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Validates that a URL uses http or https protocol; otherwise returns empty string.
 */
export function sanitizeHttpUrl(url = "") {
  if (typeof url !== "string" || !url.trim()) return "";
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

/**
 * Formats salary ranges safely for UI display.
 */
export function formatSalaryRange(min, max, currency = "INR") {
  const hasMin = typeof min === "number" && !Number.isNaN(min) && min > 0;
  const hasMax = typeof max === "number" && !Number.isNaN(max) && max > 0;
  if (!hasMin && !hasMax) return "Salary not disclosed";

  const fmt = (val) => {
    try {
      return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
        style: "currency",
        currency: currency || "INR",
        maximumFractionDigits: 0,
      }).format(val);
    } catch {
      return `${currency} ${val.toLocaleString()}`;
    }
  };

  if (hasMin && hasMax && min !== max) return `${fmt(min)} - ${fmt(max)}`;
  return fmt(hasMin ? min : max);
}
