import test from 'node:test';
import assert from 'node:assert/strict';

import { pickPatCard, renderPatText } from '../src/services/pat-logic.js';

test('renderPatText 替换 {name}', () => {
  assert.equal(renderPatText('你拍了拍 {name} 的头。', 'Edm'), '你拍了拍 Edm 的头。');
  assert.equal(renderPatText('你拍了拍 {name}，又看了看 {name}。', '小满'), '你拍了拍 小满，又看了看 小满。');
  assert.equal(renderPatText('你拍了拍屏幕。', 'Edm'), '你拍了拍屏幕。');
  assert.equal(renderPatText('你拍了拍 {name}。', ''), '你拍了拍 TA。');
});

test('pickPatCard 避开最近用过的内容', () => {
  const cards = [
    { id: 'a', text: 'A', enabled: true },
    { id: 'b', text: 'B', enabled: true },
    { id: 'c', text: 'C', enabled: false }
  ];

  const card = pickPatCard(cards, { recentIds: ['a'], random: () => 0 });
  assert.equal(card.id, 'b');
});

test('pickPatCard 全部最近用过时回退到全部', () => {
  const cards = [
    { id: 'a', text: 'A', enabled: true },
    { id: 'b', text: 'B', enabled: true }
  ];

  const card = pickPatCard(cards, { recentIds: ['a', 'b'], random: () => 0 });
  assert.equal(card.id, 'a');
});

test('pickPatCard 没有可用内容时返回 null', () => {
  assert.equal(pickPatCard([], {}), null);
  assert.equal(pickPatCard([{ id: 'a', text: ' ', enabled: true }]), null);
  assert.equal(pickPatCard([{ id: 'a', text: 'A', enabled: false }]), null);
});

test('pickPatCard 处理 random 边界', () => {
  const cards = [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }];
  assert.equal(pickPatCard(cards, { random: () => 1 }).id, 'b');
});
