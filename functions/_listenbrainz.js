const lookupCache = new Map();
const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function textsMatch(a, b) {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb) return false;
  return na === nb || na.includes(nb) || nb.includes(na);
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 3000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function checkCoverArtArchive(releaseMbid) {
  if (!releaseMbid) return null;
  const url = `https://coverartarchive.org/release/${encodeURIComponent(releaseMbid)}/front-500`;
  try {
    const res = await fetchWithTimeout(url, { method: 'HEAD' }, 2500);
    return res.ok ? url : null;
  } catch {
    return null;
  }
}

async function lookupListenBrainzMetadata(artist, track, album, token) {
  const params = new URLSearchParams({
    artist_name: artist,
    recording_name: track,
    metadata: 'true',
  });
  if (album) params.set('release_name', album);

  try {
    const res = await fetchWithTimeout(
      `https://api.listenbrainz.org/1/metadata/lookup/?${params.toString()}`,
      { headers: { Authorization: `Token ${token}` } },
      3000
    );
    if (!res.ok) return { image: null, durationMs: null };
    const data = await res.json();
    const rawLen = Number(data?.metadata?.recording?.length);
    const durationMs = Number.isFinite(rawLen) && rawLen > 0 ? rawLen : null;
    const image = data?.release_mbid ? await checkCoverArtArchive(data.release_mbid) : null;
    return { image, durationMs };
  } catch {
    return { image: null, durationMs: null };
  }
}

async function lookupItunesMetadata(artist, track, album) {
  const term = `${artist} ${track}`.trim();
  if (!term) return { image: null, durationMs: null };

  const params = new URLSearchParams({
    term,
    entity: 'song',
    limit: '5',
  });

  try {
    const res = await fetchWithTimeout(`https://itunes.apple.com/search?${params.toString()}`, {}, 3000);
    if (!res.ok) return { image: null, durationMs: null };
    const data = await res.json();
    const results = Array.isArray(data?.results) ? data.results : [];

    const match = results.find((item) => {
      if (!item?.artworkUrl100) return false;
      const artistMatches = textsMatch(item.artistName, artist);
      const trackMatches = textsMatch(item.trackName, track);
      const albumMatches = album && textsMatch(item.collectionName, album);
      return artistMatches && (trackMatches || albumMatches);
    });

    if (!match) return { image: null, durationMs: null };
    const image = String(match.artworkUrl100).replace(/100x100bb/i, '600x600bb');
    const dur = Number(match.trackTimeMillis);
    const durationMs = Number.isFinite(dur) && dur > 0 ? dur : null;
    return { image, durationMs };
  } catch {
    return { image: null, durationMs: null };
  }
}

function extractYoutubeThumbnail(originUrl) {
  if (typeof originUrl !== 'string' || !originUrl) return null;
  try {
    const parsed = new URL(originUrl);
    const host = parsed.hostname.toLowerCase();
    let videoId = null;
    if (host.includes('youtube.com')) {
      videoId = parsed.searchParams.get('v');
    } else if (host === 'youtu.be') {
      videoId = parsed.pathname.slice(1).split('/')[0] || null;
    }
    if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    }
  } catch {}
  return null;
}

