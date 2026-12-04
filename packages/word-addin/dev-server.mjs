// Dev server of the Word add-in. Listens on https://localhost:3000 only, with the self-signed
// certificate made by dev-cert.ps1, and serves the add-in the way GitHub Pages would host it:
//   - /word/: the add-in's pages (dist/, npm run build -w packages/word-addin);
//   - everything else: the browser converter's site (packages/web/dist/, npm run build:site -w
//     packages/web), whose worker, pandoc.wasm and reference.docx the paste pane uses;
// and, for the ADR 0008 spike harness:
//   - writes every POST /results/<name> to spike-output/<name>-<time>.json (gitignored);
//   - serves /fixtures/<name>.xml: diagrams rendered by @md2nativedocx/core, wrapped in the flat
//     OPC package that Word's insertOoxml() takes.
// Zero dependencies: node:https and the workspace's own core build.
import { createServer } from 'node:https';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderDiagram } from '../core/dist/index.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const certDir = process.env.MD2N_ADDIN_CERT_DIR ?? join(process.env.LOCALAPPDATA ?? here, 'md2nativedocx-addin-dev');
const outDir = join(here, 'spike-output');
const roots = { '/word/': join(here, 'dist'), '/': join(here, '..', 'web', 'dist') };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.docx': 'application/octet-stream', '.map': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.xml': 'application/xml' };

const FIXTURES = {
  flowchart: `flowchart TD
  A[Début] --> B{Valide ?}
  B -- oui --> C[Publier]
  B -- non --> D[Corriger]
  D --> B
  C --> E((Fin))`,
  sequence: `sequenceDiagram
  Alice->>Bob: Bonjour
  Bob-->>Alice: Salut & bienvenue <3`,
};

// Every prefix core's fragments may use, declared on the wrapper's w:document root.
const NS = {
  w: 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  wp: 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing',
  a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
  pic: 'http://schemas.openxmlformats.org/drawingml/2006/picture',
  wpc: 'http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas',
  wpg: 'http://schemas.microsoft.com/office/word/2010/wordprocessingGroup',
  wps: 'http://schemas.microsoft.com/office/word/2010/wordprocessingShape',
  wp14: 'http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing',
  mc: 'http://schemas.openxmlformats.org/markup-compatibility/2006',
};

function flatOpc(fragment) {
  const xmlns = Object.entries(NS).map(([p, uri]) => ` xmlns:${p}="${uri}"`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<?mso-application progid="Word.Document"?>
<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage">
<pkg:part pkg:name="/_rels/.rels" pkg:contentType="application/vnd.openxmlformats-package.relationships+xml"><pkg:xmlData><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships></pkg:xmlData></pkg:part>
<pkg:part pkg:name="/word/document.xml" pkg:contentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"><pkg:xmlData><w:document${xmlns} mc:Ignorable="wp14"><w:body>${fragment}</w:body></w:document></pkg:xmlData></pkg:part>
</pkg:package>`;
}

function fixture(name) {
  const result = renderDiagram(FIXTURES[name]);
  if (result.parts.length) throw new Error(`fixture ${name} needs parts, not supported by this spike yet`);
  return flatOpc(result.fragment);
}

// A charset only on text: an image or a .wasm with one is not what GitHub Pages would serve.
const TEXT = /^text\/|^application\/(json|xml)$/;

// Images cacheable as GitHub Pages serves them (max-age=600): Word keeps ribbon icons in its own
// cache. Everything else no-store, so a rebuild shows at the next reload of the pane.
function send(res, status, body, type = 'text/plain') {
  const cache = status === 200 && type.startsWith('image/') ? 'max-age=600' : 'no-store';
  res.writeHead(status, { 'Content-Type': TEXT.test(type) ? `${type}; charset=utf-8` : type, 'Cache-Control': cache });
  res.end(body);
}

async function handle(req, res) {
  const url = new URL(req.url, 'https://localhost');
  const path = decodeURIComponent(url.pathname);
  // One line per request: shows what Word actually fetched (ribbon icons, pages) and when.
  res.on('finish', () => console.log(`${res.statusCode} ${req.method} ${path}`));
  if (req.method === 'POST' && path.startsWith('/results/')) {
    const name = path.slice('/results/'.length).replace(/[^a-z0-9-]/gi, '_').slice(0, 60);
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    await mkdir(outDir, { recursive: true });
    const file = join(outDir, `${name}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
    await writeFile(file, Buffer.concat(chunks));
    console.log(`result ${name} -> ${file}`);
    return send(res, 204, '');
  }
  if (path === '/fixtures/index.json') return send(res, 200, JSON.stringify(Object.keys(FIXTURES)), 'application/json');
  const fx = /^\/fixtures\/([a-z]+)\.xml$/.exec(path);
  if (fx && fx[1] in FIXTURES) return send(res, 200, fixture(fx[1]), 'application/xml');

  const prefix = path.startsWith('/word/') ? '/word/' : '/';
  const root = roots[prefix];
  const file = resolve(root, '.' + sep + path.slice(prefix.length));
  if (!file.startsWith(root + sep) || !existsSync(file)) return send(res, 404, 'not found');
  return send(res, 200, await readFile(file), types[extname(file)] ?? 'application/octet-stream');
}

const pfx = await readFile(join(certDir, 'localhost.pfx'));
createServer({ pfx, passphrase: 'md2nativedocx-dev' }, (req, res) => {
  handle(req, res).catch((error) => {
    console.error(error);
    send(res, 500, String(error));
  });
}).listen(3000, '127.0.0.1', () => console.log('https://localhost:3000 ready'));
