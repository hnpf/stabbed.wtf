import express from 'express';
import dotenv from 'dotenv';
import { vxaddguestbook, vxlistguestbook, vxreactguestbook, validateGuestbookMessage } from './guestbook_db.js';
import { vxgetblogreactions, vxgetallblogreactions, vxreactblogpost } from './blog_reactions_db.js';
import { vxgetallmusicanalytics, vxupdatemusicanalytics } from './music_analytics_db.js';

dotenv.config();

const app = express();
app.use(express.json({ limit: '10mb' }));

app.get('/api/music-analytics', (_req, res) => {
  try {
    res.set('Cache-Control', 'no-store').json(vxgetallmusicanalytics());
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/music-analytics', (req, res) => {
  const { trackId, action, delta = 1, emoji } = req.body || {};
  if (typeof trackId !== 'string' || !/^[a-z0-9-]{1,80}$/.test(trackId)) {
    return res.status(400).json({ error: 'Invalid trackId' });
  }
  if (!['listen', 'skip', 'like', 'dislike', 'reaction'].includes(action)) {
    return res.status(400).json({ error: 'Invalid action' });
  }
  if (![1, -1].includes(delta)) return res.status(400).json({ error: 'Invalid delta' });
  if (action === 'reaction' && (typeof emoji !== 'string' || !emoji || emoji.length > 16)) {
    return res.status(400).json({ error: 'Invalid reaction' });
  }

  try {
    const analytics = vxupdatemusicanalytics(trackId, action, delta, emoji);
    res.set('Cache-Control', 'no-store').json({ trackId, ...analytics });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/guestbook', (req, res) => {
  try {
    res.json(vxlistguestbook());
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/guestbook', (req, res) => {
  try {
    const { action, id, emoji, delta, name, message, sticker } = req.body;
    
    // handle action
    if (action === 'react') {
      if (!id || !emoji || typeof emoji !== 'string') {
        return res.status(400).json({ error: 'id and emoji are required for reaction' });
      }
      const updated = vxreactguestbook(id, emoji, typeof delta === 'number' ? delta : 1);
      return res.json(updated || { success: true });
    }

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'message is required and must be a string!' });
    }
    const cleanName = typeof name === 'string' && name.trim() 
      ? name.trim().slice(0, 24) 
      : 'anonymous';
    const cleanMessage = message.trim().slice(0, 200);
    if (!validateGuestbookMessage(cleanMessage)) {
      return res.status(400).json({ error: 'your message contains flagged content. please keep it clean! :(' });
    }
    if (!validateGuestbookMessage(cleanName)) {
      return res.status(400).json({ error: 'your alias contains flagged content. please keep it clean! :(' });
    }
    const cleanSticker = typeof sticker === 'string' && sticker.trim() ? sticker.trim().slice(0, 30) : undefined;
    const entry = vxaddguestbook(cleanName, cleanMessage, cleanSticker);
    res.status(201).json(entry);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/guestbook/react', (req, res) => {
  try {
    const { id, emoji, delta } = req.body;
    if (!id || !emoji || typeof emoji !== 'string') {
      return res.status(400).json({ error: 'id and emoji are required' });
    }
    const updated = vxreactguestbook(id, emoji, typeof delta === 'number' ? delta : 1);
    res.json(updated || { success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/listenbrainz/now-playing', async (req, res) => {
  const username = process.env.LISTENBRAINZ_USERNAME || '';
  const token = process.env.LISTENBRAINZ_TOKEN || '';
  if (!username || !token) {
    return res.status(404).json({ error: 'ListenBrainz is not configured on the server.' });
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
      return res.status(failedResponse.status).json({
        error: 'ListenBrainz API error',
        details: await failedResponse.text(),
      });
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
    if (!metadata) return res.status(404).json({ error: 'No recent tracks found.' });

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

    res.json({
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
    });
  } catch (err: any) {
    console.error('ListenBrainz proxy failed', err);
    res.status(500).json({ error: 'Unable to fetch ListenBrainz playback.' });
  }
});

app.post('/api/report-bug', async (req, res) => {
  try {
    const { title, description, screenshot, url, userAgent } = req.body;

    if (!title || !description) {
      return res.status(400).json({ error: 'Title and description are required!' });
    }

    const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
    if (!webhookUrl) {
      console.warn('DISCORD WEBHOOK URL is not set in the environment variables!!');
      return res.status(500).json({ error: 'Bug reporting is currently misconfigured. The Webhook URL is missing!!!' });
    }

    const formData = new FormData();
    const embed: any = {
      title: `Bug Report: ${title.slice(0, 256)}`,
      description: description.slice(0, 2048),
      color: 16729344, // #FF4500
      fields: [
        { name: 'URL', value: url ? url.slice(0, 1024) : 'Unknown', inline: true },
        { name: 'User Agent', value: userAgent ? userAgent.slice(0, 1024) : 'Unknown', inline: true }
      ],
      timestamp: new Date().toISOString()
    };

    if (screenshot && typeof screenshot === 'string' && screenshot.startsWith('data:')) {
      const matches = screenshot.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        const contentType = matches[1];
        const base64Data = matches[2];
        const extension = contentType.split('/')[1] || 'png';
        const filename = `screenshot.${extension}`;
        
        const buffer = Buffer.from(base64Data, 'base64');
        const blob = new Blob([buffer], { type: contentType });
        formData.append('files[0]', blob, filename);
        
        embed.image = { url: `attachment://${filename}` };
      }
    }

    formData.append('payload_json', JSON.stringify({
      embeds: [embed]
    }));

    const response = await fetch(webhookUrl, {
      method: 'POST',
      body: formData
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Discord webhook error:', errText);
      return res.status(response.status).json({ error: `Discord API error: ${response.statusText}` });
    }

    res.status(200).json({ message: 'Bug successfully reported!' });
  } catch (err: any) {
    console.error('Report bug error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/blog-reactions?slug=... OR /api/blog-reactions (all)
app.get('/api/blog-reactions', (req, res) => {
  try {
    const slug = typeof req.query.slug === 'string' ? req.query.slug : null;
    if (slug) {
      res.json({ slug, reactions: vxgetblogreactions(slug) });
    } else {
      res.json(vxgetallblogreactions());
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/blog-reactions { slug, emoji, delta }
app.post('/api/blog-reactions', (req, res) => {
  try {
    const { slug, emoji, delta } = req.body;
    if (!slug || typeof slug !== 'string' || !emoji || typeof emoji !== 'string') {
      return res.status(400).json({ error: 'slug and emoji are required' });
    }
    const reactions = vxreactblogpost(slug, emoji, typeof delta === 'number' ? delta : 1);
    res.json({ slug, reactions });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('*', async (req, res, next) => {
  const userAgent = (req.headers['user-agent'] || '').toLowerCase();
  const accept = (req.headers['accept'] || '').toLowerCase();
  const isCli =
    req.query.curl !== undefined ||
    req.query.cli !== undefined ||
    req.query.format === 'text' ||
    /curl|wget|httpie|fetch|libcurl/i.test(userAgent) ||
    (accept.includes('text/plain') && !accept.includes('text/html'));

  if (!isCli) {
    return next();
  }

  try {
    const terminal = await import('../functions/_terminal.js');
    const pathname = req.path.replace(/\/+$/, '') || '/';

    if (pathname === '/' || pathname === '') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(terminal.renderHome());
    }
    if (pathname === '/help') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(terminal.renderHelp());
    }
    if (pathname === '/about' || pathname === '/info' || pathname === '/readme') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(terminal.renderAbout());
    }
    if (pathname === '/socials' || pathname === '/links') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(terminal.renderSocials());
    }
    if (pathname === '/blog') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(terminal.renderBlogList());
    }
    if (pathname.startsWith('/blog/')) {
      const slug = pathname.slice('/blog/'.length);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(terminal.renderBlogPost(slug));
    }
    if (pathname === '/projects') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(terminal.renderProjects());
    }
    if (pathname === '/music' || pathname === '/albums') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(terminal.renderMusic());
    }
    if (pathname === '/now-playing' || pathname === '/nowplaying') {
      const text = await terminal.renderNowPlaying(process.env);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(text);
    }
    if (pathname === '/ping') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send('pong\n');
    }
    if (pathname === '/ip') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(`${req.ip || '127.0.0.1'}\n`);
    }
    if (pathname === '/fsh' || pathname === '/fish') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(terminal.renderFsh());
    }
    if (pathname === '/json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.send(terminal.renderJson());
    }

    res.status(404);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.send(`\n  \x1b[38;5;212m404 Not Found: "${pathname}"\x1b[0m\n  \x1b[38;5;246mType\x1b[0m \x1b[38;5;120mcurl stabbed.wtf/help\x1b[0m \x1b[38;5;246mto see all available terminal endpoints.\x1b[0m\n\n`);
  } catch (err: any) {
    console.error('Terminal CLI API error:', err);
    return next();
  }
});

app.get('/api/proxy-image', async (req, res) => {
  const targetUrl = req.query.url;
  if (typeof targetUrl !== 'string' || !/^https?:\/\//i.test(targetUrl)) {
    return res.status(400).json({ error: 'Invalid URL' });
  }

  try {
    const upstream = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: 'Failed to fetch image' });
    }

    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Content-Type', contentType);
    res.set('Cache-Control', 'public, max-age=86400');
    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.send(buffer);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3001;

if (process.env.NODE_ENV !== 'production' || process.mainModule?.filename === import.meta.filename) {
  app.listen(PORT, () => {
    console.log(`api running on http://localhost:${PORT}`);
  });
}

export default app;
