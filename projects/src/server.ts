import { createServer } from 'http';
import { parse } from 'url';
import next from 'next';

const dev = process.env.COZE_PROJECT_ENV !== 'PROD';
const hostname = process.env.HOSTNAME || 'localhost';
const port = parseInt(process.env.PORT || '5000', 10);
// Prod behind nginx: bind loopback only. Do not use process.env.HOSTNAME
// (systemd/OS sets it to the machine name, e.g. Aliyun iZ…).
const listenHost =
  process.env.HOST ||
  (process.env.COZE_PROJECT_ENV === 'PROD' ? '127.0.0.1' : undefined);

// Prefer webpack in local/custom-server dev. Turbopack's filesystem cache under
// iCloud-synced paths frequently corrupts (SST/meta panics → API 404/500).
const useWebpack =
  process.env.HA2_USE_WEBPACK === '1' ||
  (dev && process.env.HA2_USE_TURBOPACK !== '1');

// Create Next.js app
const app = next({
  dev,
  hostname,
  port,
  ...(useWebpack ? { webpack: true } : {}),
});
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url!, true);
      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error('Error occurred handling', req.url, err);
      res.statusCode = 500;
      res.end('Internal server error');
    }
  });
  server.once('error', err => {
    console.error(err);
    process.exit(1);
  });
  const onListen = () => {
    console.log(
      `> Server listening at http://${listenHost || hostname}:${port} as ${
        dev ? 'development' : process.env.COZE_PROJECT_ENV
      }`,
    );
    if (process.env.COZE_PROJECT_ENV === 'PROD') {
      const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
      const token = process.env.HA2_INTERNAL_TOKEN || 'ha2-local-cron';
      const tick = async () => {
        try {
          await fetch(
            `http://127.0.0.1:${port}${basePath}/api/today/proactive/dispatch`,
            { method: 'POST', headers: { 'x-ha2-internal': token } },
          );
        } catch {
          /* proactive dispatch is best-effort */
        }
      };
      setTimeout(() => { void tick(); }, 8000);
      setInterval(() => { void tick(); }, 10 * 60 * 1000);
    }
  };
  if (listenHost) {
    server.listen(port, listenHost, onListen);
  } else {
    server.listen(port, onListen);
  }
});
