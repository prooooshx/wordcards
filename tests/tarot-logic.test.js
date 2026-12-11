import test from 'node:test';
import assert from 'node:assert/strict';

import { TAROT_DECK } from '../src/data/tarot.js';
import {
  TAROT_POSITIONS,
  drawTarot,
  tarotCardMeaning
} from '../src/services/tarot-logic.js';

test('drawTarot 抽取不重复的牌与位置', () => {
  const drawn = drawTarot(TAROT_DECK, 3, () => 0.42);
  assert.equal(drawn.length, 3);
  assert.equal(new Set(drawn.map((card) => card.id)).size, 3);
  assert.deepEqual(drawn.map((card) => card.position), TAROT_POSITIONS);
  assert.ok(drawn.every((card) => typeof card.reversed === 'boolean'));
  assert.equal(TAROT_DECK.length, 22);
});

test('drawTarot 单张使用「此刻」位置', () => {
  const [card] = drawTarot(TAROT_DECK, 1, () => 0);
  assert.equal(card.position, '此刻');
  assert.equal(card.name, TAROT_DECK[0].name);
});

test('drawTarot 不修改原牌组', () => {
  const before = TAROT_DECK.map((card) => card.id).join(',');
  drawTarot(TAROT_DECK, 22, () => 0.5);
  assert.equal(TAROT_DECK.map((card) => card.id).join(','), before);
});

test('tarotCardMeaning 按正逆位返回牌义', () => {
  const card = TAROT_DECK[0];
  assert.equal(tarotCardMeaning({ ...card, reversed: false }), card.upright);
  assert.equal(tarotCardMeaning({ ...card, reversed: true }), card.reversedMeaning);
});
