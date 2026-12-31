// Builds one shareable page per song (s/<id>.html) and sitemap.xml from the live Supabase data.
// Run by .github/workflows/share-pages.yml. Uses only the public anon key, read-only.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync, existsSync } from "node:fs";

const cfg = readFileSync("config.js", "utf8");
const pick = k => (cfg.match(new RegExp(k + ':\\s*"([^"]*)"')) || [])[1] || "";
const URL_ = pick("SUPABASE_URL"), KEY = pick("SUPABASE_ANON_KEY");
const SITE = "https://odochmusic.online/";
if (!URL_ || !KEY) { console.log("Demo mode: nothing to build."); process.exit(0); }

const res = await fetch(`${URL_}/rest/v1/songs?select=id,title,artist,username,source,source_other,model,genre,cover_url,created_at&order=created_at.desc&limit=5000`,
  { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
if (!res.ok) { console.error("Supabase error", res.status, await res.text()); process.exit(1); }
const songs = await res.json();
if (!Array.isArray(songs)) { console.error("Unexpected answer from Supabase"); process.exit(1); }
// These songs use the site image in previews: their cover credits another artist.
const SITE_IMAGE = new Set(["8bd8186a-d58d-4d19-937b-e04cff50fc69"]);

const TOOLS = { suno: "Suno", udio: "Udio", elevenlabs: "ElevenLabs Music", riffusion: "Riffusion / Producer.ai", mureka: "Mureka", lyria: "Google Lyria / MusicFX",
  stableaudio: "Stable Audio", musicgen: "Meta MusicGen", boomy: "Boomy", aiva: "AIVA", soundraw: "Soundraw", mubert: "Mubert", loudly: "Loudly", beatoven: "Beatoven.ai", other: "an AI tool" };
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

mkdirSync("s", { recursive: true });
const keep = new Set();
for (const s of songs) {
  const tool = s.source === "other" && s.source_other ? s.source_other : (TOOLS[s.source] || "an AI tool");
  const title = `${s.title} by ${s.artist}`;
  const desc = `Made with ${tool}${s.model ? " " + s.model : ""}${s.genre ? " · " + s.genre : ""}. Listen and help it climb the Odoch AI Music charts.`;
  const img = (!SITE_IMAGE.has(s.id) && s.cover_url) || SITE + "img/social.jpg";
  const app = `${SITE}#song-${s.id}`;
  const ld = { "@context": "https://schema.org", "@type": "MusicRecording", name: s.title, byArtist: { "@type": "MusicGroup", name: s.artist }, genre: s.genre || undefined, url: SITE + `s/${s.id}.html`, image: img, datePublished: s.created_at };
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Odoch AI Music Rankings</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}s/${s.id}.html">
<meta property="og:type" content="music.song"><meta property="og:site_name" content="Odoch AI Music Rankings">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}"><meta property="og:url" content="${SITE}s/${s.id}.html">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<meta http-equiv="refresh" content="3; url=${esc(app)}">
<link rel="icon" type="image/png" href="../img/icon-64.png">
</head><body style="font-family:system-ui,sans-serif;background:#11100f;color:#f6f1ea;text-align:center;padding:40px">
<p><img src="${esc(img)}" alt="" width="240" style="border-radius:12px;max-width:80%"></p>
<h1 style="font-size:24px">${esc(title)}</h1><p>${esc(desc)}</p>
<p><a href="${esc(app)}" style="color:#ff7a59">Play it on Odoch</a></p>
<script>
var q = location.search, r = ""; try { r = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) {}
if (!/[?&](ref|utm_source)=/.test(q) && r && r !== location.hostname) q += (q ? "&" : "?") + "ref=" + encodeURIComponent(r);
location.replace(${JSON.stringify(SITE)} + q + ${JSON.stringify("#song-" + s.id)});</script>
</body></html>
`;
  writeFileSync(`s/${s.id}.html`, html); keep.add(`${s.id}.html`);
}
for (const f of readdirSync("s")) if (f.endsWith(".html") && !keep.has(f)) unlinkSync(`s/${f}`); // removed songs

// Newest song date, not today's, so a run with no new songs changes nothing.
const today = songs.map(s => (s.created_at || "").slice(0, 10)).sort().pop() || new Date().toISOString().slice(0, 10);
const urls = [[SITE, today, "daily", "1.0"], [SITE + "privacy.html", today, "yearly", "0.2"], [SITE + "terms.html", today, "yearly", "0.2"],
  ...songs.map(s => [`${SITE}s/${s.id}.html`, (s.created_at || today).slice(0, 10), "weekly", "0.6"])];
writeFileSync("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, d, f, p]) => `  <url><loc>${u}</loc><lastmod>${d}</lastmod><changefreq>${f}</changefreq><priority>${p}</priority></url>`).join("\n")}\n</urlset>\n`);
console.log(`Built ${songs.length} song pages and sitemap.xml`);
