/** Dev-only: screenshot the current Chrome page. */
import { writeFileSync } from 'node:fs';

const outfile = process.argv[2] || '.preview/current.png';
const width = Number(process.argv[3] || 393);
const height = Number(process.argv[4] || 852);
const selector = process.argv[5] || '';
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

await send('Emulation.setDeviceMetricsOverride', {
  width,
  height,
  deviceScaleFactor: 2,
  mobile: true,
  screenWidth: width,
  screenHeight: height
});

if (selector) {
  await send('Runtime.evaluate', {
    expression: `document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({ block: 'center' })`
  });
  await new Promise((resolve) => setTimeout(resolve, 350));
}

const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
writeFileSync(outfile, Buffer.from(shot.data, 'base64'));
console.log('saved:', outfile);
ws.close();
