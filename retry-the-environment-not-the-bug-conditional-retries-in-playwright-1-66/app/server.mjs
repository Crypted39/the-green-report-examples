// A tiny shop backend with fault injection, so every retry scenario is
// deterministic. State is kept in memory and is reset when the server restarts,
// which Playwright's webServer does on every run.
import http from 'node:http';

const PORT = Number(process.env.PORT ?? 3456);
const FREE_SHIPPING_FROM = 50;
const SHIPPING = 4.99;
const CATALOG_DELAY_MS = 500;

const seedCalls = new Map(); // key -> number of /api/seed calls
const restartEnds = new Map(); // key -> time the simulated restart ends
const cartViews = new Map(); // key -> number of cart page views
const carts = new Map(); // id -> cart
let nextCartId = 1;

const money = (n) => n.toFixed(2);

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'content-type': type });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

// POST /api/seed creates a cart for a test.
// Fault injection, all keyed by the caller's `key`:
//   failFirst: n   -> the first n calls answer 503 (a short blip)
//   restartMs: ms  -> the first call starts a "restart" window; calls inside
//                     it answer 503 (a backend that is down for a while)
async function seed(req, res) {
  const { key, items, discountPercent = 0, failFirst = 0, restartMs = 0 } = await readJson(req);
  const call = (seedCalls.get(key) ?? 0) + 1;
  seedCalls.set(key, call);

  if (call <= failFirst) return send(res, 503, { error: 'seed service unavailable' });
  if (restartMs) {
    if (!restartEnds.has(key)) restartEnds.set(key, Date.now() + restartMs);
    if (Date.now() < restartEnds.get(key)) return send(res, 503, { error: 'backend restarting' });
  }
  if (!Array.isArray(items) || items.length === 0) return send(res, 400, { error: 'items required' });

  const id = nextCartId++;
  carts.set(id, { key, items, discountPercent });
  send(res, 201, { cartId: id });
}

function cartPage(res, id) {
  const cart = carts.get(id);
  if (!cart) return send(res, 404, '<h1>Cart not found</h1>', 'text/html');

  const views = (cartViews.get(cart.key) ?? 0) + 1;
  cartViews.set(cart.key, views);

  const subtotal = cart.items.reduce((sum, item) => sum + item.price, 0);
  // PRODUCT BUG 1 (intermittent): the discount is applied asynchronously and
  // the first view of a cart shows the undiscounted price. A real user sees
  // the wrong price; a retry sees the right one.
  const discount = views === 1 ? 0 : (subtotal * cart.discountPercent) / 100;
  const afterDiscount = subtotal - discount;
  // PRODUCT BUG 2 (deterministic): free shipping is advertised "from 50",
  // but the check uses > instead of >=.
  const shipping = afterDiscount > FREE_SHIPPING_FROM ? 0 : SHIPPING;

  send(res, 200, `<!DOCTYPE html>
<html><head><title>Cart</title></head><body>
<h1>Your cart</h1>
<ul>${cart.items.map((i) => `<li>${i.name} - ${money(i.price)}</li>`).join('')}</ul>
<p>Subtotal: <span data-testid="subtotal">${money(subtotal)}</span></p>
<p>Discount: <span data-testid="discount">${money(discount)}</span></p>
<p>Shipping: <span data-testid="shipping">${money(shipping)}</span></p>
<p>Total: <span data-testid="total">${money(afterDiscount + shipping)}</span></p>
</body></html>`, 'text/html');
}

async function catalogPage(res, n) {
  await new Promise((r) => setTimeout(r, CATALOG_DELAY_MS)); // a slow page
  send(res, 200, `<!DOCTYPE html><html><head><title>Catalog</title></head>
<body><h1>Catalog page ${n}</h1></body></html>`, 'text/html');
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { ok: true });
    if (req.method === 'POST' && url.pathname === '/api/seed') return await seed(req, res);
    const cart = url.pathname.match(/^\/cart\/(\d+)$/);
    if (req.method === 'GET' && cart) return cartPage(res, Number(cart[1]));
    const catalog = url.pathname.match(/^\/catalog\/(\d+)$/);
    if (req.method === 'GET' && catalog) return await catalogPage(res, Number(catalog[1]));
    send(res, 404, { error: 'not found' });
  } catch (error) {
    send(res, 500, { error: String(error) });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`shop listening on http://127.0.0.1:${PORT}`));
