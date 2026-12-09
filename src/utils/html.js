const MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

/** 转义要插入 HTML 模板的动态文本。 */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => MAP[char]);
}
