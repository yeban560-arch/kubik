/* Локальный запуск для проверки: node dev.js  →  http://localhost:3000  (на Vercel не нужен) */
const http = require('http'), fs = require('fs'), path = require('path');
const handlers = {'/api/plain': require('./api/plain'), '/api/map': require('./api/map')};
const types = {'.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.js': 'text/javascript'};
http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (handlers[url]){
    let raw = '';
    req.on('data', c => raw += c);
    req.on('end', () => {
      try { req.body = raw ? JSON.parse(raw) : {}; } catch (e) { req.body = {}; }
      res.status = c => { res.statusCode = c; return res; };
      res.json = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
      handlers[url](req, res);
    });
    return;
  }
  const f = path.join(__dirname, 'public', url === '/' ? 'index.html' : url);
  if (!f.startsWith(path.join(__dirname, 'public')) || !fs.existsSync(f)){ res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream');
  fs.createReadStream(f).pipe(res);
}).listen(process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)));
