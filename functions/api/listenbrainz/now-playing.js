import { resolveListenBrainzNowPlaying } from '../../_listenbrainz.js';

export async function onRequestGet(context) {
  const { env } = context;
  const username = env.LISTENBRAINZ_USERNAME || '';
  const token = env.LISTENBRAINZ_TOKEN || '';

  try {
    const result = await resolveListenBrainzNowPlaying(username, token);
    const headers = { 'Content-Type': 'application/json' };
    if (result.status === 200) {
      headers['Cache-Control'] = 'public, max-age=3, s-maxage=3';
    }
    return new Response(JSON.stringify(result.body), {
      status: result.status,
      headers,
    });
  } catch (err) {
    console.error('ListenBrainz proxy failed', err);
    return new Response(
      JSON.stringify({ error: 'Unable to fetch ListenBrainz playback.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
