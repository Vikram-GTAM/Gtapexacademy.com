// Keeps the page title, search and sharing tags and structured data in step with the page. The tags themselves are
// defined in seo/site.ts, which the build also uses to write them into each public page's HTML.
import { useEffect } from "react";
import type { CourseCard } from "../types";
import { courseMeta as courseMetaFor, headTags, type PageMeta } from "../seo/site";

export { SITE_NAME, type PageMeta } from "../seo/site";

const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) ?? "").replace(/\/$/, "");
export const siteUrl = () => SITE_URL || window.location.origin;

export function setPageMeta(meta: PageMeta) {
  document.title = meta.title;
  // Tags written by the build or a previous page carry data-seo; replace them all.
  document.head.querySelectorAll("[data-seo]").forEach((el) => el.remove());
  const anchor = document.head.querySelector("title");
  const add = (el: HTMLElement) => { el.setAttribute("data-seo", ""); document.head.insertBefore(el, anchor?.nextSibling ?? null); };
  for (const { tag, attrs } of headTags(meta, siteUrl(), window.location.pathname).reverse()) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    add(el);
  }
  if (meta.jsonLd) {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(meta.jsonLd);
    add(script);
  }
}

export function usePageMeta(meta: PageMeta | null) {
  const key = meta ? JSON.stringify(meta) : null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (meta) setPageMeta(meta); }, [key]);
}

export const courseMeta = (c: CourseCard) => courseMetaFor(c, siteUrl());
