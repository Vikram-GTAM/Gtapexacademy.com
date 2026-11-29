// Search and sharing data for the public pages: titles, descriptions, sharing tags and structured data.
// Plain data and functions with no browser code, so both the app (utils/seo.ts) and the build (vite.config.ts) use
// it. The build writes each public page's HTML with these tags already in it, because WhatsApp, LinkedIn, Facebook
// and X read a shared link's preview without running JavaScript.
import type { CourseCard } from "../types/index.ts";
import { ADDRESS, EMAIL, PHONE_LINK, SOCIAL_LINKS, X_HANDLE } from "../utils/contactInfo.ts";
import { LEGAL_UPDATED } from "../utils/legalPages.ts";

export const SITE_NAME = "GTapex Academy";
export const DEFAULT_IMAGE = { path: "/og-image.png", width: 1200, height: 630, type: "image/png", alt: "GTapex Academy logo on a dark background" };
export const LOGO_PATH = "/icon.png";

export interface PageMeta {
  title: string;
  description?: string;
  /** Pages that shouldn't appear in search results: logins, dashboards, not-found. */
  noindex?: boolean;
  jsonLd?: object;
  /** Picture for shared links; the GTapex Academy card when left out. */
  image?: string | null;
  imageAlt?: string;
}

export interface PublicPage extends PageMeta {
  path: string;
  /** Date the content last changed, for the sitemap (YYYY-MM-DD). */
  lastmod?: string;
  /** One line about the page for llms.txt. */
  summary: string;
  section: "Main" | "Policies";
}

export const HOME_DESCRIPTION = "Placement assistance, online and offline classes, fundamentals of marketing, live case studies, personal entrepreneurship and certifications at GTapex Academy, Hyderabad.";

export const PUBLIC_PAGES: PublicPage[] = [
  { path: "/", section: "Main", title: `${SITE_NAME} | Master Marketing with Online & Offline Classes`, description: HOME_DESCRIPTION,
    summary: "Home page: what the academy teaches, course categories and featured courses." },
  { path: "/courses", section: "Main", title: `Marketing Courses, Online & Offline | ${SITE_NAME}`,
    description: "Browse GTapex Academy's marketing courses: SEO, social media, analytics, video editing, graphic design and more, online or in our Hyderabad classroom.",
    summary: "The full course catalogue with prices, online and classroom options." },
  { path: "/about", section: "Main", title: `About Us | ${SITE_NAME}`,
    description: "Learn how GTapex Academy teaches practical marketing through online and classroom courses, live case studies and certifications.",
    summary: "Who runs the academy, how it teaches and the founders." },
  { path: "/placements", section: "Main", title: `Placement Assistance | ${SITE_NAME}`,
    description: "Resume and portfolio reviews, mock interviews, LinkedIn help and introductions to hiring partners for GTapex Academy students.",
    summary: "Placement support: resume and portfolio reviews, mock interviews and introductions to hiring partners." },
  { path: "/book-demo", section: "Main", title: `Book a Free Demo | ${SITE_NAME}`,
    description: "Book a free, no-commitment demo with GTapex Academy to see the course content and ask about the syllabus and fees.",
    summary: "Form to book a free demo class." },
  { path: "/contact", section: "Main", title: `Contact Us | ${SITE_NAME}`,
    description: "Call, WhatsApp or email GTapex Academy, or visit our office in Madhapur, Hyderabad.",
    summary: "Phone, WhatsApp, email, office address and opening hours." },
  { path: "/privacy-policy", section: "Policies", lastmod: LEGAL_UPDATED, title: `Privacy Policy | ${SITE_NAME}`,
    description: "What personal data GTapex Academy collects, why, who it is shared with, and your rights under India's data protection law.",
    summary: "What personal data is collected and why, who it is shared with, and your rights under the DPDP Act, 2023." },
  { path: "/terms", section: "Policies", lastmod: LEGAL_UPDATED, title: `Terms & Conditions | ${SITE_NAME}`,
    description: "The terms for using the GTapex Academy website and joining our online and classroom courses.",
    summary: "Terms for accounts, courses, payments, certificates and use of the website." },
  { path: "/refund-policy", section: "Policies", lastmod: LEGAL_UPDATED, title: `Refund Terms | ${SITE_NAME}`,
    description: "When you can get your money back from GTapex Academy, and how to ask for it.",
    summary: "Refunds: online courses within 7 days and under 25% completed; classroom courses in full before the first class, 50% within 7 days of it." },
  { path: "/delivery-policy", section: "Policies", lastmod: LEGAL_UPDATED, title: `Delivery Policy | ${SITE_NAME}`,
    description: "How GTapex Academy delivers online courses, classroom seats and certificates after you pay.",
    summary: "How online access, classroom seats and certificates are delivered after payment. Nothing is shipped." },
  { path: "/cookie-policy", section: "Policies", lastmod: LEGAL_UPDATED, title: `Cookie Policy | ${SITE_NAME}`,
    description: "The only cookies GTapex Academy uses are the ones the site needs to work. No tracking or advertising.",
    summary: "Only essential storage and an optional theme preference. No analytics or advertising cookies." },
  { path: "/disclaimer", section: "Policies", lastmod: LEGAL_UPDATED, title: `Disclaimer | ${SITE_NAME}`,
    description: "What GTapex Academy courses, placement assistance and certificates can and cannot promise.",
    summary: "Placement assistance does not guarantee a job; certificates are not degrees." },
  { path: "/grievance-redressal", section: "Policies", lastmod: LEGAL_UPDATED, title: `Grievance Redressal | ${SITE_NAME}`,
    description: "How to raise a complaint with GTapex Academy, who handles it, and how quickly we respond.",
    summary: "How to complain, the Grievance Officer, and response times (48 hours to acknowledge, one month to resolve)." },
];

