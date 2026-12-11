import { TAROT_DECK } from '../data/tarot.js';
import { icon } from '../components/icons.js';
import { showToast } from '../components/toast.js';
import { bindBack, emptyBlock, subpageHeader } from '../components/page.js';
import { addEntry, getEntries } from '../store/entries.js';
import { drawTarot, tarotCardMeaning } from '../services/tarot-logic.js';
import { formatChatDate, formatClock } from '../utils/date.js';
import { escapeHtml } from '../utils/html.js';

function snapshot(card) {
  return {
    id: card.id,
    number: card.number,
    name: card.name,
    symbol: card.symbol,
    keywords: Array.isArray(card.keywords) ? [...card.keywords] : [],
    reversed: Boolean(card.reversed),
    position: card.position,
    meaning: tarotCardMeaning(card)
  };
}

function cardVisual(card, index) {
  return `
    <div class="tarot-card ${card.reversed ? 'is-reversed' : ''}" style="--tarot-index:${index}">
      <span class="tarot-position">${escapeHtml(card.position || '此刻')}</span>
      <span class="tarot-symbol" aria-hidden="true">${escapeHtml(card.symbol || '✦')}</span>
      <span class="tarot-number">${escapeHtml(card.number || '')}</span>
      <strong class="tarot-name">${escapeHtml(card.name)}</strong>
      <span class="tarot-orientation">${card.reversed ? '逆位' : '正位'}</span>
      <p class="tarot-keywords">${escapeHtml((card.keywords || []).join(' · '))}</p>
    </div>
  `;
}

export function renderTarot() {
  const el = document.createElement('section');
  el.className = 'view-page tarot-page';
  el.innerHTML = subpageHeader({ title: '占卜', subtitle: '加载中…', back: '#/home' });

  bindBack(el, '#/home');

  let question = '';
  let spread = 1;
  let result = null;
  let history = [];
  let drawing = false;

  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-back]')) return;

    const chip = event.target.closest('[data-spread]');
    if (chip) {
      spread = Number(chip.dataset.spread) || 1;
      result = null;
      render();
      return;
    }

    if (event.target.closest('[data-draw]')) {
      draw();
      return;
    }

    const historyItem = event.target.closest('[data-history]');
    if (historyItem) {
      const entry = history.find((item) => item.id === historyItem.dataset.history);
      if (entry) {
        question = entry.question || '';
        spread = entry.cards?.length === 3 ? 3 : 1;
        result = entry;
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    if (event.target.closest('[data-ai]')) {
      showToast('AI 解牌需要先在「更多功能 → AI 设置」配置 Key');
    }
  });

  el.addEventListener('input', (event) => {
    const input = event.target.closest('[data-question]');
    if (input) question = input.value;
  });

  function resultHtml() {
    if (!result) {
      return `
        <section class="tarot-empty">
          <span class="tarot-back-card" aria-hidden="true">✦</span>
          <p>抽一张牌，听听此刻的答案。</p>
        </section>
      `;
    }

    const cards = Array.isArray(result.cards) ? result.cards : [];
    return `
      <section class="tarot-result">
        ${result.question ? `<p class="tarot-question">「${escapeHtml(result.question)}」</p>` : ''}
        <div class="tarot-cards ${cards.length === 3 ? 'is-three' : ''}">
          ${cards.map((card, index) => cardVisual(card, index)).join('')}
        </div>
        <div class="tarot-meanings">
          ${cards.map((card) => `
            <div class="tarot-meaning">
              <strong>${escapeHtml(card.position || '此刻')} · ${escapeHtml(card.name)} ${card.reversed ? '逆位' : '正位'}</strong>
              <p>${escapeHtml(card.meaning || '')}</p>
            </div>
          `).join('')}
        </div>
        <button class="tarot-ai-btn" type="button" data-ai>AI 解牌 · 待配置 Key</button>
        <p class="tarot-note">当前为本地牌义初版，不联网；AI 解牌接口已预留。</p>
      </section>
    `;
  }

  function render() {
    el.innerHTML = `
      ${subpageHeader({
        title: '占卜',
        subtitle: '本地塔罗 · 不接 AI',
        back: '#/home'
      })}

      <section class="tarot-input-card">
        <label class="field">
          <span class="field-label">想问什么（可选）</span>
          <textarea class="field-textarea tarot-question-input" data-question rows="2" maxlength="120"
            placeholder="例如：我们现在的连接怎么样？">${escapeHtml(question)}</textarea>
        </label>
        <div class="filter-chips tarot-spreads">
          <button class="chip ${spread === 1 ? 'is-active' : ''}" type="button"
            data-spread="1" aria-pressed="${spread === 1}">单张</button>
          <button class="chip ${spread === 3 ? 'is-active' : ''}" type="button"
            data-spread="3" aria-pressed="${spread === 3}">过去 · 现在 · 未来</button>
        </div>
        <button class="primary-btn tarot-draw-btn" type="button" data-draw ${drawing ? 'disabled' : ''}>
          ${drawing ? '洗牌中…' : '抽牌'}
        </button>
      </section>

      ${resultHtml()}

      ${history.length
        ? `<section class="tarot-history">
            <div class="calendar-section-head"><span>占卜记录</span><span>${history.length} 次</span></div>
            ${history.map((entry) => `
              <button class="tarot-history-row" type="button" data-history="${escapeHtml(entry.id)}">
                <span class="tarot-history-copy">
                  <strong>${escapeHtml(entry.question || '未填写问题')}</strong>
                  <span>${escapeHtml((entry.cards || []).map((card) => card.name).join(' · '))}</span>
                </span>
                <span class="tarot-history-time">
                  ${escapeHtml(formatChatDate(entry.createdAt))}
                  <small>${escapeHtml(formatClock(entry.createdAt))}</small>
                </span>
              </button>
            `).join('')}
          </section>`
        : ''}
    `;
  }

  async function draw() {
    if (drawing) return;
    drawing = true;
    render();

    try {
      const cards = drawTarot(TAROT_DECK, spread).map(snapshot);
      const entry = await addEntry('tarot', {
        question: question.trim(),
        spread,
        cards
      });
      history = [entry, ...history];
      result = entry;
      drawing = false;
      render();
    } catch (error) {
      console.error(error);
      drawing = false;
      showToast(error.message || '抽牌失败');
      render();
    }
  }

  async function load() {
    try {
      history = await getEntries('tarot', { descending: true });
      if (!el.isConnected) return;
      render();
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = `${subpageHeader({ title: '占卜', back: '#/home' })}${emptyBlock({
        iconName: 'database',
        title: '占卜记录加载失败',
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
