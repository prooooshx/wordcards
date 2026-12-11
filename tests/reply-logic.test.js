import test from 'node:test';
import assert from 'node:assert/strict';

import {
  computeDelayMs,
  distributeTimes,
  isLongAbsence,
  pickBurstCount,
  pickReplyCards,
  shouldReadNoReply
} from '../src/services/reply-logic.js';

test('computeDelayMs 按秒换算并限制在 5 分钟内', () => {
  assert.equal(computeDelayMs({ delayMin: 1, delayMax: 1 }, () => 0.5), 1000);
  assert.equal(computeDelayMs({ delayMin: 0, delayMax: 10 }, () => 0), 0);
  assert.equal(computeDelayMs({ delayMin: 0, delayMax: 10 }, () => 1), 10000);
  assert.equal(computeDelayMs({ delayMin: 0, delayMax: 9999 }, () => 1), 300000);
});

test('pickBurstCount 返回闭区间内的整数', () => {
  assert.equal(pickBurstCount({ burstMin: 1, burstMax: 3 }, () => 0), 1);
  assert.equal(pickBurstCount({ burstMin: 1, burstMax: 3 }, () => 0.999), 3);
  assert.equal(pickBurstCount({ burstMin: 2, burstMax: 2 }, () => 0.4), 2);
});

test('shouldReadNoReply 按概率判断', () => {
  assert.equal(shouldReadNoReply({ readNoReplyChance: 0.1 }, () => 0.05), true);
  assert.equal(shouldReadNoReply({ readNoReplyChance: 0.1 }, () => 0.5), false);
  assert.equal(shouldReadNoReply({ readNoReplyChance: 0 }, () => 0), false);
});

test('pickReplyCards 避开最近字卡且不重复', () => {
  const cards = [
    { id: 'a', text: 'A', enabled: true, tags: ['关心'] },
    { id: 'b', text: 'B', enabled: true, tags: ['想念'] },
    { id: 'c', text: 'C', enabled: true, tags: ['想念'] },
    { id: 'd', text: 'D', enabled: false, tags: [] }
  ];

  const picks = pickReplyCards(cards, {
    count: 2,
    recentIds: ['a'],
    random: () => 0
  });

  assert.equal(picks.length, 2);
  assert.ok(picks.every((card) => card.id !== 'a'));
  assert.equal(new Set(picks.map((card) => card.id)).size, 2);
});

test('pickReplyCards 优先使用偏好标签', () => {
  const cards = [
    { id: 'a', text: 'A', enabled: true, tags: ['日常'] },
    { id: 'b', text: 'B', enabled: true, tags: ['想念'] },
    { id: 'c', text: 'C', enabled: true, tags: ['想念'] }
  ];

  const picks = pickReplyCards(cards, {
    count: 1,
    preferTag: '想念',
    random: () => 0
  });

  assert.equal(picks[0].id, 'b');
});

test('distributeTimes 返回升序且落在区间内', () => {
  const from = 1000;
  const to = 61000;
  const times = distributeTimes(5, from, to, () => 0.5);

  assert.equal(times.length, 5);
  for (let index = 0; index < times.length; index += 1) {
    assert.ok(times[index] >= from && times[index] <= to);
    if (index > 0) assert.ok(times[index] > times[index - 1]);
  }
});

test('isLongAbsence 判断 24 小时阈值', () => {
  const now = Date.now();
  const hour = 3600000;

  assert.equal(isLongAbsence(now, now - 25 * hour, now - 25 * hour), true);
  assert.equal(isLongAbsence(now, now - 2 * hour, now - 2 * hour), false);
});
