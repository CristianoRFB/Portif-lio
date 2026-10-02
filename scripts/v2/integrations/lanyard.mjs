import { AUDIENCE_POLICIES, ENTRY_SOURCES, LANYARD_CONFIG } from "../data.mjs";

function cleanText(value, limit = 180) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, limit) : "";
}

function spotifyArtwork(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && parsed.hostname === "i.scdn.co" ? parsed.href : "";
  } catch { return ""; }
}

function spotifyTrackUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && parsed.hostname === "open.spotify.com" && /^\/track\/[^/]+$/.test(parsed.pathname) ? parsed.href : "";
  } catch { return ""; }
}

function normalizeSpotify(activity) {
  const title = cleanText(activity?.title ?? activity?.song);
  const artist = cleanText(activity?.artist);
  const imageUrl = spotifyArtwork(activity?.imageUrl ?? activity?.album_art_url);
  const trackUrl = activity?.track_id ? `https://open.spotify.com/track/${encodeURIComponent(activity.track_id)}` : spotifyTrackUrl(activity?.trackUrl);
  if (!title || !artist || !imageUrl || !trackUrl || activity?.isListening === false) return null;
  return { title, artist, album: cleanText(activity?.album), imageUrl, trackUrl, isListening: true };
}

export async function loadPresenceActivity(options = {}) {
  const source = ENTRY_SOURCES[String(options.source ?? "discord").toLowerCase()];
  if (!source || !AUDIENCE_POLICIES[source.policyId]?.integrations.lanyardSpotify) return null;
  const explicitUserId = options.userId ?? LANYARD_CONFIG.userId;
  const directConfigured = /^\d{17,20}$/.test(explicitUserId);
  if (!options.enabled && !directConfigured) return null;

  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== "function") return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 3500);
  try {
    const endpoint = directConfigured
      ? `https://api.lanyard.rest/v1/users/${encodeURIComponent(explicitUserId)}`
      : `/api/integrations/lanyard?source=${source.id.toLowerCase()}`;
    const response = await fetchImpl(endpoint, {
      signal: controller.signal,
      credentials: directConfigured ? "omit" : "same-origin",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;
    const payload = await response.json();
    if (directConfigured ? !payload?.success : payload?.ok !== true || payload?.available !== true) return null;
    const data = directConfigured ? payload.data : payload;
    const status = ["online", "idle", "dnd", "offline"].includes(data?.status ?? data?.discord_status) ? data.status ?? data.discord_status : null;
    const candidateActivity = directConfigured
      ? data?.activities?.find((activity) => activity.type === 0 && activity.name)
      : data?.activity;
    const activityName = cleanText(candidateActivity?.name);
    return {
      status,
      activity: activityName ? { name: activityName, type: typeof candidateActivity.type === "number" ? candidateActivity.type : null } : null,
      spotify: normalizeSpotify(data?.spotify),
    };
  } catch { return null; } finally { clearTimeout(timeout); }
}

export async function loadSpotifyActivity(options = {}) {
  const presence = await loadPresenceActivity(options);
  return presence?.spotify || null;
}
