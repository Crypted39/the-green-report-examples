// Demo app: a login form, a session cookie, and a dashboard that fetches an access token
// and calls an API with it. Test account: qa.bot@example.com / Tr4ce#Leak@2026 (fake).

const http = require('http');
const crypto = require('crypto');
const USER = 'qa.bot@example.com', PASS = 'Tr4ce#Leak@2026';
const sessions = new Map(), tokens = new Set();
const page = (body) => `<!doctype html><html><body>${body}</body></html>`;
const cookie = (req, name) => (req.headers.cookie || '').split('; ').find(c => c.startsWith(name + '='))?.split('=')[1];
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'GET' && url.pathname === '/login') {
    res.setHeader('content-type', 'text/html');
    return res.end(page(`<h1>Sign in</h1><form method="post" action="/login">
      <label>Email <input name="email" type="email"></label>
      <label>Password <input name="password" type="password"></label>
      <button>Sign in</button></form>`));
  }
  if (req.method === 'POST' && url.pathname === '/login') {
    let body = ''; req.on('data', d => body += d); req.on('end', () => {
      const f = new URLSearchParams(body);
      if (f.get('email') !== USER || f.get('password') !== PASS) { res.statusCode = 401; return res.end('bad login'); }
      const sid = 'sess_' + crypto.randomBytes(16).toString('hex');
      sessions.set(sid, USER);
      res.writeHead(302, { 'set-cookie': `session=${sid}; HttpOnly; Path=/`, location: '/dashboard' }); res.end();
    }); return;
  }
  const sid = cookie(req, 'session');
  if (url.pathname === '/dashboard') {
    if (!sessions.has(sid)) { res.writeHead(302, { location: '/login' }); return res.end(); }
    res.setHeader('content-type', 'text/html');
    return res.end(page(`<h1>Your orders</h1><ul id="orders"></ul><script>
      (async () => {
        const { accessToken } = await (await fetch('/api/token')).json();
        const orders = await (await fetch('/api/orders', { headers: { Authorization: 'Bearer ' + accessToken } })).json();
        document.getElementById('orders').innerHTML = orders.map(o => '<li>' + o + '</li>').join('');
      })();</script>`));
  }
  if (url.pathname === '/api/token') {
    if (!sessions.has(sid)) { res.statusCode = 401; return res.end(); }
    const t = 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify({ sub: USER })).toString('base64url') + '.' + crypto.randomBytes(16).toString('base64url');
    tokens.add(t); res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ accessToken: t }));
  }
  if (url.pathname === '/api/orders') {
    const t = (req.headers.authorization || '').replace('Bearer ', '');
    if (!tokens.has(t)) { res.statusCode = 401; return res.end(); }
    res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify(['#1001 Headphones', '#1002 USB-C cable']));
  }
  if (url.pathname === '/logout') { sessions.delete(sid); res.writeHead(302, { location: '/login' }); return res.end(); }
  res.statusCode = 404; res.end();
}).listen(4321);
