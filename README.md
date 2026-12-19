# TK ForgeWorks Website

A static website built with Next.js, Tailwind CSS, and markdown-based content. Deployed to Cloudflare Pages.

## Quick Start (Development)

```bash
git clone git@github.com:tkforgeworks/TKForgeWorks_website.git
cd TKForgeWorks_website
npm install
npm run dev       # Start dev server at http://localhost:3000
npm run build     # Build static site to out/
npm run lint      # Run ESLint
```

## Technology Stack

- **Framework**: Next.js 16 (App Router, static export, Turbopack builds)
- **Styling**: Tailwind CSS 4 with custom color palette
- **Content**: Markdown files with YAML frontmatter (parsed by gray-matter, rendered by remark)
- **Fonts**: Poppins (headers), Source Serif 4 (body), JetBrains Mono (code)
- **Deployment**: Cloudflare Pages (static output from `out/` directory)
- **Server code**: Cloudflare Pages Functions in `functions/` (the app feedback relay, the account-deletion relay and the request form)

---

## Content Management Guide

All site content lives in the `content/` directory as markdown files. No code changes are required to add or update content — just create or edit a `.md` file and commit it.

### Directory Structure

```
content/
├── tags.yml             # Every tag a blog post may use (see "Tags and Project Links")
├── blog/               # Blog posts (listed at /blog, detail at /blog/:slug)
│   └── my-post.md
├── projects/            # Project pages (listed at /projects, detail at /projects/:slug)
│   └── my-project.md
├── privacy/             # Per-app privacy policies (/privacy/:slug)
│   └── my-app.md
└── pages/               # Static pages (rendered at their own routes)
    ├── about.md          # /about
    └── faq.md            # /faq

public/
└── images/              # All images referenced by content
    ├── blog/
    ├── projects/
    └── general/
```

### How Content Becomes Pages

1. You add a markdown file to `content/blog/`, `content/projects/`, or `content/pages/`
2. At build time, Next.js reads every `.md` file, parses the frontmatter, and converts markdown to HTML
3. The **filename** (minus `.md`) becomes the **URL slug** — e.g., `content/blog/my-first-post.md` becomes `/blog/my-first-post/`
4. The static site is generated into the `out/` directory and deployed to Cloudflare Pages

**Important**: Since this is a static site, content changes require a new build and deploy. Pushing to the appropriate branch triggers this automatically via Cloudflare Pages.

---

## Adding a Blog Post

Create a new file at `content/blog/<your-slug>.md`:

```markdown
---
title: "Your Post Title"
date: "2026-03-20"
excerpt: "A one or two sentence summary shown on the blog listing page"
tags: ["personal"]
projects: ["anvil"]
status: "draft"
---

Your markdown content goes here.

You can use **bold**, *italic*, `inline code`, and all standard markdown.

![Alt text for the image](/images/blog/your-image.jpg)

## Subheadings work as expected

- Bullet lists
- Work fine

1. Numbered lists
2. Also work
```

### Blog Frontmatter Reference

| Field      | Required | Type     | Description |
|------------|----------|----------|-------------|
| `title`    | Yes      | string   | Post title, displayed as the page heading |
| `date`     | Yes      | string   | Publication date in `YYYY-MM-DD` format, used for sorting |
| `updated`  | No       | string   | Date of the last substantive edit in `YYYY-MM-DD` format. Sets the sitemap `lastmod`, `article:modified_time` and JSON-LD `dateModified` |
| `excerpt`  | Yes      | string   | Short summary shown on the `/blog` listing page |
| `tags`     | Yes      | string[] | Tag slugs. Each must be a key in `content/tags.yml`, otherwise the build fails. Use `[]` for none |
| `projects` | No       | string or string[] | Projects this post is about: filenames from `content/projects/` without `.md`, e.g. `"anvil"` or `["anvil", "aether-gears"]`. Leave it out for general posts |
| `status`   | Yes      | string   | `"published"` or `"draft"` |
| `author`   | No       | string   | Byline for this post's link-preview and structured-data metadata. Defaults to `tkforgeworks` (set in `src/lib/site.ts`). Use it if you want a specific post credited to your full name |

