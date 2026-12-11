import { STORES, readOne, writeOne, removeOne } from './db.js';

const urlCache = new Map();
const thumbCache = new Map();
const AVATAR_SIZE = 512;
const CHAT_MAX_SIDE = 1600;
const THUMB_MAX_SIDE = 240;
const MAX_FILE_BYTES = 15 * 1024 * 1024;

function newId() {
  if (globalThis.crypto?.randomUUID) return `media_${crypto.randomUUID()}`;
  return `media_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('图片读取失败，请换一张试试'));
    };
    image.src = url;
  });
}

/**
 * 压缩并保存头像：居中裁成正方形，512×512 JPEG。
 * @param {File} file
 * @returns {Promise<string>} media id
 */
export async function saveAvatar(file) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('请选择图片文件');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('图片不能超过 15MB');
  }

  const image = await loadImage(file);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (!width || !height) throw new Error('图片尺寸无效');

  const side = Math.min(width, height);
  const sx = (width - side) / 2;
  const sy = (height - side) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const context = canvas.getContext('2d');
  context.fillStyle = '#141416';
  context.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
  context.drawImage(image, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (result) => (result ? resolve(result) : reject(new Error('头像处理失败'))),
      'image/jpeg',
      0.85
    );
  });

  const record = {
    id: newId(),
    blob,
    mime: 'image/jpeg',
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    bytes: blob.size,
    kind: 'avatar',
    createdAt: Date.now()
  };

  await writeOne(STORES.MEDIA, record);
  return record.id;
}

function canvasToBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (result) => (result ? resolve(result) : reject(new Error('图片处理失败'))),
      'image/jpeg',
      quality
    );
  });
}

async function renderScaled(image, maxSide, quality) {
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (!width || !height) throw new Error('图片尺寸无效');

  const scale = Math.min(1, maxSide / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const context = canvas.getContext('2d');
  context.fillStyle = '#141416';
  context.fillRect(0, 0, targetWidth, targetHeight);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, targetWidth, targetHeight);

  return {
    blob: await canvasToBlob(canvas, quality),
    width: targetWidth,
    height: targetHeight
  };
}

/**
 * 保存聊天图片：长边 1600px 原图 + 240px 缩略图。
 * @param {File} file
 * @returns {Promise<string>} media id
 */
export async function saveChatImage(file) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('请选择图片文件');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('图片不能超过 15MB');
  }

  const image = await loadImage(file);
  const full = await renderScaled(image, CHAT_MAX_SIDE, 0.82);
  const thumb = await renderScaled(image, THUMB_MAX_SIDE, 0.7);

  const record = {
    id: newId(),
    blob: full.blob,
    thumbBlob: thumb.blob,
    mime: 'image/jpeg',
    width: full.width,
    height: full.height,
    thumbWidth: thumb.width,
    thumbHeight: thumb.height,
    bytes: full.blob.size + thumb.blob.size,
    kind: 'chat',
    createdAt: Date.now()
  };

  await writeOne(STORES.MEDIA, record);
  return record.id;
}

export async function getMediaURL(id) {
  if (!id) return null;
  if (urlCache.has(id)) return urlCache.get(id);

  const record = await readOne(STORES.MEDIA, id);
  if (!record?.blob) return null;

  const url = URL.createObjectURL(record.blob);
  urlCache.set(id, url);
  return url;
}

export async function getThumbURL(id) {
  if (!id) return null;
  if (thumbCache.has(id)) return thumbCache.get(id);

  const record = await readOne(STORES.MEDIA, id);
  if (!record) return null;

  let blob = record.thumbBlob || record.blob;
  if (!blob) return null;

  // 清理缩略图后按需从原图重新生成，避免聊天列表直接解码大图。
  if (!record.thumbBlob && record.kind === 'chat' && !record.originalCleared && record.blob) {
    try {
      const image = await loadImage(record.blob);
      const thumb = await renderScaled(image, THUMB_MAX_SIDE, 0.7);
      const updated = {
        ...record,
        thumbBlob: thumb.blob,
        thumbWidth: thumb.width,
        thumbHeight: thumb.height,
        bytes: (record.bytes || record.blob.size) + thumb.blob.size
      };
      await writeOne(STORES.MEDIA, updated);
      blob = thumb.blob;
    } catch {
      // 生成失败时退回原图。
    }
  }

  const url = URL.createObjectURL(blob);
  thumbCache.set(id, url);
  return url;
}

export function clearMediaURL(id) {
  const url = urlCache.get(id);
  if (url) URL.revokeObjectURL(url);
  urlCache.delete(id);

  const thumb = thumbCache.get(id);
  if (thumb) URL.revokeObjectURL(thumb);
  thumbCache.delete(id);
}

export async function deleteMedia(id) {
  if (!id) return;
  clearMediaURL(id);
  await removeOne(STORES.MEDIA, id);
}
