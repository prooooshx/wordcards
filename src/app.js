import { APP } from './config.js';
import { icon } from './components/icons.js';
import { showToast } from './components/toast.js';
import { startRouter, navigate } from './router.js';
import { ensureSeed } from './store/seed.js';
import { startReplyEngine } from './services/reply-engine.js';
import { startLetterEngine } from './services/letter-engine.js';

const TABS = [
  { id: 'home', label: '首页', icon: 'phone' },
  { id: 'cards', label: '字卡库', icon: 'cards' },
  { id: 'settings', label: '设置', icon: 'sun' }
];

function buildTabbar() {
  const host = document.getElementById('tabbar');
  if (!host) return;

  host.innerHTML = `
    <div class="page-dots" aria-hidden="true">
      ${TABS.map((tab) => `<span class="dot" data-dot="${tab.id}"></span>`).join('')}
    </div>
    <nav class="tabbar" role="tablist" aria-label="主导航">
      ${TABS.map((tab) => `
        <button class="tab" type="button" role="tab" data-tab="${tab.id}"
          aria-label="${tab.label}" aria-selected="false">
          ${icon(tab.icon, { size: 24 })}
        </button>
      `).join('')}
    </nav>
  `;

  host.querySelectorAll('.tab').forEach((button) => {
    button.addEventListener('click', () => {
      const segments = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
      const isSubpage = segments.length > 1;

      if (button.classList.contains('is-active') && !isSubpage) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      navigate(button.dataset.tab);
    });
  });
}

function setActiveTab(tab) {
  document.querySelectorAll('.tab').forEach((button) => {
    const active = button.dataset.tab === tab;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', String(active));
  });

  document.querySelectorAll('.dot').forEach((dot) => {
    dot.classList.toggle('is-active', dot.dataset.dot === tab);
  });
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => {
      console.warn('Service Worker 注册失败', error);
    });
  });
}

function showInstallHint() {
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone = window.matchMedia('(display-mode: standalone)').matches
    || navigator.standalone === true;

  if (!isIOS || standalone) return;
  if (sessionStorage.getItem('wordcards.installHint')) return;

  sessionStorage.setItem('wordcards.installHint', '1');
  setTimeout(() => {
    showToast('分享 → 添加到主屏幕，即可全屏使用', 4200);
  }, 2600);
}

function watchNetwork() {
  window.addEventListener('offline', () => showToast('已离线 · 数据仍在本地'));
  window.addEventListener('online', () => showToast('网络已恢复'));
}

function watchErrors() {
  window.addEventListener('unhandledrejection', (event) => {
    if (event.reason?.name === 'AbortError') return;
    console.error('未处理的异步错误', event.reason);
    showToast('操作没有完成，请再试一次');
  });

  window.addEventListener('error', (event) => {
    console.error('未捕获的错误', event.error || event.message);
  });
}

function boot() {
  document.title = APP.title;
  buildTabbar();
  startRouter({ onTabChange: setActiveTab });
  registerServiceWorker();
  showInstallHint();
  watchNetwork();
  watchErrors();

  ensureSeed().catch((error) => {
    console.warn('系统字卡初始化失败', error);
  });

  startReplyEngine().catch((error) => {
    console.warn('回复引擎启动失败', error);
  });

  startLetterEngine().catch((error) => {
    console.warn('信箱引擎启动失败', error);
  });
}

boot();
