import { icon } from './icons.js';
import { getMediaURL } from '../store/media.js';
import { escapeHtml } from '../utils/html.js';

/**
 * 返回头像内部 HTML：有图显示图片，没有图显示默认剪影。
 * 外层容器负责尺寸和圆形裁切。
 */
export async function avatarContent(mediaId, { alt = '', iconSize = 36 } = {}) {
  const url = mediaId ? await getMediaURL(mediaId) : null;

  if (url) {
    return `<img class="avatar-img" src="${url}" alt="${escapeHtml(alt)}" loading="lazy">`;
  }

  return `<span class="avatar-default" aria-hidden="true">${icon('user', { size: iconSize })}</span>`;
}
