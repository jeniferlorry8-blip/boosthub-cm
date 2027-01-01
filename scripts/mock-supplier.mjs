/**
 * Local test double for a standard v2 SMM supplier panel.
 * Run: npm run mock:supplier   (listens on http://127.0.0.1:4000)
 *
 * Point SUPPLIER_API_URL=http://127.0.0.1:4000 and SUPPLIER_API_KEY=test-key
 * in .env.local to exercise the whole order → pay → fulfil loop without a real
 * supplier account.
 */
import http from 'node:http';

const PORT = Number(process.env.MOCK_PORT || 4000);
const KEY = process.env.MOCK_KEY || 'test-key';
const orders = new Map();

const CATALOG = [
  ['Instagram Followers', 'Instagram', 0.42, 100, 500000],
  ['Instagram Likes', 'Instagram', 0.1, 50, 200000],
  ['Instagram Reels Views', 'Instagram', 0.04, 1000, 100000000],
  ['Instagram Comments', 'Instagram', 0.56, 10, 5000],
  ['TikTok Followers', 'TikTok', 1.8, 50, 100000],
  ['TikTok Likes', 'TikTok', 0.02, 100, 500000],
  ['TikTok Views', 'TikTok', 0.05, 1000, 50000000],
  ['YouTube Subscribers', 'YouTube', 0.28, 50, 100000],
  ['YouTube Views', 'YouTube', 0.22, 1000, 10000000],
  ['YouTube Likes', 'YouTube', 0.24, 50, 100000],
  ['Facebook Page Likes', 'Facebook', 0.14, 100, 100000],
  ['Facebook Post Likes', 'Facebook', 0.14, 50, 100000],
  ['Telegram Members', 'Telegram', 0.18, 50, 100000],
  ['X (Twitter) Followers', 'X', 0.9, 50, 50000],
  ['Google Reviews 5★', 'Reviews', 8.0, 5, 100],
].map(([name, category, rate, min, max], i) => ({
  service: String(1000 + i),
  name,
  type: 'Default',
  category,
  rate: String(rate),
  min: String(min),
  max: String(max),
  dripfeed: 'false',
  refill: '30',
}));

function send(res, code, body) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(text);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const p = url.searchParams;
  if (req.method === 'POST') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const params = new URLSearchParams(body);
      handle(params.get('action'), params, res);
    });
    return;
  }
  handle(p.get('action'), p, res);
});

function handle(action, p, res) {
  if (p.get('key') !== KEY) return send(res, 401, { error: 'Invalid API key' });

  switch (action) {
    case 'services':
      return send(res, 200, CATALOG);

    case 'balance':
      return send(res, 200, { balance: '25.50', currency: 'USD' });

    case 'add': {
      const id = String(Date.now()).slice(-8) + Math.floor(Math.random() * 900 + 100);
      orders.set(id, {
        service: p.get('service'),
        link: p.get('link'),
        quantity: Number(p.get('quantity') || 0),
        created: Date.now(),
      });
      console.log(`[mock] order ${id} created for service ${p.get('service')} qty ${p.get('quantity')}`);
      return send(res, 200, { order: id });
    }

    case 'status': {
      const o = orders.get(String(p.get('order')));
      if (!o) return send(res, 404, { error: 'Order not found' });
      const elapsed = (Date.now() - o.created) / 1000;
      // Deliver 10% of the order every 3 seconds; complete after ~30s.
      const doneRatio = Math.min(1, elapsed / 30);
      const remains = Math.round(o.quantity * (1 - doneRatio));
      const status = doneRatio >= 1 ? 'Completed' : elapsed < 2 ? 'Pending' : 'In progress';
      return send(res, 200, { status, remains, start_count: 0 });
    }

    case 'refill':
      return send(res, 200, { refill: String(Date.now()) });

    default:
      return send(res, 400, { error: `Unknown action ${action}` });
  }
}

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[mock-supplier] v2 API listening on http://127.0.0.1:${PORT}`);
});
