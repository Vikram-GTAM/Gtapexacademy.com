# GTapex Academy

The learning platform for GTapex Academy: online and classroom marketing courses, with two roles, **student** and **admin**.

**Stack:** React 19, React Router 8, Vite 8, TypeScript 7 and Tailwind CSS 4 on the frontend, with Recharts for admin charts and Lucide icons. Supabase provides the database, sign-in, file storage and server functions (Edge Functions on Deno), so there is no server of our own to run. Payments go through Razorpay.

See `supabase/README.md` for the database, security rules, payments, WhatsApp alerts and how to go live.

## Folders

```
.
├── frontend/     the website
│   ├── public/   files served as they are: icons, sharing image, robots.txt, web app manifest, .htaccess
│   └── src/
│       ├── seo/site.ts      titles, descriptions and structured data for every public page
│       └── utils/           contact details, legal page list, cookie choice
├── supabase/     migrations (database and security), Edge Functions, one-off SQL scripts
├── tests/        SQL tests that run on a throwaway local PostgreSQL database
└── load-tests/   load and race tests against a local copy of the database (see load-tests/README.md)
```

The old FastAPI backend was retired and deleted in November 2026. `ARCHITECTURE.md` describes it for the record; its code is archived in `../backups/old-backend-2026-11-04.zip`.

## Run the website

Needs Node.js 22.22 or newer.

```bash
cd frontend
cp .env.example .env     # fill in the public Supabase URL and key
npm install
npm run dev              # http://localhost:5173
```

`npm run build` type-checks and builds into `frontend/dist/`. `npm run typecheck` only type-checks.

## Settings

| Where | What | Secret? |
|---|---|---|
| `frontend/.env` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SITE_URL` | No, these reach every visitor's browser |
| Supabase secrets | Razorpay keys, WhatsApp alert keys | Yes, set with `npx supabase secrets set` |
| `tests/supabase-local/.env` | Local test database | Yes, local only |

Never put a secret in `frontend/.env`, and never commit a `.env` file.

## Search, sharing and AI assistants

Set `VITE_SITE_URL` to the live address (for example `https://gtapexacademy.com`, no trailing slash) before building. The build then reads the published courses from Supabase and writes, next to `index.html`:

| File | What it's for |
|---|---|
| `about.html`, `courses.html`, `courses/<id>.html`, one per public page and course | The page's own title, description, sharing picture and structured data, so links shared on WhatsApp, LinkedIn, Facebook or X show the right preview. The app then runs as usual. |
| `sitemap.xml` | Every public page and course, with course pictures and the legal pages' last-changed date |
| `robots.txt` | `public/robots.txt` plus the sitemap address. Public pages are open to search engines and AI assistants; sign-in, student and admin pages are not. It has a commented block for opting out of AI training. |
| `llms.txt` | A plain-language guide to the academy, its courses (with prices) and policies, for AI assistants ([llmstxt.org](https://llmstxt.org)) |

Without `VITE_SITE_URL` the build warns and skips these. If Supabase can't be reached during the build, course pages are left out and course links share the default preview.

Page titles and descriptions live in `frontend/src/seo/site.ts`. The app and the build both use it, so the two always match. A course added after the last build still works and is still indexed (Google runs the app), but shares the default preview until the next build.

**Icons and sharing picture** (`frontend/public/`): `favicon.ico` (48 px), `icon.png` (512 px, also the logo in search results), `icon-192.png`, `icon-maskable-512.png` (Android home screen), `apple-icon.png` (180 px) and `og-image.png` (1200 × 630, the default sharing picture). `site.webmanifest` names the icons for "Add to home screen". When an icon changes, bump the `?v=` number on its link in `frontend/index.html` so browsers fetch the new one.

## Legal pages

Privacy, terms, refunds, delivery, cookies, disclaimer and grievance redressal are all in `frontend/src/pages/public/Legal.tsx`; the list of pages is in `frontend/src/utils/legalPages.ts`. When you change a page, update `LEGAL_UPDATED` in that file: it sets every page's "Last updated" date and the sitemap date.

Business details shown on the legal pages are in `frontend/src/utils/contactInfo.ts`. Before going live, fill in:

- `LEGAL_NAME`: the registered name of the business that runs the academy
- `GRIEVANCE_OFFICER.name`: the person who handles complaints (required by the Consumer Protection (E-Commerce) Rules, 2020)
- `GSTIN`, if the business is registered for GST

The pages were written in plain English for an Indian ed-tech business and have not been reviewed by a lawyer.

## Admin accounts

There's no public admin sign-up. Create the user in Supabase under Authentication > Users, then run `supabase/scripts/make-admin.sql` with their email.

## Tests

```bash
cd tests/supabase-local
cp .env.example .env     # local PostgreSQL only
python run.py            # migrations, API tests and attack tests
```

Load tests: see `load-tests/README.md`.

## Deploying

1. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_SITE_URL` on the host (or in `frontend/.env`), then build in `frontend/`.
2. **Vercel:** set the project's root directory to `frontend`. `vercel.json` serves each page's HTML file at its clean address (`cleanUrls`), sends every other address to the app, and sets security and caching headers.
   **Apache, such as Hostinger:** upload the contents of `dist/`. `public/.htaccess` forces HTTPS, serves `about.html` at `/about` and `courses/<id>.html` at `/courses/<id>`, removes trailing slashes and `.html` from addresses, sends everything else to the app, and sets caching.
3. Rebuild after adding or renaming a course, so its sharing preview, sitemap entry and llms.txt line are up to date.
4. Edge Functions are deployed separately: `npx supabase functions deploy <name>` (see `supabase/README.md`).

To check a deploy, open `/robots.txt`, `/sitemap.xml` and `/llms.txt`, and paste a course link into the [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/) or a WhatsApp chat to see its preview.

`.github/workflows/supabase-keepalive.yml` queries the database once a day so the free Supabase plan doesn't pause the project.
