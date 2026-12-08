import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer, PreviewServer } from 'vite';
import { resolveTrackFromUrl } from './resolveTrack.mjs';

function attachMiddleware(server: ViteDevServer | PreviewServer) {
  server.middlewares.use(
    '/api/resolve-track',
    async (req: IncomingMessage, res: ServerResponse) => {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');

      try {
        const parsedReqUrl = new URL(req.url || '', 'http://localhost');
        const targetUrl = parsedReqUrl.searchParams.get('url');

        if (!targetUrl) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: 'Missing ?url= parameter' }));
          return;
        }

        const result = await resolveTrackFromUrl(targetUrl);
        res.statusCode = 200;
        res.end(JSON.stringify(result));
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to resolve track link';
        res.statusCode = 422;
        res.end(JSON.stringify({ error: message }));
      }
    }
  );
}

export function trackResolverPlugin(): Plugin {
  return {
    name: 'lyric-card-track-resolver',
    configureServer(server) {
      attachMiddleware(server);
    },
    configurePreviewServer(server) {
      attachMiddleware(server);
    },
  };
}
