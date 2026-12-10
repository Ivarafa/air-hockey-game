import { readdir, readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join } from 'node:path';

const CONTENT_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

interface StaticFile {
  content: Buffer;
  contentType: string;
}

export async function createStaticHandler(directory: string) {
  const files = new Map<string, StaticFile>();

  async function loadFiles(folder: string, urlPrefix: string): Promise<void> {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      const url = `${urlPrefix}/${entry.name}`;
      if (entry.isDirectory()) {
        await loadFiles(path, url);
      } else if (entry.isFile()) {
        files.set(url, {
          content: await readFile(path),
          contentType: CONTENT_TYPES[extname(entry.name).toLowerCase()] ?? 'application/octet-stream',
        });
      }
    }
  }

  await loadFiles(directory, '');
  const index = files.get('/index.html');
  if (!index) throw new Error('Frontend build is missing index.html. Run npm run build.');
  files.set('/', index);

  return (req: IncomingMessage, res: ServerResponse): void => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }

    let path: string;
    try {
      path = decodeURIComponent((req.url ?? '').split('?')[0]);
    } catch {
      res.writeHead(400).end('Invalid URL');
      return;
    }

    const file = files.get(path);
    if (!file) {
      res.writeHead(404).end('Not found');
      return;
    }

    res.writeHead(200, {
      'Content-Type': file.contentType,
      'Content-Length': file.content.length,
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(req.method === 'HEAD' ? undefined : file.content);
  };
}