export const pageByPath = (path: string) => PUBLIC_PAGES.find((p) => p.path === path);

const abs = (site: string, path: string) => (/^https?:\/\//.test(path) ? path : site + path);
const rupees = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const provider = (site: string) => ({ "@type": "EducationalOrganization", "@id": `${site}/#organization`, name: SITE_NAME, url: `${site}/` });

/** The academy itself, for the home page. */
export const homeJsonLd = (site: string) => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      ...provider(site),
      description: HOME_DESCRIPTION,
      logo: abs(site, LOGO_PATH),
      image: abs(site, DEFAULT_IMAGE.path),
      email: EMAIL,
      telephone: PHONE_LINK,
      address: { "@type": "PostalAddress", streetAddress: ADDRESS, addressLocality: "Hyderabad", addressRegion: "Telangana", postalCode: "500081", addressCountry: "IN" },
      sameAs: SOCIAL_LINKS,
    },
    { "@type": "WebSite", "@id": `${site}/#website`, name: SITE_NAME, url: `${site}/`, inLanguage: "en-IN", publisher: { "@id": `${site}/#organization` } },
  ],
});

const isoHours = (seconds: number) => {
  const h = Math.floor(seconds / 3600), m = Math.round((seconds % 3600) / 60);
  return `PT${h ? `${h}H` : ""}${m || !h ? `${m}M` : ""}`;
};

/** A course page: title, sharing picture, and Course plus breadcrumb structured data. */
export function courseMeta(c: CourseCard, site: string): PageMeta {
  const url = `${site}/courses/${c.id}`;
  const offer = (price: number, name: string) => ({
    "@type": "Offer", name, price, priceCurrency: "INR", category: price === 0 ? "Free" : "Paid", url, availability: "https://schema.org/InStock",
  });
  return {
    title: `${c.title} | ${SITE_NAME}`,
    description: c.short_description,
    image: c.thumbnail_url,
    imageAlt: c.title,
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Course",
          "@id": `${url}#course`,
          name: c.title,
          description: c.short_description,
          url,
          provider: provider(site),
          ...(c.thumbnail_url ? { image: abs(site, c.thumbnail_url) } : {}),
          ...(c.category ? { about: c.category } : {}),
          ...(c.difficulty ? { educationalLevel: c.difficulty } : {}),
          offers: [
            ...(c.offline_only ? [] : [offer(c.price, "Online")]),
            ...(c.offline_price != null ? [offer(c.offline_price, "Classroom")] : []),
          ],
          hasCourseInstance: [
            ...(c.offline_only ? [] : [{ "@type": "CourseInstance", courseMode: "online", ...(c.duration_seconds > 0 ? { courseWorkload: isoHours(c.duration_seconds) } : {}) }]),
            ...(c.offline_price != null ? [{
              "@type": "CourseInstance", courseMode: "onsite",
              ...(c.duration_months ? { courseWorkload: `P${c.duration_months}M` } : {}),
              location: { "@type": "Place", name: SITE_NAME, address: ADDRESS },
            }] : []),
          ],
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${site}/` },
            { "@type": "ListItem", position: 2, name: "Courses", item: `${site}/courses` },
            { "@type": "ListItem", position: 3, name: c.title, item: url },
          ],
        },
      ],
    },
  };
}

/** One line per course for llms.txt. */
export function courseSummary(c: CourseCard): string {
  const prices = [
    ...(c.offline_only ? [] : [c.price === 0 ? "free online" : `${rupees(c.price)} online`]),
    ...(c.offline_price != null ? [`${rupees(c.offline_price)} in the Hyderabad classroom`] : []),
  ];
  const length = c.duration_months ? `, ${c.duration_months} month${c.duration_months === 1 ? "" : "s"}` : "";
  return `${c.short_description} (${c.category || "Course"}${length}; ${prices.join(", ")})`;
}

export interface HeadTag { tag: "meta" | "link"; attrs: Record<string, string> }

/** Every search and sharing tag for a page. The app swaps them on each navigation; the build writes them into the HTML. */
export function headTags(meta: PageMeta, site: string, path: string): HeadTag[] {
  const url = site + (path === "/" ? "/" : path);
  const custom = meta.image && meta.image !== DEFAULT_IMAGE.path;
  const image = abs(site, custom ? meta.image! : DEFAULT_IMAGE.path);
  const alt = custom ? meta.imageAlt ?? meta.title : DEFAULT_IMAGE.alt;
  const m = (name: string, content: string): HeadTag => ({ tag: "meta", attrs: { name, content } });
  const p = (property: string, content: string): HeadTag => ({ tag: "meta", attrs: { property, content } });
  return [
    ...(meta.description ? [m("description", meta.description)] : []),
    ...(meta.noindex ? [m("robots", "noindex")] : [{ tag: "link" as const, attrs: { rel: "canonical", href: url } }]),
    p("og:type", "website"),
    p("og:site_name", SITE_NAME),
    p("og:locale", "en_IN"),
    p("og:title", meta.title),
    ...(meta.description ? [p("og:description", meta.description)] : []),
    p("og:url", url),
    p("og:image", image),
    ...(custom ? [] : [p("og:image:type", DEFAULT_IMAGE.type), p("og:image:width", String(DEFAULT_IMAGE.width)), p("og:image:height", String(DEFAULT_IMAGE.height))]),
    p("og:image:alt", alt),
    m("twitter:card", "summary_large_image"),
    m("twitter:site", X_HANDLE),
    m("twitter:title", meta.title),
    ...(meta.description ? [m("twitter:description", meta.description)] : []),
    m("twitter:image", image),
    m("twitter:image:alt", alt),
  ];
}
