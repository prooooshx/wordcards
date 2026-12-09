/** Dev-only: set a file on the avatar input, save, then check home. */
import { resolve } from 'node:path';

const contactId = process.argv[2];
const filePath = process.argv[3] || '.preview/test-avatar.png';
if (!contactId) throw new Error('usage: node tools/upload-avatar-test.mjs <contactId> [file]');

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

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

await send('Page.enable');
await send('DOM.enable');
await send('Runtime.enable');

await send('Runtime.evaluate', {
  expression: `location.hash = '#/settings/contact/${contactId}'`
});
await wait(900);

const doc = await send('DOM.getDocument', { depth: -1 });
const input = await send('DOM.querySelector', {
  nodeId: doc.root.nodeId,
  selector: '[data-avatar-input]'
});
if (!input.nodeId) throw new Error('avatar input not found');

await send('DOM.setFileInputFiles', {
  nodeId: input.nodeId,
  files: [resolve(filePath)]
});
await send('Runtime.evaluate', {
  expression: `document.querySelector('[data-avatar-input]')?.dispatchEvent(new Event('change', { bubbles: true }))`
});
await wait(500);

const preview = await send('Runtime.evaluate', {
  expression: `({
    hasPreview: !!document.querySelector('.avatar-picker .avatar-img'),
    inputFiles: document.querySelector('[data-avatar-input]')?.files?.length || 0
  })`,
  returnByValue: true
});

await send('Runtime.evaluate', {
  expression: `document.querySelector('[data-save]')?.click()`
});
await wait(1400);

await send('Runtime.evaluate', { expression: `location.hash = '#/home'` });
await wait(1000);

const result = await send('Runtime.evaluate', {
  expression: `({
    hash: location.hash,
    hasAvatar: !!document.querySelector('.couple-card .avatar-img'),
    naturalWidth: document.querySelector('.couple-card .avatar-img')?.naturalWidth || 0,
    name: document.querySelector('.name-pill')?.textContent || null,
    toast: document.querySelector('.toast')?.textContent || null
  })`,
  returnByValue: true
});

console.log(JSON.stringify({ preview: preview.result.value, result: result.result.value }, null, 2));
ws.close();
