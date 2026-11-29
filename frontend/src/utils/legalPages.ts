/** Every legal page, in the order the footer and the legal pages list them. */
export const LEGAL_PAGES = [
  { to: "/privacy-policy", label: "Privacy policy" },
  { to: "/terms", label: "Terms & conditions" },
  { to: "/refund-policy", label: "Refund terms" },
  { to: "/delivery-policy", label: "Delivery policy" },
  { to: "/cookie-policy", label: "Cookie policy" },
  { to: "/disclaimer", label: "Disclaimer" },
  { to: "/grievance-redressal", label: "Grievance redressal" },
];

/** When the legal pages last changed: shown on each page and used as the sitemap date. Update it with any edit. */
export const LEGAL_UPDATED = "2026-11-30";
export const LEGAL_UPDATED_LABEL = new Date(`${LEGAL_UPDATED}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
