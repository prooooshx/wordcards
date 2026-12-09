/** Dev-only: ask Chrome about manifest and installability errors. */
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
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
  }
});

function send(method, params = {}) {
  const msgId = ++id;
  ws.send(JSON.stringify({ id: msgId, method, params }));
  return new Promise((resolve, reject) => pending.set(msgId, { resolve, reject }));
}

await send('Page.enable');

const manifest = await send('Page.getAppManifest');
const installability = await send('Page.getInstallabilityErrors').catch((error) => ({ error: String(error) }));
const sw = await send('Runtime.evaluate', {
  expression: `(async () => {
    const regs = await navigator.serviceWorker.getRegistrations();
    return {
      controller: navigator.serviceWorker.controller?.scriptURL || null,
      registrations: regs.map((r) => ({ scope: r.scope, state: r.active?.state || null }))
    };
  })()`,
  returnByValue: true,
  awaitPromise: true
});

console.log(JSON.stringify({
  manifestUrl: manifest.url,
  manifestErrors: manifest.errors,
  installability,
  serviceWorker: sw.result.value
}, null, 2));

ws.close();
