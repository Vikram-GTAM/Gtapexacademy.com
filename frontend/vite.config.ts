import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { courseMeta, courseSummary, headTags, homeJsonLd, PUBLIC_PAGES, SITE_NAME, type PageMeta } from "./src/seo/site.ts";
import type { CourseCard } from "./src/types/index.ts";
import { ADDRESS, EMAIL, HOURS, PHONE } from "./src/utils/contactInfo.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const SEO_BLOCK = /<!-- seo:start[\s\S]*?<!-- seo:end -->/;

/** The title, search and sharing tags and structured data for one page, as HTML for the seo:start/end block. */
function seoBlock(meta: PageMeta, site: string, path: string) {
  const tags = headTags(meta, site, path).map(({ tag, attrs }) => `<${tag} data-seo ${Object.entries(attrs).map(([k, v]) => `${k}="${esc(v)}"`).join(" ")} />`);
  if (meta.jsonLd) tags.push(`<script type="application/ld+json" data-seo>${JSON.stringify(meta.jsonLd).replace(/</g, "\\u003c")}</script>`);
  return ["<!-- seo:start -->", `<title>${esc(meta.title)}</title>`, ...tags, "<!-- seo:end -->"].join("\n    ");
}

/** Published courses from the database, for course pages, the sitemap and llms.txt. Empty if it can't be reached. */
async function loadCourses(env: Record<string, string>): Promise<CourseCard[]> {
  try {
    const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/list_courses`, {
      method: "POST",
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_page_size: 60 }),
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return ((await res.json()).items as CourseCard[]).filter((c) => /^[\w-]+$/.test(c.id));
  } catch (error) {
    console.warn(`Couldn't load courses (${error}): no course pages in the sitemap or llms.txt, and course links share the default preview.`);
    return [];
  }
}

function sitemap(site: string, courses: CourseCard[]) {
  const image = (src: string | null | undefined) => (src ? `<image:image><image:loc>${esc(/^https?:/.test(src) ? src : site + src)}</image:loc></image:image>` : "");
  const urls = [
    ...PUBLIC_PAGES.map((p) => `<url><loc>${site}${p.path}</loc>${p.lastmod ? `<lastmod>${p.lastmod}</lastmod>` : ""}</url>`),
    ...courses.map((c) => `<url><loc>${site}/courses/${c.id}</loc>${image(c.thumbnail_url)}</url>`),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map((u) => `  ${u}`).join("\n")}
</urlset>
`;
}

/** A plain-language guide to the site for AI assistants and answer engines (https://llmstxt.org). */
function llmsTxt(site: string, courses: CourseCard[]) {
  const link = (title: string, path: string, note: string) => `- [${title}](${site}${path}): ${note}`;
  const pages = (section: string) => PUBLIC_PAGES.filter((p) => p.section === section && p.path !== "/").map((p) => link(p.title.replace(` | ${SITE_NAME}`, ""), p.path, p.summary));
  return `# ${SITE_NAME}

> ${SITE_NAME} is a digital marketing academy in Madhapur, Hyderabad, India, and the training arm of GTapex Marketing, a digital marketing and growth agency. It teaches SEO, social media, content, paid advertising, analytics, video editing and graphic design through online courses and classroom programmes, with live case studies, assignments, quizzes, certificates and placement assistance.

- Website: ${site}/
- Classes: online (recorded lessons, live classes, quizzes and assignments in the student area) and in person at ${ADDRESS}
- Fees are in Indian rupees (INR) and paid online through Razorpay. Course pages show the current price.
- Placement assistance helps students prepare for and find jobs; it does not guarantee a job or salary.
- Certificates show a course was completed; they are not degrees or government-recognised qualifications.
- Contact: ${PHONE} (call or WhatsApp, ${HOURS}), ${EMAIL}
- A free demo class can be booked at ${site}/book-demo

## Courses

${courses.length ? courses.map((c) => link(c.title, `/courses/${c.id}`, courseSummary(c))).join("\n") : link("All courses", "/courses", "The current course catalogue with prices.")}

## About the academy

${pages("Main").join("\n")}

## Policies

${pages("Policies").join("\n")}

## Optional

- [Sitemap](${site}/sitemap.xml): every public page
`;
}

/**
 * With VITE_SITE_URL set, the build writes, next to index.html:
 * - an HTML file for each public page and published course (about.html, courses/<id>.html, ...) with that page's
 *   title, description and sharing tags, so links shared on WhatsApp, LinkedIn, Facebook or X show the right preview;
 * - sitemap.xml, the Sitemap line in robots.txt, and llms.txt.
 * The web host serves about.html for /about (vercel.json cleanUrls, public/.htaccess) and index.html for anything else.
 */
function seoFiles(env: Record<string, string>): Plugin {
  const site = (env.VITE_SITE_URL ?? "").replace(/\/$/, "");
  let outDir = "dist";
  let command: "build" | "serve" = "serve";
  return {
    name: "gtapex-seo-files",
    configResolved(config) { outDir = resolve(config.root, config.build.outDir); command = config.command; },
    transformIndexHtml(html) {
      return html.replace(SEO_BLOCK, seoBlock({ ...PUBLIC_PAGES[0], jsonLd: homeJsonLd(site) }, site, "/"));
    },
    async closeBundle() {
      if (command !== "build") return;
      if (!site) { console.warn("VITE_SITE_URL is not set: no sitemap, llms.txt or per-page sharing tags built. Set it to the website's address before going live."); return; }
      const courses = await loadCourses(env);
      const shell = readFileSync(resolve(outDir, "index.html"), "utf8");
      const write = (path: string, meta: PageMeta) => {
        const file = resolve(outDir, `.${path}.html`);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, shell.replace(SEO_BLOCK, seoBlock(meta, site, path)));
      };
      for (const page of PUBLIC_PAGES) if (page.path !== "/") write(page.path, page);
      for (const c of courses) write(`/courses/${c.id}`, courseMeta(c, site));
      writeFileSync(resolve(outDir, "sitemap.xml"), sitemap(site, courses));
      appendFileSync(resolve(outDir, "robots.txt"), `\nSitemap: ${site}/sitemap.xml\n`);
      writeFileSync(resolve(outDir, "llms.txt"), llmsTxt(site, courses));
      console.log(`SEO files: ${PUBLIC_PAGES.length - 1} pages and ${courses.length} courses, sitemap.xml, robots.txt, llms.txt`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  return {
    plugins: [react(), tailwindcss(), seoFiles(env)],
    server: { port: 5173 },
    build: {
      rollupOptions: {
        output: {
          // Rarely changing libraries get their own files, so returning visitors keep them cached after each update.
          manualChunks(id) {
            if (/node_modules\/(react|react-dom|react-router|scheduler)\//.test(id)) return "react";
            if (/node_modules\/@supabase\//.test(id)) return "supabase";
            if (/node_modules\/lucide-react\//.test(id)) return "icons";
          },
        },
      },
    },
  };
});
