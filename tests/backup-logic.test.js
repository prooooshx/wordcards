import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BACKUP_SCHEMA_VERSION,
  recordTimestamp,
  shouldReplaceRecord,
  summarizeBackupData,
  validateBackupPayload
} from '../src/store/backup-logic.js';
import { formatBytes } from '../src/utils/format.js';

function validPayload() {
  return {
    app: 'wordcards',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: 1760000000000,
    data: {
      meta: [],
      contacts: [{ id: 'c1', updatedAt: 1 }],
      messages: [{ id: 'm1', createdAt: 2 }],
      cards: [],
      media: [],
      archives: [],
      summaries: []
    }
  };
}

test('validateBackupPayload 接受正常备份', () => {
  const result = validateBackupPayload(validPayload());
  assert.equal(result.app, 'wordcards');
  assert.equal(result.schemaVersion, BACKUP_SCHEMA_VERSION);
  assert.equal(result.exportedAt, 1760000000000);
  assert.equal(result.data.contacts.length, 1);
});

test('validateBackupPayload 拒绝其他应用或缺失数据', () => {
  assert.throws(() => validateBackupPayload(null), /格式不正确/);
  assert.throws(() => validateBackupPayload({ app: 'other', data: {} }), /不是字卡/);
  assert.throws(() => validateBackupPayload({
    app: 'wordcards',
    schemaVersion: 1
  }), /缺少数据/);
});

test('validateBackupPayload 拒绝高于当前支持版本的备份', () => {
  const payload = validPayload();
  payload.schemaVersion = BACKUP_SCHEMA_VERSION + 1;
  assert.throws(() => validateBackupPayload(payload), /高于当前应用支持/);
});

test('recordTimestamp 优先使用 updatedAt', () => {
  assert.equal(recordTimestamp({ updatedAt: 20, createdAt: 10 }), 20);
  assert.equal(recordTimestamp({ createdAt: 10 }), 10);
  assert.equal(recordTimestamp({}), null);
});

test('shouldReplaceRecord 只覆盖更旧的记录', () => {
  assert.equal(shouldReplaceRecord({ updatedAt: 20 }, { updatedAt: 10 }), true);
  assert.equal(shouldReplaceRecord({ updatedAt: 10 }, { updatedAt: 20 }), false);
  assert.equal(shouldReplaceRecord({ updatedAt: 10 }, null), true);
  assert.equal(shouldReplaceRecord({}, { updatedAt: 10 }), false);
});

test('summarizeBackupData 统计各类记录', () => {
  const summary = summarizeBackupData(validPayload().data);
  assert.deepEqual(summary, {
    contacts: 1,
    messages: 1,
    cards: 0,
    media: 0,
    meta: 0,
    archives: 0,
    summaries: 0,
    letters: 0,
    entries: 0
  });
});

test('formatBytes 输出可读单位', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1024), '1.0 KB');
  assert.equal(formatBytes(1024 * 1024), '1.0 MB');
  assert.equal(formatBytes(1024 * 1024 * 1024), '1.00 GB');
});
