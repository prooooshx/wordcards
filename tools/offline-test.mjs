/** Dev-only: verify the app shell loads from the service worker while offline. */
import { writeFileSync } from 'node:fs';

const outfile = process.argv[2] || '.preview/offline.png';
const targets = await (await fetch('http://127.0.0.1:9222/json')).json();
const target = targets.find((t) => t.type === 'page');
if (!target) throw new Error('No page target');

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});

let id = 0;
const pending = new Map();
const eventHandlers = new Map();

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
    (eventHandlers.get(msg.method) || []).forEach((fn) => fn(msg.params));
  }
});

function send(method, params = {}) {
  const msgId = ++id;
  ws.send(JSON.stringify({ id: msgId, method, params }));
  return new Promise((resolve, reject) => pending.set(msgId, { resolve, reject }));
}

function once(method, timeout = 8000) {
  return new Promise((resolve, reject) => {
    const list = eventHandlers.get(method) || [];
    const timer = setTimeout(() => reject(new Error(`timeout: ${method}`)), timeout);
    const handler = (params) => {
      clearTimeout(timer);
      const idx = list.indexOf(handler);
      if (idx >= 0) list.splice(idx, 1);
      resolve(params);
    };
    list.push(handler);
    eventHandlers.set(method, list);
  });
}

await send('Page.enable');
await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', {
  width: 393,
  height: 852,
  deviceScaleFactor: 2,
  mobile: true,
  screenWidth: 393,
  screenHeight: 852
});

let result;
try {
  await send('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
    connectionType: 'none'
  });

  const loaded = once('Page.loadEventFired', 10000);
  await send('Page.reload', { ignoreCache: false });
  await loaded;
  await new Promise((r) => setTimeout(r, 900));

  const state = await send('Runtime.evaluate', {
    expression: `(async () => {
      document.querySelector('[data-tab="cards"]')?.click();
      await new Promise((r) => setTimeout(r, 400));
      return {
        online: navigator.onLine,
        title: document.title,
        hash: location.hash,
        heading: document.querySelector('.page-head h1')?.textContent || null,
        activeTab: document.querySelector('.tab.is-active')?.dataset.tab || null,
        controller: navigator.serviceWorker.controller?.scriptURL || null
      };
    })()`,
    returnByValue: true,
    awaitPromise: true
  });
  result = state.result.value;

  const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  writeFileSync(outfile, Buffer.from(shot.data, 'base64'));
} finally {
  await send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
    connectionType: 'wifi'
  });
  ws.close();
}

console.log(JSON.stringify(result, null, 2));
console.log('saved:', outfile);
