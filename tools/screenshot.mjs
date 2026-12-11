/**
 * Dev-only mobile screenshot helper.
 * Requires Chrome started with --remote-debugging-port=9222.
 *
 * Usage: node tools/screenshot.mjs <url> <outfile> [width] [height] [tab]
 */
import { writeFileSync } from 'node:fs';

const url = process.argv[2] || 'http://127.0.0.1:8017/';
const outfile = process.argv[3] || '.preview/home.png';
const width = Number(process.argv[4] || 393);
const height = Number(process.argv[5] || 852);
const hash = process.argv[6] || '';

const targets = await (await fetch('http://127.0.0.1:9222/json')).json();
const target = targets.find((t) => t.type === 'page');
if (!target) throw new Error('No page target. Start Chrome with --remote-debugging-port=9222');

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});

let id = 0;
const pending = new Map();
const events = new Map();

ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
    return;
  }
  if (msg.method) {
    const handlers = events.get(msg.method) || [];
    handlers.forEach((fn) => fn(msg.params));
  }
});

function send(method, params = {}) {
  const msgId = ++id;
  ws.send(JSON.stringify({ id: msgId, method, params }));
  return new Promise((resolve, reject) => pending.set(msgId, { resolve, reject }));
}

function once(method, timeout = 8000) {
  return new Promise((resolve, reject) => {
    const list = events.get(method) || [];
    const timer = setTimeout(() => reject(new Error(`timeout: ${method}`)), timeout);
    const handler = (params) => {
      clearTimeout(timer);
      const idx = list.indexOf(handler);
      if (idx >= 0) list.splice(idx, 1);
      resolve(params);
    };
    list.push(handler);
    events.set(method, list);
  });
}

const consoleErrors = [];
events.set('Runtime.exceptionThrown', [
  (p) => consoleErrors.push(p.exceptionDetails?.text || 'exception')
]);
events.set('Runtime.consoleAPICalled', [
  (p) => {
    if (p.type === 'error' || p.type === 'warning') {
      consoleErrors.push(`${p.type}: ${p.args.map((a) => a.value ?? a.description).join(' ')}`);
    }
  }
]);

await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });

// Dev screenshot: start from a clean service worker/cache state.
try {
  await send('Runtime.evaluate', {
    expression: `(async () => {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    })()`,
    awaitPromise: true
  });
} catch {
  // about:blank has no service worker scope; ignore.
}
await send('Emulation.setDeviceMetricsOverride', {
  width,
  height,
  deviceScaleFactor: 2,
  mobile: true,
  screenWidth: width,
  screenHeight: height
});
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

const loaded = once('Page.loadEventFired');
const navUrl = new URL(url);
navUrl.searchParams.set('_t', Date.now());
await send('Page.navigate', { url: navUrl.href });
await loaded;

if (hash) {
  await send('Runtime.evaluate', { expression: `location.hash = ${JSON.stringify(hash)}` });
  await new Promise((r) => setTimeout(r, 500));
} else {
  await new Promise((r) => setTimeout(r, 900));
}

const metrics = await send('Runtime.evaluate', {
  expression: `(() => {
    const rect = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
    };
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      dpr: window.devicePixelRatio,
      docScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      view: rect('.view'),
      card: rect('.couple-card'),
      grid: rect('.feature-grid'),
      tabbar: rect('.tabbar'),
      title: document.title,
      hash: location.hash
    };
  })()`,
  returnByValue: true
});

const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
writeFileSync(outfile, Buffer.from(shot.data, 'base64'));

console.log(JSON.stringify(metrics.result.value, null, 2));
if (consoleErrors.length) {
  console.error('CONSOLE:');
  consoleErrors.forEach((line) => console.error('  ' + line));
} else {
  console.log('CONSOLE: clean');
}
console.log('saved:', outfile);
ws.close();
