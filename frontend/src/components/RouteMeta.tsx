import { useEffect } from "react";
import { useLocation } from "react-router";
import { homeJsonLd, HOME_DESCRIPTION, pageByPath } from "../seo/site";
import { setPageMeta, siteUrl, SITE_NAME, type PageMeta } from "../utils/seo";

function metaFor(path: string): PageMeta {
  const clean = path.replace(/\/$/, "") || "/";
  const page = pageByPath(clean);
  if (page) return clean === "/" ? { ...page, jsonLd: homeJsonLd(siteUrl()) } : page;
  // The course page replaces this as soon as the course has loaded.
  if (clean.startsWith("/courses/")) return { title: `Course | ${SITE_NAME}`, description: HOME_DESCRIPTION };
  // Sign-in pages, dashboards, admin and anything unknown stay out of search results.
  return { title: SITE_NAME, noindex: true };
}

/** Keeps the title and search tags in step with the page. */
export function RouteMeta() {
  const { pathname } = useLocation();
  useEffect(() => { setPageMeta(metaFor(pathname)); }, [pathname]);
  return null;
}
