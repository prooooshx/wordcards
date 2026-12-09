import { STORES, readOne, writeOne, removeOne } from './db.js';

const urlCache = new Map();
const AVATAR_SIZE = 512;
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

export async function getMediaURL(id) {
  if (!id) return null;
  if (urlCache.has(id)) return urlCache.get(id);

  const record = await readOne(STORES.MEDIA, id);
  if (!record?.blob) return null;

  const url = URL.createObjectURL(record.blob);
  urlCache.set(id, url);
  return url;
}

export function clearMediaURL(id) {
  const url = urlCache.get(id);
  if (url) URL.revokeObjectURL(url);
  urlCache.delete(id);
}

export async function deleteMedia(id) {
  if (!id) return;
  clearMediaURL(id);
  await removeOne(STORES.MEDIA, id);
}
