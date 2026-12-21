// Malý server pro vývoj: node tools/server.js
const http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
http.createServer((q, r) => { const u = path.normalize(decodeURIComponent(q.url.split('?')[0])); const f = path.join(root, u.endsWith(path.sep) ? 'index.html' : u); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': (f.endsWith('.js') ? 'text/javascript' : 'text/html') + '; charset=utf-8', 'Cache-Control': 'no-store' }); r.end(e ? '404' : d); }); }).listen(8123, '127.0.0.1');
