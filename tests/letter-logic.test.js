import test from 'node:test';
import assert from 'node:assert/strict';

import {
  computeLetterDelayMs,
  letterCardTexts,
  letterPreview,
  pickLetterCardCount,
  pickLetterCards
} from '../src/services/letter-logic.js';

test('pickLetterCardCount 尽量在 10～30 张之间', () => {
  assert.equal(pickLetterCardCount(28, () => 0), 10);
  assert.equal(pickLetterCardCount(28, () => 0.999), 28);
  assert.equal(pickLetterCardCount(50, () => 1), 30);
  assert.equal(pickLetterCardCount(4, () => 0.5), 4);
  assert.equal(pickLetterCardCount(0), 0);
});

test('pickLetterCards 不重复且跳过停用字卡', () => {
  const cards = Array.from({ length: 15 }, (_, index) => ({
    id: `c${index}`,
    text: `第 ${index} 句`,
    enabled: index !== 3
  }));

  const picks = pickLetterCards(cards, 10, () => 0.5);

  assert.equal(picks.length, 10);
  assert.equal(new Set(picks.map((card) => card.id)).size, 10);
  assert.ok(picks.every((card) => card.id !== 'c3'));
  assert.ok(picks.every(Boolean));

  const boundary = pickLetterCards(cards, 10, () => 1);
  assert.equal(boundary.length, 10);
  assert.ok(boundary.every(Boolean));
});

test('computeLetterDelayMs 在 10～45 秒之间', () => {
  assert.equal(computeLetterDelayMs(() => 0), 10000);
  assert.equal(computeLetterDelayMs(() => 1), 45000);
});

test('letterPreview 优先使用正文，否则拼接字卡', () => {
  assert.equal(letterPreview({ text: '手写的信' }), '手写的信');
  assert.equal(
    letterPreview({ cards: [{ text: '第一句' }, { text: '第二句' }] }),
    '第一句 · 第二句'
  );
});

test('letterCardTexts 过滤空字卡', () => {
  assert.deepEqual(
    letterCardTexts({ cards: [{ text: '一' }, { text: ' ' }, { text: '二' }] }),
    ['一', '二']
  );
});