### Blog Behavior

- Posts with `status: "draft"` are **excluded** from the blog listing, homepage and `sitemap.xml`, and are served with a `noindex` robots tag — use this to stage content before publishing
- The page renders the frontmatter `title` as the only `<h1>`. Start your markdown headings at `##`; any `#` heading in content is automatically demoted to `##` at build time so the page never has two h1s
- Posts are sorted by `date` descending (newest first) on the listing page
- The 3 most recent published posts appear on the homepage
- Reading time is calculated automatically (~200 words per minute)
- Each published post emits Open Graph `article` tags and BlogPosting JSON-LD built from its frontmatter, so link previews and search results need no extra fields
- Tags link to their tag page, and a post with `projects` shows a "Part of:" line linking to each project
- Published posts are also listed, full content included, in the RSS feeds: the site-wide `/feed.xml`, plus the feed of each tag and project the post belongs to (see below)

### Tags and Project Links

Tags and projects are checked at build time, so a typo fails the build with a message naming the post instead of quietly dropping it from a page or feed.

**Tags** are defined once in `content/tags.yml`:

```yaml
personal:
  label: "Personal"
  description: "Life behind the workshop: background, updates, and the occasional ramble."
```

- The key (`personal`) is the tag's slug: what goes in a post's `tags` list and in the URL. Lowercase letters, numbers and hyphens only.
- `label` is what readers see; `description` appears on the tag's page and as its RSS feed's subtitle.
- **To add a tag**, add an entry to `tags.yml` in the same commit as the post that first uses it.
- Each tag gets a page at `/blog/tags/<slug>/` and appears in the "Browse by tag" row on `/blog` once it has a published post.

**Projects** need no extra file. A project's ID is its filename: `content/projects/anvil.md` is `anvil`. Add `projects: ["anvil"]` to a post to list it at the bottom of that project's page and include it in the project's feed. The key must be lowercase `projects`; `Projects:` fails the build.

**RSS feeds** (all generated at build time):

| Feed | URL | Contains |
|------|-----|----------|
| Site-wide | `/feed.xml` | Every published post |
| Per project | `/projects/<slug>/feed.xml` | Published posts that list the project. Exists for every project, even before its first post |
| Per tag | `/blog/tags/<slug>/feed.xml` | Published posts with the tag |

Project and tag pages link to their own feed, and feed readers given a project or tag page URL are offered that feed as well as the site-wide one.

### Social Sharing Image

Every page uses `public/og-default.png` as its link-preview image (the picture Discord, Reddit, LinkedIn, Slack and X show when someone pastes a link). The source is `scripts/og/og-default.svg`.

**To update it:**

