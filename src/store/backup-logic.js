export const BACKUP_APP = 'wordcards';
export const BACKUP_SCHEMA_VERSION = 1;

/**
 * 校验备份文件结构。返回 { schemaVersion, data, exportedAt }。
 * 纯逻辑，便于 node:test 验证。
 */
export function validateBackupPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('备份文件格式不正确');
  }

  if (payload.app !== BACKUP_APP) {
    throw new Error('这不是字卡的备份文件');
  }

  const schemaVersion = Number(payload.schemaVersion);
  if (!Number.isInteger(schemaVersion) || schemaVersion < 1) {
    throw new Error('备份文件版本无效');
  }
  if (schemaVersion > BACKUP_SCHEMA_VERSION) {
    throw new Error(`备份版本 ${schemaVersion} 高于当前应用支持的 ${BACKUP_SCHEMA_VERSION}，请先更新应用`);
  }

  const data = payload.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('备份文件缺少数据内容');
  }

  const exportedAt = Number(payload.exportedAt);

  return {
    app: BACKUP_APP,
    schemaVersion,
    data,
    exportedAt: Number.isFinite(exportedAt) && exportedAt > 0 ? exportedAt : null
  };
}

/** 记录自身的时间戳：优先 updatedAt，其次 createdAt。 */
export function recordTimestamp(record) {
  if (!record || typeof record !== 'object') return null;
  for (const field of ['updatedAt', 'createdAt', 'lastMessageAt']) {
    const value = Number(record[field]);
    if (Number.isFinite(value) && value > 0) return value;
  }
  return null;
}

/** 合并导入时是否用导入记录覆盖本机记录。 */
export function shouldReplaceRecord(incoming, existing) {
  if (!existing) return true;

  const incomingTime = recordTimestamp(incoming);
  const existingTime = recordTimestamp(existing);
  if (incomingTime === null || existingTime === null) return false;

  return incomingTime > existingTime;
}

export function summarizeBackupData(data = {}) {
  const list = (value) => (Array.isArray(value) ? value.length : 0);
  return {
    contacts: list(data.contacts),
    messages: list(data.messages),
    cards: list(data.cards),
    media: list(data.media),
    meta: list(data.meta),
    archives: list(data.archives),
    summaries: list(data.summaries),
    letters: list(data.letters),
    entries: list(data.entries)
  };
}
