import { renderHome } from './views/home.js';
import { renderCards } from './views/cards.js';
import { renderSettings } from './views/settings.js';
import { renderChat } from './views/chat.js';
import { renderMail } from './views/mail.js';
import { renderGroup } from './views/group.js';
import { renderMoments } from './views/moments.js';
import { renderCalendar } from './views/calendar.js';
import { renderAnniversary } from './views/anniversary.js';
import { renderTarot } from './views/tarot.js';
import { renderFavorites } from './views/favorites.js';
import { renderMore } from './views/more.js';

const TABS = new Set(['home', 'cards', 'settings']);
const VIEWS = {
  home: renderHome,
  cards: renderCards,
  settings: renderSettings,
  chat: renderChat,
  mail: renderMail,
  group: renderGroup,
  moments: renderMoments,
  calendar: renderCalendar,
  anniversary: renderAnniversary,
  tarot: renderTarot,
  favorites: renderFavorites,
  more: renderMore
};

let currentRoute = null;
let onTabChange = null;

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '').split('?')[0];
  const segments = raw
    .split('/')
    .filter(Boolean)
    .map((part) => {
      try {
        return decodeURIComponent(part);
      } catch {
        return part;
      }
    });

  const tab = VIEWS[segments[0]] ? segments[0] : 'home';
  return { tab, segments };
}

function routeKey(route) {
  return route.segments.join('/') || 'home';
}

function render(route) {
  const key = routeKey(route);
  if (key === currentRoute) return;
  currentRoute = key;

  const host = document.getElementById('view');
  if (!host) return;

  const previous = host.firstElementChild;
  if (previous?.__cleanup) {
    try {
      previous.__cleanup();
    } catch (error) {
      console.warn('页面清理失败', error);
    }
  }

  host.replaceChildren(VIEWS[route.tab]({ segments: route.segments }));
  host.classList.remove('view-enter');
  void host.offsetWidth;
  host.classList.add('view-enter');

  window.scrollTo(0, 0);
  onTabChange?.(TABS.has(route.tab) ? route.tab : 'home');
}

function handleHashChange() {
  render(parseHash());
}

export function startRouter({ onTabChange: handler } = {}) {
  onTabChange = handler;
  window.addEventListener('hashchange', handleHashChange);
  render(parseHash());
}

export function navigate(tab, path = []) {
  if (!VIEWS[tab]) return;
  const parts = Array.isArray(path) ? path : [path];
  const hash = `#/${[tab, ...parts].map((part) => encodeURIComponent(part)).join('/')}`;
  if (location.hash === hash) return;
  location.hash = hash;
}
