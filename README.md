# Not At All Indoor Adventures

Website for a fishing guide service in Nipigon, Ontario. Built with [Eleventy](https://www.11ty.dev/) and hosted on Cloudflare Pages.

## Run it locally

Requires Node.js 18 or newer.

```sh
npm install
npm start        # dev server at http://localhost:8080
npm run build    # production build into _site/
```

## Cloudflare Pages settings

- Build command: `npm run build`
- Build output directory: `_site`

## Where things live

| What | File |
| --- | --- |
| Business info (phone, email, site URL, socials, boat, meeting point) | `src/_data/site.json` |
| Trips and prices | `src/_data/trips.json` |
| Navigation links | `src/_data/nav.json` |
| Species pages (front matter holds the season months, nickname, card text) | `src/species/*.md` |
| Fishing reports | `src/reports/*.md` |
| Styles | `src/assets/css/site.css` |
| Page templates | `src/_includes/layouts/` |
| Shared pieces (header, footer, cards) | `src/_includes/partials/` |

`llms.txt`, `robots.txt`, `sitemap.xml` and the schema.org data are generated from the data files, so they never drift from the site.

## Add a fishing report

Create `src/reports/<month>-<year>.md`:

```md
---
title: March 2026 Report
heading: "Short headline"
date: 2026-03-15
waters: Lake Nipigon
conditions: "One line on ice / water conditions."
summary: "Two-sentence summary. Shown on the reports list, home page and llms.txt."
targets: [Lake Trout, Northern Pike]
description: "Search-result description."
---
Report body in Markdown.
```

## Change a price or phone number

Edit `src/_data/trips.json` or `src/_data/site.json`. Every page, the structured data and `llms.txt` update from there.

## Switch to a custom domain

Once the domain is connected in Cloudflare Pages, change `url` in `src/_data/site.json`.
