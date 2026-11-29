// Contact details as published on gtapexmarketing.com. Plain values only: the build also reads this file
// (sitemap, llms.txt, sharing tags), so it must not use browser code.
export const PHONE = "+91 63016 17216";
export const PHONE_LINK = "+916301617216";
export const EMAIL = "gtapexmarketing@gmail.com";
export const ADDRESS = "Capital Park, Ayyappa Society, VIP Hills, Silicon Valley, Madhapur, Hyderabad, Telangana 500081";
export const HOURS = "Mon–Fri, 9:00–18:00 IST";
export const INSTAGRAM = "https://www.instagram.com/gt_apexmarketing/";
export const LINKEDIN = "https://www.linkedin.com/company/gt-marketing-garage/";
export const YOUTUBE = "https://www.youtube.com/@gtapexmarketing";
export const X_URL = "https://x.com/gtapexmarketing";
export const X_HANDLE = "@gtapexmarketing";
export const SOCIAL_LINKS = [INSTAGRAM, LINKEDIN, YOUTUBE, X_URL];
export const WHATSAPP_LINK = `https://wa.me/${PHONE_LINK.replace("+", "")}`;
export const MAP_LINK = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ADDRESS)}`;

// Who runs the site, for the legal pages. The Consumer Protection (E-Commerce) Rules, 2020 ask for the legal name of
// the business and the name and designation of the Grievance Officer.
// shortcut: fill these in. LEGAL_NAME should be the registered name (for example "GTapex Marketing Private Limited");
// GSTIN and the officer's name are shown only once they are set.
export const LEGAL_NAME = "GTapex Marketing";
export const GSTIN = "";
export const GRIEVANCE_OFFICER = { name: "", designation: "Grievance Officer" };