1. Edit `scripts/og/og-default.svg` (text, colours and layout are plain SVG; the logo is embedded as a data URI).
2. Make sure Poppins is available to fontconfig, otherwise the text renders in a fallback font. Poppins is not usually installed system-wide; the simplest route is to download `Poppins-Bold.ttf` and `Poppins-Medium.ttf` from the [google/fonts repo](https://github.com/google/fonts/tree/main/ofl/poppins) and point fontconfig at them with a temporary config:
   ```bash
   mkdir -p /tmp/og-fonts && cp Poppins-*.ttf /tmp/og-fonts/
   printf '<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><dir>/tmp/og-fonts</dir><include ignore_missing="yes">/etc/fonts/fonts.conf</include></fontconfig>' > /tmp/og-fonts/fonts.conf
   ```
3. Render the PNG:
   ```bash
   FONTCONFIG_FILE=/tmp/og-fonts/fonts.conf rsvg-convert -w 1200 -h 630 scripts/og/og-default.svg -o public/og-default.png
   ```
4. Open the PNG and check it before committing. Both files go in the same commit so the source and output stay in sync.

**Constraints when replacing it (whether rendered from the SVG or made elsewhere):**

- **Keep the filename and path** `public/og-default.png`. The layout, `src/lib/site.ts` and the JSON-LD all reference it, and the width/height declared in the tags must match the file.
- **Dimensions must stay 1200×630** (1.91:1). This is the size every major platform crops to; other ratios get letterboxed or cropped unpredictably.
- **Format**: PNG or JPG. WebP and SVG are not reliably supported by link-preview scrapers.
- **Size**: keep it under roughly 300 KB. Some scrapers time out or skip large images; the current file is about 80 KB.
- **Safe area**: keep important text and the logo at least 60 px from every edge. Some platforms crop the edges for small-card layouts.
- **Contrast**: previews are often shown at 500 px wide or narrower, so text under about 28 px in the source becomes unreadable.
- **Caches**: platforms cache the image per URL, sometimes for weeks. After deploying a new version, force a re-scrape with the [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) and [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/). Discord and Slack refresh on their own within a day or so.

---

## Adding a Project

Create a new file at `content/projects/<your-slug>.md`:

```markdown
---
title: "Project Name"
status: "Active"
excerpt: "Brief description shown on the projects listing page"
tech: ["Python", "Docker", "PostgreSQL"]
featured: true
heroImage: "/images/projects/project-hero.jpg"
heroAlt: "Description of the hero image"
github: "https://github.com/username/repo"
demo: "https://demo-url.com"
---

Detailed project description in markdown.

Include whatever context, technical details, or narrative you want.

![Screenshot or diagram](/images/projects/screenshot.png)
```

### Project Frontmatter Reference

| Field       | Required | Type     | Description |
|-------------|----------|----------|-------------|
| `title`     | Yes      | string   | Project name |
| `metaTitle` | No       | string   | Search-facing `<title>` (still gets the `| TK ForgeWorks` suffix). Set this when the project name alone says nothing about what it is, e.g. `"Anvil — Desktop RPG Game Data Manager"`. Cards and the page heading keep using `title` |
| `status`    | Yes      | string   | One of: `"Active"`, `"Paused"`, `"Completed"`, `"Planning"` |
| `excerpt`   | Yes      | string   | Short description for the listing page |
| `tech`      | Yes      | string[] | Technologies used, displayed as badges |
| `featured`  | Yes      | boolean  | `true` to show on the homepage |
| `heroImage` | No       | string   | Path to hero image (e.g., `"/images/projects/hero.jpg"`) |
| `heroAlt`   | No       | string   | Alt text for the hero image |
| `github`    | No       | string   | GitHub repository URL (renders as a link) |
| `demo`      | No       | string   | Live demo URL (renders as a link) |

### Project Behavior

- All projects appear on the `/projects` listing page regardless of status
- Only projects with `featured: true` appear on the homepage
- The `status` field controls the color of the status badge:
  - **Active** / **Completed** — green
  - **Paused** — amber
  - **Planning** — blue
- Hero images display at the top of the project detail page if provided
- The **filename is the project's ID**: blog posts link to a project by it (see [Tags and Project Links](#tags-and-project-links)), and it sets the URL. Renaming a project file changes its URL, and the build fails until posts that link to the old name are updated
- The bottom of each project page lists the published posts about it, with a link to the project's RSS feed

---

## Editing Static Pages

The About, FAQ and Terms of Service pages pull content from markdown files in `content/pages/`. Edit them directly:

- **About page**: `content/pages/about.md` (renders at `/about`)
- **FAQ page**: `content/pages/faq.md` (renders at `/faq`)
- **Terms of Service**: `content/pages/terms.md` (renders at `/terms`). One set of Terms covers every app, game and the website, and each store listing links here. Change `effectiveDate` in its frontmatter whenever the text changes; the page shows it as "Effective".

The Contact page (`/contact`) is currently hardcoded in `src/app/contact/page.tsx` — editing it requires changing the React component directly. The business details it shows (legal name, mailing address, email) come from `src/lib/site.ts`, which also feeds the footer and the Organization structured data — update them there.

### Pages Frontmatter Reference

| Field             | Required | Type    | Description |
|-------------------|----------|---------|-------------|
| `title`           | Yes      | string  | Page title |
| `slug`            | Yes      | string  | URL path segment |
| `description`     | Yes      | string  | Short page description |
| `lastUpdated`     | No       | string  | Date in `YYYY-MM-DD` format |
| `metaTitle`       | No       | string  | `<title>` used verbatim, with no `| TK ForgeWorks` suffix (falls back to the page name with the suffix) |
| `metaDescription` | No       | string  | Meta description for search results and link previews (falls back to `description`) |

---

## App Privacy Policies

Per-app privacy policies live in `content/privacy/` and render at `/privacy/<filename>/` (e.g. `content/privacy/cheesy-scribe.md` → `/privacy/cheesy-scribe/`). App stores and the apps' About screens link to these URLs, so **never rename a file once an app ships with its link**. They are included in the sitemap automatically. The site's own policy lives alongside them as `content/privacy/website.md` (`/privacy/website/`, linked from the footer).

| Field         | Required | Type   | Description |
|---------------|----------|--------|-------------|
| `title`       | Yes      | string | Page heading and `<title>` |
| `app`         | Yes      | string | Product name as it appears in the store listing |
| `description` | Yes      | string | Meta description |
| `lastUpdated` | Yes      | string | `YYYY-MM-DD`, shown under the heading; bump it on every substantive change |

---

## App Feedback Relay

`functions/api/feedback.ts` is a Cloudflare Pages Function served at `https://tkforgeworks.com/api/feedback`. Apps POST their in-app feedback form to it as JSON and it emails the form to `support@tkforgeworks.com` through Resend, so no mail key ever ships inside an app. Pages deploys `functions/` with every build, previews included, and nothing else is needed.

- **Secret**: `RESEND_API_KEY` (a Resend key with sending access to `tkforgeworks.com`), set in Cloudflare → Workers & Pages → `tkforgeworks-website` → Settings → Variables and Secrets, for both Production and Preview.
- **Adding an app**: add its id and display name to `APPS` in the function. Mail from it is sent as `feedback+<id>@tkforgeworks.com` with a `[<App name>]` subject prefix, so the support inbox can filter by app. Unknown ids are rejected.
- **Request**: `{ app, topic, rating?, comments, replyEmail?, appVersion, osVersion, device }`; `topic` is `bug`, `idea`, `confusing` or `hello`, `rating` 1-5, `comments` up to 4,000 characters. Responses: `200 {ok:true}`, `400 {error:"invalid"}`, `405`, `413`, `415`, `502 {error:"send_failed"}`.
- **Rate limit**: a Cloudflare WAF rate-limiting rule on `/api/feedback` (Security → WAF → Rate limiting rules).
- **Privacy**: an app that uses the relay must say so in its privacy policy (see `content/privacy/cheesy-scribe.md`).

---

## App Account Deletion

Google Play requires a web page where a user can ask for their account to be deleted. Apps built on `forge_core` (Supabase accounts) get one at `/privacy/<app>/delete-account/`: a page under `src/app/privacy/<app>/delete-account/page.tsx` that explains what deletion removes and renders `src/components/DeleteAccountForm.tsx`, an email field plus a [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) widget posting to `functions/api/delete-account.ts` at `/api/delete-account`. That function checks the Turnstile token, then forwards `{ email }` to the app's `forge-delete-request` Supabase Edge Function with a shared header secret. The Edge Function emails a one-time confirmation link if the address has an account; the link lands the user back on the same page with `?status=done` or `?status=invalid`. The website holds no Supabase key.

- **Answers never reveal accounts.** Once a request passes validation and Turnstile, the response is `200 {ok:true}` whether or not the address has an account and whether or not the upstream call worked (failures are logged in the Pages Function logs). Other responses: `400 {error:"invalid"}` (bad email, unknown app, missing token), `403 {error:"challenge"}` (Turnstile refused), `405`, `413`, `415`, `503 {error:"unavailable"}` (a secret is missing or Turnstile's verifier was unreachable).
- **Secrets and variables**, set in Cloudflare → Workers & Pages → `tkforgeworks-website` → Settings → Variables and Secrets, for both Production and Preview:
  - `TURNSTILE_SECRET_KEY` (secret): the Turnstile widget's secret key.
  - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (plain-text variable, read at **build** time): the widget's site key. It is public and ends up in the page; `src/lib/site.ts` falls back to Cloudflare's always-passing test key so the form works in `next dev`, but a deploy without the variable fails every submission server-side. The widget's hostname list must include `tkforgeworks.com` and `*.tkforgeworks-website.pages.dev` for previews.
  - `FORGE_DELETE_SECRET` (secret): the shared header secret, the same value as `FORGE_WEB_DELETE_SECRET` on the app's Supabase project.
  - `FORGE_DELETE_URL_<APP>` (secret), one per app: the full URL of that app's `forge-delete-request` Edge Function, e.g. `FORGE_DELETE_URL_CHEESY_SCRIBE`.
- **Rate limit**: a Cloudflare WAF rate-limiting rule on `/api/delete-account`, like the feedback relay's.
- **Adding an app**: add its id and `urlVar` to `APPS` in the function, its slug to `ACCOUNT_APPS` in `src/lib/site.ts` (sitemap), copy the page directory, and set the new URL secret. The app's privacy policy must name the page; Play Console wants the URL under App content → Account deletion.

---

## Request Form

`/requests/` is a form where people with an access code ask for apps and changes. It posts to `functions/api/requests.ts` at `/api/requests`, which checks the code and files one Jira ticket: the request's name is the summary, everything else goes in the description, and the submitter sees the ticket key. The choices and length limits live in `src/lib/request-form.ts`, shared by the page and the Function.

**The page is unlisted.** Nothing links to it, it is `noindex`, and it is left out of the sitemap and Google Analytics. Keep it out of `robots.txt`, which would advertise the address. None of that is protection, and this repository is public; the access code is what keeps strangers out.

- **Secrets and variables**, set in Cloudflare → Workers & Pages → `tkforgeworks-website` → Settings → Variables and Secrets, for both Production and Preview. A change applies from the next deployment:
  - `REQUEST_ACCESS_CODES` (secret): the accepted codes as `name=code` pairs, separated by commas or new lines, e.g. `shared=<code>`. The ticket records the name of the code used. Codes must be at least 8 characters and contain no comma. Make them random letters and digits, not words or names: at that length the rate limit below is part of what stops guessing. Shorter or unnamed ones are ignored, and with no usable code the form is closed.
  - `JIRA_API_TOKEN` (secret): an API token (not OAuth 2.0) for the Atlassian service account, with the `write:jira-work` scope. The account needs permission to create tickets in the target project and should have no access to others. Tokens expire after at most a year; once one does, submissions fail with "nothing was filed" and Jira's answer is in the Function's logs.
  - `JIRA_CLOUD_ID` (plain text): the Atlassian site's cloud id, shown at `https://tkforgeworks.atlassian.net/_edge/tenant_info`.
  - `JIRA_PROJECT_KEY` (plain text): the project tickets are filed in, currently `REQ`.
  - `JIRA_ISSUE_TYPE` (plain text, optional): defaults to `Task`.
- **Changing the target project**: give the service account access to the new project, change `JIRA_PROJECT_KEY` and redeploy. The new project needs the issue type above and no other required fields.
- **Giving people their own codes**: add a pair per person, e.g. `shared=<code>,sam=<code>`. Remove a pair to revoke it. No code change is needed.
- **Responses**: `200 {ok:true,key}`, `400 {error:"invalid",field}`, `403 {error:"code"}`, `405`, `413`, `415`, `502 {error:"refused"}` (Jira said no, nothing filed), `502 {error:"uncertain"}` (no clear answer, the ticket may exist), `503 {error:"unavailable"}` (a variable is missing).
- **Previews** file real tickets, labelled `preview` as well as `intake-form`. The public production copy at `tkforgeworks-website.pages.dev` answers `404`, because the rate limit below doesn't cover it.
- **Rate limit**: `/api/requests` belongs in the Cloudflare WAF rate-limiting rule that covers the other two Functions (the Free plan allows one rule).

---

## App Links (Android)

Apps built on `forge_core` send their Supabase confirmation and password-reset mails back to `https://tkforgeworks.com/apps/<slug>/auth/` instead of a custom URL scheme, so Android hands the link straight to the app with nothing left behind in the mail client's browser. Two pieces make that work:

- **`public/.well-known/assetlinks.json`**, served at `/.well-known/assetlinks.json` as plain JSON with no redirect: one entry per app, naming its Android package and the SHA-256 fingerprints of the certificates that sign it. Take the list from Play Console → Grow → Deep links, which proposes the JSON itself: besides the app-signing and upload keys shown under App integrity it includes the Google-held keys Play re-signs the package with (internal app sharing, Play's own test deliveries), and the Console only marks the domain verified once all of them are present. They are public values. Android fetches this file when the app is installed and only then treats the path as the app's. Check it with Google's tester: `https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://tkforgeworks.com&relation=delegate_permission/common.handle_all_urls`.
- **`src/app/apps/<slug>/auth/page.tsx`**, the page anyone sees who lands on the URL without the app (not installed, a desktop browser): it names the app, offers an `intent:` link that reaches the app by package name as a fallback, links to the Play listing, and explains an expired link. The page is `noindex` and not in the sitemap. `src/components/AppLinkLanding.tsx` does the client-side part; `ANDROID_APPS` in `src/lib/site.ts` holds the app names and package names, which must match `assetlinks.json`.

GoTrue appends `?code=…` (a one-time PKCE code, useless without the verifier stored on the phone) or an error in the query or fragment. The landing component reads it once and removes it from the address bar, and `AnalyticsConsent` never loads Google Analytics under `/apps/`, so the code reaches no third party.

- **Adding an app**: add its package and fingerprints to `assetlinks.json`, an entry to `ANDROID_APPS`, and copy the page directory. The app then uses the new URL as its mail redirect (also on its Supabase project's redirect allow list) and declares an `https` intent filter with `android:autoVerify="true"` for `tkforgeworks.com` and the path prefix `/apps/<slug>/auth`.

---

## Working with Images

Images are served from the `public/` directory. Any file in `public/` is available at the site root.

### Adding Images

1. Place your image file in the appropriate subdirectory under `public/images/`:
   ```
   public/images/blog/my-post-screenshot.png
   public/images/projects/my-project-hero.jpg
   ```

2. Reference it in your markdown or frontmatter using the path from the site root (omit `public`):
   ```markdown
   ![Screenshot of the dashboard](/images/blog/my-post-screenshot.png)
   ```
   Or in project frontmatter:
   ```yaml
   heroImage: "/images/projects/my-project-hero.jpg"
   ```

### Image Guidelines

- **Formats**: Use `.jpg` for photos, `.png` for screenshots/diagrams, `.svg` for icons/logos
- **Size**: Keep images under 500KB where possible — optimize before committing (tools: [Squoosh](https://squoosh.app), ImageOptim, etc.)
- **Dimensions**: Hero images work best at roughly 800x450px (16:9 aspect ratio)
- **Alt text**: Always provide descriptive alt text for accessibility
- **Naming**: Use lowercase, hyphen-separated filenames (e.g., `my-project-hero.jpg`)
- Images are **not** processed by Next.js Image optimization (static export mode uses unoptimized images)

---

## Content Workflow

### Branching Strategy

All content changes follow the same Git workflow as code changes:

```
main ← production (live site at tkforgeworks.com)
  └── content/add-blog-post-name  ← your working branch
```

- **`main`** is the production branch — every merge triggers a Cloudflare Pages deploy
- **Feature/content branches** are created from `main` and merged back via pull request
- **Branch protection** blocks direct pushes to `main` for everyone, admins included: every change goes through a pull request, and CI (lint, typecheck, build) must pass before it can merge

### Step-by-Step: Publishing New Content

1. **Create a branch** from `main`:
   ```bash
   git checkout main
   git pull origin main
   git checkout -b content/add-new-blog-post
   ```

2. **Add your content**:
   - Create the markdown file in the appropriate `content/` subdirectory
   - Add any images to `public/images/`
   - For blog posts, set `status: "draft"` initially if you want an extra safety net

3. **Preview locally**:
   ```bash
   npm run dev
   ```
   Visit `http://localhost:3000` and navigate to your new content.

4. **Verify the build**:
   ```bash
   npm run build
   ```
   This generates the static site to `out/`. If the build fails, check for frontmatter issues or missing required fields.

5. **Commit and push**:
   ```bash
   git add content/blog/your-post.md public/images/blog/your-image.jpg
   git commit -m "Add blog post: Your Post Title"
   git push -u origin content/add-new-blog-post
   ```

6. **Open a Pull Request** into `main`:
   - CI runs automatically — lint, typecheck, and build must all pass
   - Cloudflare Pages generates a **preview deployment** with a unique URL
   - Use the preview URL to verify the content looks correct

7. **Merge to production**:
   - Once CI passes and the preview looks good, merge the PR into `main`
   - Cloudflare Pages automatically rebuilds and deploys to the live site

---

## Markdown Reference

The site supports standard markdown syntax. Here's a quick reference for common patterns:

### Text Formatting

```markdown
**Bold text**
*Italic text*
`Inline code`
[Link text](https://example.com)
```

### Headings

```markdown
## Section Heading (h2)
### Subsection (h3)
#### Minor heading (h4)
```

> Use `##` (h2) as your top-level heading within content — the page title (`h1`) is rendered automatically from the frontmatter `title` field.

### Lists

```markdown
- Unordered item
- Another item

1. Ordered item
2. Another item
```

### Images

```markdown
![Descriptive alt text](/images/blog/filename.jpg)
```

### Code Blocks

````markdown
```python
def hello():
    print("Hello from TK ForgeWorks")
```
````

### Blockquotes

```markdown
> This is a blockquote. Use it for callouts or emphasis.
```

---

## Project Structure Reference

```
├── content/                  # Markdown content (blog, projects, pages)
├── functions/api/            # Pages Functions: feedback relay, account-deletion relay, request form (see above)
├── public/images/            # Static images referenced by content
├── src/
│   ├── app/                  # Next.js App Router pages
│   │   ├── layout.tsx        # Root layout (fonts, theme, header/footer)
│   │   ├── page.tsx          # Homepage
│   │   ├── about/page.tsx    # About (reads content/pages/about.md)
│   │   ├── blog/             # Blog listing, [slug] detail, tags/[tag] pages and feeds
│   │   ├── contact/page.tsx  # Contact (hardcoded JSX)
│   │   ├── faq/page.tsx      # FAQ (reads content/pages/faq.md)
│   │   ├── projects/         # Projects listing, [slug] detail and per-project feeds
│   │   ├── privacy/          # [slug] policies from content/, <app>/delete-account/ pages
│   │   ├── requests/page.tsx # Request form (unlisted, needs an access code)
│   │   ├── not-found.tsx     # Custom 404 (exported as out/404.html)
│   │   ├── feed.xml/route.ts # Site-wide RSS feed of published posts
│   │   ├── sitemap.ts        # sitemap.xml, built from content/
│   │   └── robots.ts         # robots.txt
│   ├── components/           # Header, Footer, PostList, TagList, RssLink, DeleteAccountForm, RequestForm, theme and JSON-LD components
│   └── lib/
│       ├── content.ts        # Content loading and checks, tags, posts, markdown parsing
│       ├── feed.ts           # Shared RSS builder and feed/tag URL helpers
│       ├── request-form.ts   # Request form choices and limits, shared with its Function
│       ├── site.ts           # Site URL, name, author and social profile constants
│       └── seo.ts            # Open Graph, alternates and JSON-LD helpers
├── scripts/og/               # Source SVG for the social sharing image
├── zz-project-documentation/ # Internal design docs, drafts, style guide
├── next.config.mjs           # Static export config
├── package.json
└── tsconfig.json
```

### App icons

App pages such as `/apps/cheesy-scribe/` show the app's icon, but the icon is all-rights-reserved brand art owned by the app's own repository, so it is never committed here. `scripts/fetch-app-icons.mjs` runs as npm's `prebuild` step (so on every `npm run build`: locally, in CI and on Cloudflare Pages) and downloads each icon from the app repo's `main` branch to `public/apps/<slug>/icon.png`, which `.gitignore` excludes. A failed download stops the build. An icon already on disk is kept, so offline builds work; set `APP_ICONS_REFRESH=1` to fetch it again. `npm run dev` does not fetch, so run a build once before working on those pages. To add an app, add a row to the table at the top of the script.

## License

Apache-2.0 — see [`LICENSE`](LICENSE). Image assets (logos, icons,
illustrations, screenshots) are **not** covered and are all rights reserved;
see [`NOTICE`](NOTICE).

## Design System

### Colors

| Token | Light | Dark | Usage |
|-------|-------|------|-------|
| Purple Primary | `#6b46c1` | `#a855f7` | Headers, brand accents |
| Purple Secondary | `#7c3aed` | `#8b5cf6` | Interactive elements, links |
| Text Primary | `#334155` | `#e2e8f0` | Body text |
| Text Secondary | `#64748b` | `#cbd5e1` | Subtitles, captions |

### Typography

- **Poppins** — Headers, navigation, UI labels
- **Source Serif 4** — Body text, markdown prose
- **JetBrains Mono** — Code blocks and inline code

---

## Troubleshooting

### Build fails after adding content

- Check that all **required frontmatter fields** are present (see reference tables above)
- Verify frontmatter uses valid YAML syntax (strings in quotes, arrays in brackets)
- Make sure the `---` delimiters are on their own lines with no extra whitespace
- `tag "x" is not defined in content/tags.yml`: add the tag to `tags.yml` or fix the spelling in the post
- `project "x" doesn't match a file in content/projects/`: use the project's filename without `.md`. The error lists the valid names
- `frontmatter key "Projects" must be lowercase`: frontmatter keys are case-sensitive

### Images not showing

- Confirm the file exists in `public/images/` at the exact path you referenced
- Remember to omit `public` from the path — use `/images/...` not `public/images/...`
- Check for case-sensitivity in filenames (Linux/Cloudflare are case-sensitive)

### New page not appearing

- The filename determines the URL slug — check for typos
- For blog posts, verify `status` is set to `"published"` (drafts are hidden from listings)
- Run `npm run build` to confirm the route is generated (check `out/` directory)

### Content not updating on the live site

- Confirm your pull request was merged into `main`; only `main` deploys to the live site
- Check the Cloudflare Pages dashboard for build status and any build errors
