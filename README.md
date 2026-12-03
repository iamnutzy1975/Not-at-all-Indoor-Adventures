# Not At All Indoor Adventures

Website for Captain Gord Nuttall's guided fishing trips and boat tours in three locations: Edmonton (AB), Nipigon (ON) and Invermere (BC). One guide, one boat, one location at a time. Built with [Eleventy](https://www.11ty.dev/) and hosted on Cloudflare Pages, with one Pages Function for live availability from Google Calendar.

## Run it locally

Requires Node.js 18 or newer.

```sh
npm install
npm start        # dev server at http://localhost:8080
npm run build    # production build into _site/
```

The Eleventy dev server doesn't run Cloudflare Functions, so locally the availability calendar falls back to the season schedule and shows every slot as "Ask". To test the function too, build and run `npx wrangler pages dev _site`.

## Cloudflare Pages settings

- Build command: `npm run build`
- Build output directory: `_site`
- Functions: `functions/` is picked up automatically

## How the site is organised

Each location has its own hub page (`/nipigon/`, `/edmonton/`, `/invermere/`), its own species pages (`/nipigon/brook-trout/`), its own colour, and its own season. Reports and photos are tagged with a location, so the reports and gallery pages can filter by location and nothing crosses over.

| What | File |
| --- | --- |
| Locations: season dates, waters, species, meeting point, airport, colour | `src/_data/locations.json` |
| Season year, time slots, pricing, policies | `src/_data/booking.json` |
| Trips and which locations offer them | `src/_data/trips.json` |
| Business info (phone, email, boat, socials, site URL) | `src/_data/site.json` |
| Gallery photos | `src/_data/gallery.json` and `src/assets/photos/` |
| Location hub page text | `src/locations/*.md` |
| Species pages | `src/species/<location>-<species>.md` |
| Fishing reports | `src/reports/*.md` |
| Live availability (Google Calendar) | `functions/api/availability.js` |
| Calendar and booking form scripts | `src/assets/js/availability.js` |
| Old URL redirects | `src/_redirects` |

`llms.txt`, `robots.txt`, `sitemap.xml` and the schema.org data are generated from the data files, so they never drift from the site.

## Next season

1. In `src/_data/booking.json`, change `seasonYear`.
2. In `src/_data/locations.json`, change each location's `season.start` and `season.end` (`"MM-DD"`).

The timeline, calendar, booking form, location pages and `llms.txt` all update from those two files.

## Managing availability (Google Calendar)

Availability is three 4-hour slots a day: morning 7–11, afternoon 12–4, evening 5–9, local time at each location. The season dates decide which location a day belongs to; Google Calendar decides which slots are taken.

**Day to day:** add an event to your Bookings calendar covering the time you're busy. Any event that overlaps a slot marks that slot "Booked" on the site within about 5 minutes.

- A half-day booking: an event from 7 to 11 am (or 12–4, or 5–9).
- A full day: 7 am to 4 pm.
- Taking a day off: an all-day event.

Only free/busy times are read; event titles and details never leave Google. Add your personal calendar to `GOOGLE_CALENDAR_IDS` too if you want personal appointments to block slots.

**One-time setup:**

1. In the [Google Cloud console](https://console.cloud.google.com/), create a project and enable the **Google Calendar API**.
2. Under **IAM & Admin → Service accounts**, create a service account (no roles needed). On its **Keys** tab, add a JSON key and download it.
3. In Google Calendar, create a calendar called "Bookings" (or use an existing one). In its **Settings and sharing → Share with specific people**, add the service account's email with **See only free/busy**. Copy the **Calendar ID** from **Integrate calendar**.
4. In Cloudflare Pages → the project → **Settings → Variables and Secrets**, add for Production:
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL`: the `client_email` from the JSON key
   - `GOOGLE_PRIVATE_KEY` (type **Secret**): the `private_key` from the JSON key, pasted as is
   - `GOOGLE_CALENDAR_IDS`: the calendar ID(s), comma-separated
5. Redeploy. The availability page shows "Live from my calendar" when it's working.

Never commit the JSON key to the repository. If the calendar can't be read, the site shows slots as "Ask" rather than "Open", so nobody is promised a slot by mistake.

## Booking requests

The booking form only offers dates and slots that are open, works out the price, and opens the visitor's email app with the request filled in, addressed to `site.email`. Confirm by replying, then add the event to the Bookings calendar.

## Add a fishing report

Create `src/reports/<yyyy-mm-dd>-<short-name>.md`:

```md
---
title: "Short headline"
date: 2027-06-24
location: nipigon          # edmonton, nipigon or invermere
waters: Nipigon Bay
summary: "Two-sentence summary. Shown on report cards and in llms.txt."
waterTemp: "58°F"
clarity: Clear
air: "Sunny, light west wind"
bait: "Spoons trolled at 2.2 mph"
catches:
  - { species: Lake Trout, count: 6 }
photos:
  - { file: my-photo-name, alt: "Describe the photo" }
---
Report body in Markdown.
```

Photos go in `src/assets/photos/<name>.webp` with a smaller copy in `src/assets/photos/thumbs/<name>.webp`. Report photos appear in the gallery automatically.

## Change a price or phone number

Prices are in `src/_data/booking.json` (`hourlyRate`, `minimumHours`, `extraGuest`). Contact details are in `src/_data/site.json`. Every page, the booking form, the structured data and `llms.txt` update from there.

## Switch to a custom domain

Once the domain is connected in Cloudflare Pages, change `url` in `src/_data/site.json`.
