import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { run } from './scenario.js';

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ['/settings.js', ['settings.js', 'text/javascript']],
  ['/dashboard.js', ['dashboard.js', 'text/javascript']],
]);

export function handle(req, res) {
  return respond(req, res).catch((error) => {
    res.writeHead(error instanceof RangeError ? 400 : 500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: error instanceof RangeError ? error.message : 'The comparison failed.' }));
  });
}

async function respond(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (req.method !== 'GET') {
    res.writeHead(405, { Allow:'GET' }).end();
    return;
  }
  if (url.pathname === '/api/run') {
    const inputs = Object.fromEntries(url.searchParams);
    if (Object.keys(inputs).length !== url.searchParams.size) throw new RangeError('Use one value for each setting.');
    const body = JSON.stringify(await run(inputs));
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(body);
    return;
  }
  const asset = assets.get(url.pathname);
  if (!asset) {
    res.writeHead(404).end();
    return;
  }
  const [filename, contentType] = asset;
  const content = await readFile(new URL('./web/' + filename, import.meta.url));
  res.writeHead(200, { 'Content-Type': contentType + '; charset=utf-8', 'X-Content-Type-Options':'nosniff' }).end(content);
}

const port = process.env.PORT === undefined ? 8100 : Number(process.env.PORT);
createServer(handle).listen(port, '127.0.0.1', () => console.log('Listening on http://127.0.0.1:' + port));
