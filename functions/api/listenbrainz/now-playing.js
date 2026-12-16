export async function onRequestGet(context) {
  const { env } = context;
  const username = env.LISTENBRAINZ_USERNAME || '';
  const token = env.LISTENBRAINZ_TOKEN || '';

  if (!username || !token) {
    return new Response(
      JSON.stringify({ error: 'ListenBrainz is not configured on the server.' }),
      { status: 404, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const headers = { Authorization: `Token ${token}` };
    const encodedUsername = encodeURIComponent(username);
    const [playingResponse, listensResponse] = await Promise.all([
      fetch(`https://api.listenbrainz.org/1/user/${encodedUsername}/playing-now`, { headers }),
      fetch(`https://api.listenbrainz.org/1/user/${encodedUsername}/listens?count=2`, { headers }),
    ]);

    if (!playingResponse.ok || !listensResponse.ok) {
      const failedResponse = !playingResponse.ok ? playingResponse : listensResponse;
      return new Response(
        JSON.stringify({ error: 'ListenBrainz API error', details: await failedResponse.text() }),
        { status: failedResponse.status, headers: { 'Content-Type': 'application/json' } }
      );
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
      return new Response(
        JSON.stringify({ error: 'No recent tracks found.' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const additionalInfo = metadata.additional_info || {};
    const isNowPlaying = Boolean(playingMetadata);
    const trackUrl = typeof additionalInfo.origin_url === 'string'
      ? additionalInfo.origin_url
      : `https://listenbrainz.org/user/${encodeURIComponent(username)}/`;
    const releaseMbid = additionalInfo.release_mbid;
    const image = typeof additionalInfo.coverart === 'string'
      ? additionalInfo.coverart
      : typeof additionalInfo.art === 'string'
      ? additionalInfo.art
      : releaseMbid
      ? `https://coverartarchive.org/release/${encodeURIComponent(releaseMbid)}/front-250`
      : undefined;
    const duration = Number(additionalInfo.duration);
    const latestListenTimestamp = latestListen?.listened_at
      ? Number(latestListen.listened_at) * 1000
      : null;

    return new Response(
      JSON.stringify({
        track: {
          artist: metadata.artist_name || 'Unknown Artist',
          name: metadata.track_name || 'Unknown Track',
          album: metadata.release_name || '',
          url: trackUrl,
          image,
          isNowPlaying,
          timestamp: isNowPlaying ? null : latestListenTimestamp,
          durationMs: Number.isFinite(duration) && duration > 0 ? duration * 1000 : null,
          fetchedAt: Date.now(),
          prevScrobbleAt: isNowPlaying ? latestListenTimestamp : null,
        },
        username,
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'public, max-age=3, s-maxage=3',
        },
      }
    );
  } catch (err) {
    console.error('ListenBrainz proxy failed', err);
    return new Response(
      JSON.stringify({ error: 'Unable to fetch ListenBrainz playback.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}