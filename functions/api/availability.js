// GET /api/availability?from=YYYY-MM-DD&to=YYYY-MM-DD
//
// Returns, for every day in the range, which location Gord is in and the
// status of each time slot (morning / afternoon / evening):
//   "open"    - inside a location's season and nothing on the calendar
//   "booked"  - overlaps a busy time in Google Calendar
//   "past"    - already started
//   "unknown" - Google Calendar is configured but couldn't be read
//
// Season dates and slot times come from the site's data files. Busy times
// come from Google Calendar's free/busy API, so event titles and details
// never leave Google.
//
// Cloudflare Pages environment variables (Settings > Variables and Secrets):
//   GOOGLE_SERVICE_ACCOUNT_EMAIL  service account email
//   GOOGLE_PRIVATE_KEY            its private key (secret), PEM text
//   GOOGLE_CALENDAR_IDS           comma-separated calendar IDs to check
// Without them, every in-season slot shows as open (live: false).

import locations from "../../src/_data/locations.json";
import booking from "../../src/_data/booking.json";

const DAY_MS = 86400000;
const CACHE_SECONDS = 300;
const MAX_DAYS = 200;

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  const cache = typeof caches !== "undefined" ? caches.default : null;
  if (cache) {
    const hit = await cache.match(request);
    if (hit) return hit;
  }

  const year = booking.seasonYear;
  const seasons = locations.map((l) => ({
    id: l.id,
    timeZone: l.timeZone,
    start: `${year}-${l.season.start}`,
    end: `${year}-${l.season.end}`,
  }));
  const seasonStart = seasons.map((s) => s.start).sort()[0];
  const seasonEnd = seasons.map((s) => s.end).sort().slice(-1)[0];

  const from = validDate(url.searchParams.get("from")) || seasonStart;
  let to = validDate(url.searchParams.get("to")) || seasonEnd;
  if (daysBetween(from, to) > MAX_DAYS) to = addDays(from, MAX_DAYS);
  if (to < from) return json({ error: "'to' must be on or after 'from'" }, 400);

  // Build the list of slots in range, each with its UTC start/end
  const days = [];
  const slots = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const season = seasons.find((s) => date >= s.start && date <= s.end);
    const day = { date, location: season ? season.id : null, slots: {} };
    days.push(day);
    if (!season) continue;
    for (const slot of booking.slots) {
      const start = zonedToUtc(date, slot.start, season.timeZone);
      const end = zonedToUtc(date, slot.end, season.timeZone);
      slots.push({ day, id: slot.id, start, end });
    }
  }

  // Busy times from Google Calendar
  let live = false;
  let busy = [];
  let error = null;
  const configured = env.GOOGLE_SERVICE_ACCOUNT_EMAIL && env.GOOGLE_PRIVATE_KEY && env.GOOGLE_CALENDAR_IDS;
  if (configured && slots.length) {
    try {
      busy = await fetchBusy(env, slots[0].start, slots[slots.length - 1].end);
      live = true;
    } catch (e) {
      error = "Live calendar unavailable";
      console.error("availability: google calendar error", e && e.message);
    }
  }

  const now = Date.now();
  for (const s of slots) {
    let status = "open";
    if (s.start.getTime() <= now) status = "past";
    else if (configured && !live) status = "unknown";
    else if (busy.some((b) => b.start < s.end && b.end > s.start)) status = "booked";
    s.day.slots[s.id] = status;
  }

  const body = {
    year,
    live,
    error,
    generatedAt: new Date(now).toISOString(),
    slots: booking.slots.map(({ id, label, display }) => ({ id, label, display })),
    days,
  };

  const response = json(body, 200, {
    "Cache-Control": `public, max-age=${live ? CACHE_SECONDS : 60}`,
  });
  if (cache && !error) context.waitUntil(cache.put(request, response.clone()));
  return response;
}

// ---- Google Calendar ------------------------------------------------------

async function fetchBusy(env, timeMin, timeMax) {
  const token = await getAccessToken(env);
  const ids = env.GOOGLE_CALENDAR_IDS.split(",").map((s) => s.trim()).filter(Boolean);
  const res = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      items: ids.map((id) => ({ id })),
    }),
  });
  if (!res.ok) throw new Error(`freeBusy HTTP ${res.status}`);
  const data = await res.json();

  const busy = [];
  for (const id of ids) {
    const cal = data.calendars && data.calendars[id];
    if (!cal || (cal.errors && cal.errors.length)) {
      throw new Error(`calendar ${id}: ${cal && cal.errors ? cal.errors.map((e) => e.reason).join(",") : "missing"}`);
    }
    for (const b of cal.busy || []) busy.push({ start: new Date(b.start), end: new Date(b.end) });
  }
  return busy;
}

async function getAccessToken(env) {
  const iat = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const claims = {
    iss: env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    scope: "https://www.googleapis.com/auth/calendar.readonly",
    aud: "https://oauth2.googleapis.com/token",
    iat,
    exp: iat + 3600,
  };
  const unsigned = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToDer(env.GOOGLE_PRIVATE_KEY),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
  const jwt = `${unsigned}.${b64url(new Uint8Array(sig))}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
  });
  if (!res.ok) throw new Error(`token HTTP ${res.status}`);
  return (await res.json()).access_token;
}

function pemToDer(pem) {
  // Accept the key with real newlines or with literal "\n" (as pasted from the JSON key file)
  const b64 = pem
    .replace(/\\n/g, "\n")
    .replace(/-----(BEGIN|END) PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

function b64url(input) {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// ---- Dates ----------------------------------------------------------------

function validDate(s) {
  return s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)) ? s : null;
}
function addDays(date, n) {
  return new Date(Date.parse(date + "T00:00:00Z") + n * DAY_MS).toISOString().slice(0, 10);
}
function daysBetween(a, b) {
  return Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS);
}

// "2027-06-20" + "07:00" in "America/Toronto" -> the matching UTC Date
export function zonedToUtc(date, time, timeZone) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const asUtc = Date.UTC(y, m - 1, d, hh, mm);
  let utc = asUtc - tzOffset(asUtc, timeZone);
  // Re-check once in case the guess crossed a DST change
  utc = asUtc - tzOffset(utc, timeZone);
  return new Date(utc);
}

function tzOffset(utcMs, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  const local = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return local - Math.floor(utcMs / 1000) * 1000;
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}