function getCachedMetadata(key) {
  const entry = lookupCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > CACHE_TTL_MS) {
    lookupCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCachedMetadata(key, value) {
  if (lookupCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = lookupCache.keys().next().value;
    if (oldestKey !== undefined) lookupCache.delete(oldestKey);
  }
  lookupCache.set(key, { value, cachedAt: Date.now() });
}

async function resolveArtworkAndDuration(metadata, token) {
  const additionalInfo = metadata.additional_info || {};
  const mbidMapping = metadata.mbid_mapping || {};
  const artist = metadata.artist_name || 'Unknown Artist';
  const track = metadata.track_name || 'Unknown Track';
  const album = metadata.release_name || '';

  const rawDuration = Number(additionalInfo.duration);
  let durationMs = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration * 1000 : null;

  const directArt =
    (typeof additionalInfo.coverart === 'string' && /^https?:\/\//i.test(additionalInfo.coverart) && additionalInfo.coverart) ||
    (typeof additionalInfo.art === 'string' && /^https?:\/\//i.test(additionalInfo.art) && additionalInfo.art) ||
    null;
  if (directArt) {
    return { image: directArt, durationMs };
  }

  if (mbidMapping.caa_release_mbid) {
    const caaUrl = mbidMapping.caa_id
      ? `https://coverartarchive.org/release/${encodeURIComponent(mbidMapping.caa_release_mbid)}/${encodeURIComponent(String(mbidMapping.caa_id))}-500.jpg`
      : `https://coverartarchive.org/release/${encodeURIComponent(mbidMapping.caa_release_mbid)}/front-500`;
    return { image: caaUrl, durationMs };
  }

  const cacheKey = `${normalizeText(artist)}:::${normalizeText(track)}:::${normalizeText(album)}`;
  const cached = getCachedMetadata(cacheKey);
  if (cached) {
    return {
      image: cached.image || extractYoutubeThumbnail(additionalInfo.origin_url) || undefined,
      durationMs: durationMs ?? cached.durationMs ?? null,
    };
  }

  let image = null;
  const directReleaseMbid = additionalInfo.release_mbid || mbidMapping.release_mbid;
  if (directReleaseMbid) {
    image = await checkCoverArtArchive(directReleaseMbid);
  }

  if (!image || !durationMs) {
    const lbLookup = await lookupListenBrainzMetadata(artist, track, album, token);
    if (!image && lbLookup.image) image = lbLookup.image;
    if (!durationMs && lbLookup.durationMs) durationMs = lbLookup.durationMs;
  }

  if (!image || !durationMs) {
    const itunesLookup = await lookupItunesMetadata(artist, track, album);
    if (!image && itunesLookup.image) image = itunesLookup.image;
    if (!durationMs && itunesLookup.durationMs) durationMs = itunesLookup.durationMs;
  }

  setCachedMetadata(cacheKey, { image, durationMs });

  if (!image) {
    image = extractYoutubeThumbnail(additionalInfo.origin_url);
  }

  return {
    image: image || undefined,
    durationMs,
  };
}

export async function resolveListenBrainzNowPlaying(username, token) {
  if (!username || !token) {
    return {
      status: 404,
      body: { error: 'ListenBrainz is not configured on the server.' },
    };
  }

  const headers = { Authorization: `Token ${token}` };
  const encodedUsername = encodeURIComponent(username);
  const [playingResponse, listensResponse] = await Promise.all([
    fetch(`https://api.listenbrainz.org/1/user/${encodedUsername}/playing-now`, { headers }),
    fetch(`https://api.listenbrainz.org/1/user/${encodedUsername}/listens?count=2`, { headers }),
  ]);

  if (!playingResponse.ok || !listensResponse.ok) {
    const failedResponse = !playingResponse.ok ? playingResponse : listensResponse;
    return {
      status: failedResponse.status,
      body: {
        error: 'ListenBrainz API error',
        details: await failedResponse.text(),
      },
    };
  }

  const [playingData, listensData] = await Promise.all([
    playingResponse.json(),
    listensResponse.json(),
  ]);

  const playingListen = Array.isArray(playingData?.payload?.listens)
    ? playingData.payload.listens[0]
    : null;
  const playingMetadata = playingListen?.track_metadata || null;
  const listens = Array.isArray(listensData?.payload?.listens) ? listensData.payload.listens : [];
  const latestListen = listens[0];
  const metadata = playingMetadata || latestListen?.track_metadata;

  if (!metadata) {
    return {
      status: 404,
      body: { error: 'No recent tracks found.' },
    };
  }

  const additionalInfo = metadata.additional_info || {};
  const isNowPlaying = Boolean(playingMetadata);
  const trackUrl =
    typeof additionalInfo.origin_url === 'string'
      ? additionalInfo.origin_url
      : `https://listenbrainz.org/user/${encodedUsername}/`;
  const latestListenTimestamp = latestListen?.listened_at
    ? Number(latestListen.listened_at) * 1000
    : null;

  const { image, durationMs } = await resolveArtworkAndDuration(metadata, token);

  return {
    status: 200,
    body: {
      track: {
        artist: metadata.artist_name || 'Unknown Artist',
        name: metadata.track_name || 'Unknown Track',
        album: metadata.release_name || '',
        url: trackUrl,
        image,
        isNowPlaying,
        timestamp: isNowPlaying ? null : latestListenTimestamp,
        durationMs,
        fetchedAt: Date.now(),
        prevScrobbleAt: isNowPlaying ? latestListenTimestamp : null,
      },
      username,
    },
  };
}
