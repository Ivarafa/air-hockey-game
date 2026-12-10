import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { createServer, request, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStaticHandler } from './staticFiles.ts';

describe('static frontend server', () => {
  let directory: string;
  let server: Server;
  let port: number;

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'air-hockey-static-'));
    await mkdir(join(directory, 'assets'));
    await writeFile(join(directory, 'index.html'), '<html>game</html>');
    await writeFile(join(directory, 'assets', 'game.js'), 'export const game = true;');
    server = createServer(await createStaticHandler(directory));
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing server address');
    port = address.port;
  });

  afterAll(async () => {
    if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  function get(path: string, method = 'GET') {
    return new Promise<{ status: number | undefined; type: string | undefined; body: string }>((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port, path, method }, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => { body += chunk; });
        res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], body }));
        res.on('error', reject);
      });
      req.on('error', reject);
      req.end();
    });
  }

  it('serves the index and built assets with their content types', async () => {
    expect(await get('/')).toEqual({ status: 200, type: 'text/html; charset=utf-8', body: '<html>game</html>' });
    expect(await get('/assets/game.js?v=1')).toEqual({
      status: 200, type: 'text/javascript; charset=utf-8', body: 'export const game = true;',
    });
  });

  it('supports HEAD without sending the file body', async () => {
    expect(await get('/', 'HEAD')).toEqual({ status: 200, type: 'text/html; charset=utf-8', body: '' });
  });

  it('rejects unknown paths, traversal, malformed URLs and unsupported methods', async () => {
    expect((await get('/missing')).status).toBe(404);
    expect((await get('/%2e%2e/package.json')).status).toBe(404);
    expect((await get('/%ZZ')).status).toBe(400);
    expect((await get('/', 'POST')).status).toBe(405);
  });
});
