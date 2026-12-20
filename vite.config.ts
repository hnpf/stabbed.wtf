import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

function getGlobalPfpUrl(): string {
  const pfpDir = path.resolve(__dirname, 'public/photography/pfp');
  const exts = ['webp', 'png', 'jpg', 'jpeg', 'avif', 'svg'];
  try {
    if (fs.existsSync(pfpDir)) {
      const files = fs.readdirSync(pfpDir);
      for (const ext of exts) {
        if (files.includes(`main.${ext}`)) {
          return `/photography/pfp/pfp.${ext}`;
        }
      }
    }
  } catch {}
  return '/photography/pfp/pfp.png';
}

const PUPPY_IMAGE_EXTS = new Set([
  '.webp',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.avif',
  '.svg',
  '.bmp',
  '.jfif',
]);

function formatPuppyName(filename: string): string {
  const base = path.parse(filename).name;
  const cleaned = base.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || filename;
}

function collectPuppyFiles(dir: string, rootDir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectPuppyFiles(fullPath, rootDir, out);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (PUPPY_IMAGE_EXTS.has(ext)) {
        out.push(fullPath);
      }
    }
  }
  return out;
}

function encodePuppySegment(segment: string): string {
  // Use encodeURI so Vite's static server (which uses decodeURI) resolves
  // reserved sub-delims like `,` in filenames instead of returning 404 for `%2C`.
  // Still encode `#` and `?` so browsers don't treat them as fragment/query.
  return encodeURI(segment).replace(/#/g, '%23').replace(/\?/g, '%3F');
}

function puppiesGalleryPlugin() {
  const virtualId = 'virtual:puppies-gallery';
  const resolvedId = '\0' + virtualId;
  const puppiesDir = path.resolve(__dirname, 'public/photography/puppies');
  const photographyDir = path.resolve(__dirname, 'public/photography');

  const metaCache = new Map<
    string,
    { key: string; width: number | null; height: number | null; orientation: 'portrait' | 'landscape' | 'square' }
  >();
  let sharpLoader: Promise<any | null> | null = null;

  const getSharp = () => {
    if (!sharpLoader) {
      sharpLoader = import('sharp')
        .then((mod) => mod.default || mod)
        .catch(() => null);
    }
    return sharpLoader;
  };

  async function scanPuppies() {
    const files = collectPuppyFiles(puppiesDir, puppiesDir);
    const sharp = files.length > 0 ? await getSharp() : null;

    const items = await Promise.all(
      files.map(async (fullPath) => {
        const stat = fs.statSync(fullPath);
        const relPath = path.relative(puppiesDir, fullPath).split(path.sep).join('/');
        const segments = relPath.split('/');
        const filename = segments[segments.length - 1];
        const folder = segments.length > 1 ? segments.slice(0, -1).join(' / ') : null;
        const encodedUrl = `/photography/puppies/${segments.map(encodePuppySegment).join('/')}`;

        const cacheKey = `${stat.mtimeMs}:${stat.size}`;
        let dims = metaCache.get(fullPath);
        if (!dims || dims.key !== cacheKey) {
          let width: number | null = null;
          let height: number | null = null;
          let orientation: 'portrait' | 'landscape' | 'square' = 'square';
          if (sharp) {
            try {
              const meta = await sharp(fullPath).metadata();
              if (meta.width && meta.height) {
                const isRotated = typeof meta.orientation === 'number' && meta.orientation >= 5 && meta.orientation <= 8;
                width = isRotated ? meta.height : meta.width;
                height = isRotated ? meta.width : meta.height;
                const ratio = width / height;
                orientation = ratio > 1.08 ? 'landscape' : ratio < 0.92 ? 'portrait' : 'square';
              }
            } catch {}
          }
          dims = { key: cacheKey, width, height, orientation };
          metaCache.set(fullPath, dims);
        }

        return {
          id: relPath,
          url: encodedUrl,
          filename,
          name: formatPuppyName(filename),
          folder,
          width: dims.width,
          height: dims.height,
          orientation: dims.orientation,
          mtimeMs: Math.round(stat.mtimeMs),
          size: stat.size,
        };
      })
    );

    items.sort((a, b) => b.mtimeMs - a.mtimeMs || a.filename.localeCompare(b.filename));
    return items;
  }

  return {
    name: 'puppies-gallery-plugin',
    resolveId(id: string) {
      if (id === virtualId) return resolvedId;
    },
    async load(id: string) {
      if (id === resolvedId) {
        const items = await scanPuppies();
        return `export default ${JSON.stringify(items)};`;
      }
    },
    configureServer(server: any) {
      const watchTarget = fs.existsSync(puppiesDir) ? puppiesDir : photographyDir;
      server.watcher.add(watchTarget);

      let reloadTimer: ReturnType<typeof setTimeout> | null = null;
      const isInsidePuppies = (filePath: string) => {
        const normalized = path.resolve(filePath);
        return normalized === puppiesDir || normalized.startsWith(puppiesDir + path.sep);
      };

      const scheduleReload = (filePath: string) => {
        if (!isInsidePuppies(filePath)) return;
        if (reloadTimer) clearTimeout(reloadTimer);
        reloadTimer = setTimeout(() => {
          const mod = server.moduleGraph.getModuleById(resolvedId);
          if (mod) {
            server.moduleGraph.invalidateModule(mod);
          }
          server.ws.send({ type: 'full-reload' });
        }, 120);
      };

      server.watcher.on('add', scheduleReload);
      server.watcher.on('unlink', scheduleReload);
      server.watcher.on('change', scheduleReload);
      server.watcher.on('addDir', scheduleReload);
      server.watcher.on('unlinkDir', scheduleReload);
    },
  };
}

function terminalCliPlugin(env: Record<string, string>) {
  return {
    name: 'terminal-cli-plugin',
    configureServer(server: any) {
      server.middlewares.use(async (req: any, res: any, next: any) => {
        const userAgent = (req.headers['user-agent'] || '').toLowerCase();
        const accept = (req.headers['accept'] || '').toLowerCase();
        const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

        const isCli =
          url.searchParams.has('curl') ||
          url.searchParams.has('cli') ||
          url.searchParams.get('format') === 'text' ||
          url.searchParams.has('plain') ||
          /curl|wget|httpie|fetch|libcurl/i.test(userAgent) ||
          (accept.includes('text/plain') && !accept.includes('text/html'));

        if (!isCli || url.pathname.startsWith('/api/') || url.pathname.startsWith('/@') || url.pathname.startsWith('/src/')) {
          return next();
        }

        try {
          const terminal = await import('./functions/_terminal.js');
          const pathname = url.pathname.replace(/\/+$/, '') || '/';

          if (pathname === '/' || pathname === '') {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            return res.end(terminal.renderHome());
          }
          if (pathname === '/help') {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            return res.end(terminal.renderHelp());
          }
          if (pathname === '/about' || pathname === '/info' || pathname === '/readme') {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            return res.end(terminal.renderAbout());
          }
          if (pathname === '/socials' || pathname === '/links') {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            return res.end(terminal.renderSocials());
          }
          if (pathname === '/blog') {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            return res.end(terminal.renderBlogList());
          }
          if (pathname.startsWith('/blog/')) {
            const slug = pathname.slice('/blog/'.length);
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            return res.end(terminal.renderBlogPost(slug));
          }
          if (pathname === '/projects') {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            return res.end(terminal.renderProjects());
          }
          if (pathname === '/music' || pathname === '/albums') {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            return res.end(terminal.renderMusic());
          }
          if (pathname === '/now-playing' || pathname === '/nowplaying') {
            const text = await terminal.renderNowPlaying(env);
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            return res.end(text);
          }
          if (pathname === '/ping') {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            return res.end('pong\n');
          }
          if (pathname === '/ip') {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            return res.end(`${req.socket?.remoteAddress || '127.0.0.1'}\n`);
          }
          if (pathname === '/fsh' || pathname === '/fish') {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            return res.end(terminal.renderFsh());
          }
          if (pathname === '/json') {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            return res.end(terminal.renderJson());
          }

          res.statusCode = 404;
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          return res.end(`\n  \x1b[38;5;212m404 Not Found: "${pathname}"\x1b[0m\n  \x1b[38;5;246mType\x1b[0m \x1b[38;5;120mcurl stabbed.wtf/help\x1b[0m \x1b[38;5;246mto see all available terminal endpoints.\x1b[0m\n\n`);
        } catch (err: any) {
          console.error('Terminal CLI middleware error:', err);
          return next();
        }
      });
    },
  };
}

function imageProxyPlugin() {
  return {
    name: 'image-proxy-plugin',
    configureServer(server: any) {
      server.middlewares.use('/api/proxy-image', async (req: any, res: any) => {
        try {
          const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
          const targetUrl = url.searchParams.get('url');
          if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ error: 'Invalid URL' }));
          }

          const upstream = await fetch(targetUrl, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            },
          });

          if (!upstream.ok) {
            res.statusCode = upstream.status;
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ error: 'Failed to fetch image' }));
          }

          const contentType = upstream.headers.get('content-type') || 'image/jpeg';
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Content-Type', contentType);
          res.setHeader('Cache-Control', 'public, max-age=86400');
          const buffer = Buffer.from(await upstream.arrayBuffer());
          return res.end(buffer);
        } catch (err: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          return res.end(JSON.stringify({ error: err.message }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  
  return {
    plugins: [react(), tailwindcss(), puppiesGalleryPlugin(), terminalCliPlugin(env), imageProxyPlugin()],
    define: {
      '__GLOBAL_PFP__': JSON.stringify(getGlobalPfpUrl()),
      'import.meta.env.VITE_GLOBAL_PFP': JSON.stringify(getGlobalPfpUrl()),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },

    build: {
      chunkSizeWarningLimit: 800,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('react') || id.includes('react-dom')) {
                return 'vendor-react';
              }
              if (id.includes('motion') || id.includes('framer-motion')) {
                return 'vendor-motion';
              }
            }
          },
        },
      },
    },

    server: {
      port: 1337,
      host: '0.0.0.0',
      proxy: {
        '/api': {
          target: env.VITE_API_URL || 'http://localhost:3001',
          changeOrigin: true,
        },
      },
    },
  };
});
