import { CARD_MODULES } from '../data/card-modules.js';
import { icon } from '../components/icons.js';
import { showToast } from '../components/toast.js';
import { bindBack, emptyBlock, subpageHeader } from '../components/page.js';
import { getFavorites, removeFavorite } from '../store/favorites.js';
import { escapeHtml } from '../utils/html.js';

const MODULE_NAMES = Object.fromEntries(
  CARD_MODULES.map((module) => [module.id, module.name])
);

export function renderFavorites() {
  const el = document.createElement('section');
  el.className = 'view-page favorites-page';
  el.innerHTML = subpageHeader({ title: '收藏', subtitle: '加载中…', back: '#/home' });

  bindBack(el, '#/home');

  let favorites = [];

  el.addEventListener('click', async (event) => {
    if (event.target.closest('[data-back]')) return;

    if (event.target.closest('[data-open-cards]')) {
      location.hash = '#/cards';
      return;
    }

    const remove = event.target.closest('[data-remove-fav]');
    if (remove) {
      try {
        await removeFavorite(remove.dataset.removeFav);
        favorites = favorites.filter((item) => item.id !== remove.dataset.removeFav);
        render();
        showToast('已取消收藏');
      } catch (error) {
        console.error(error);
        showToast(error.message || '操作失败');
      }
    }
  });

  function render() {
    el.innerHTML = `
      ${subpageHeader({
        title: '收藏',
        subtitle: `${favorites.length} 张字卡`,
        back: '#/home',
        action: `<button class="icon-btn is-accent" type="button" data-open-cards aria-label="打开字卡库">${icon('cards', { size: 20 })}</button>`
      })}
      ${favorites.length
        ? `<div class="card-list">${favorites.map((item) => `
            <article class="word-card favorite-card">
              <p class="word-card-text">${escapeHtml(item.text)}</p>
              <div class="word-card-foot">
                <span class="source-pill">${escapeHtml(MODULE_NAMES[item.module] || '字卡')}</span>
                <span class="spacer"></span>
                <button class="icon-btn-sm is-danger" type="button"
                  data-remove-fav="${escapeHtml(item.id)}" aria-label="取消收藏">
                  ${icon('bookmarkFilled', { size: 17 })}
                </button>
              </div>
            </article>
          `).join('')}</div>`
        : emptyBlock({
          iconName: 'bookmark',
          title: '还没有收藏',
          desc: '在字卡库里点书签图标，就能把喜欢的句子收在这里。',
          actionLabel: '去字卡库',
          action: 'open-cards'
        })}
    `;
  }

  async function load() {
    try {
      favorites = await getFavorites();
      if (!el.isConnected) return;
      render();
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = `${subpageHeader({ title: '收藏', back: '#/home' })}${emptyBlock({
        iconName: 'database',
        title: '收藏加载失败',
        desc: error.message || '请稍后重试',
        actionLabel: '重试',
        action: 'retry'
      })}`;
      el.querySelector('[data-retry]')?.addEventListener('click', load);
    }
  }

  load();
  return el;
}
