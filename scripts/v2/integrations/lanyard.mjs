import { LANYARD_CONFIG } from "../data.mjs";

export async function loadSpotifyActivity(options = {}) {
  const userId = options.userId ?? LANYARD_CONFIG.userId;
  if (!/^\d{17,20}$/.test(userId)) return null;

  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 3500);
  try {
    const response = await fetchImpl(`https://api.lanyard.rest/v1/users/${encodeURIComponent(userId)}`, {
      signal: controller.signal,
      credentials: "omit",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;
    const payload = await response.json();
    const activity = payload?.data?.spotify;
    if (!payload?.success || !activity?.track_id || !activity?.album_art_url) return null;

    const title = String(activity.song || "").trim();
    const artist = String(activity.artist || "").trim();
    let artworkUrl;
    try {
      const parsedArtwork = new URL(activity.album_art_url);
      if (parsedArtwork.protocol === "https:" && parsedArtwork.hostname === "i.scdn.co") artworkUrl = parsedArtwork.href;
    } catch {
      return null;
    }
    if (!title || !artist || !artworkUrl) return null;

    return {
      title,
      artist,
      album: String(activity.album || ""),
      imageUrl: artworkUrl,
      trackUrl: `https://open.spotify.com/track/${encodeURIComponent(activity.track_id)}`,
      isListening: true,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
