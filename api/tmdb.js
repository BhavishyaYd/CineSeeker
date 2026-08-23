// /api/tmdb.js
// Vercel Serverless Function — proxies movie data requests to TMDB.
//
// Why this exists: TMDB_API_KEY lives only in Vercel's environment variables
// (server-side). The browser never sees it. The frontend calls this endpoint
// instead of api.themoviedb.org directly.
//
// Security measures kept deliberately basic:
//  - only a fixed allow-list of TMDB paths can be requested (no open proxy)
//  - only GET is accepted
//  - a small in-memory rate limit per IP (best-effort; resets on cold start —
//    fine for a portfolio project, swap for Upstash/Vercel KV if you need it
//    to hold up under real traffic)

const ALLOWED_PATHS = [
  /^\/trending\/movie\/(day|week)$/,
  /^\/movie\/popular$/,
  /^\/movie\/top_rated$/,
  /^\/movie\/upcoming$/,
  /^\/discover\/movie$/,
  /^\/search\/movie$/,
  /^\/movie\/\d+$/,
  /^\/movie\/\d+\/credits$/,
  /^\/movie\/\d+\/videos$/,
  /^\/movie\/\d+\/recommendations$/,
];

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const requestLog = new Map(); // ip -> [timestamps]

function isRateLimited(ip) {
  const now = Date.now();
  const timestamps = (requestLog.get(ip) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  timestamps.push(now);
  requestLog.set(ip, timestamps);
  return timestamps.length > RATE_LIMIT_MAX_REQUESTS;
}

function isAllowedPath(path) {
  return ALLOWED_PATHS.some((pattern) => pattern.test(path));
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=1800, stale-while-revalidate=3600");

  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket?.remoteAddress || "unknown";
  if (isRateLimited(ip)) {
    res.status(429).json({ error: "Too many requests, please slow down." });
    return;
  }

  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "Server is missing TMDB_API_KEY configuration." });
    return;
  }

  const { path, ...rest } = req.query;
  if (!path || Array.isArray(path) || !isAllowedPath(path)) {
    res.status(400).json({ error: "Invalid or unsupported TMDB path." });
    return;
  }

  const url = new URL(`https://api.themoviedb.org/3${path}`);
  url.searchParams.set("api_key", apiKey);
  Object.entries(rest).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });

  try {
    const tmdbResponse = await fetch(url.toString());
    const data = await tmdbResponse.json();
    res.status(tmdbResponse.status).json(data);
  } catch (error) {
    res.status(502).json({ error: "Failed to reach TMDB." });
  }
}
