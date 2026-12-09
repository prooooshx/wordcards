import { renderHome } from './views/home.js';
import { renderCards } from './views/cards.js';
import { renderSettings } from './views/settings.js';

const TABS = new Set(['home', 'cards', 'settings']);
const VIEWS = {
  home: renderHome,
  cards: renderCards,
  settings: renderSettings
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

  const tab = TABS.has(segments[0]) ? segments[0] : 'home';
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

  host.replaceChildren(VIEWS[route.tab]({ segments: route.segments }));
  host.classList.remove('view-enter');
  void host.offsetWidth;
  host.classList.add('view-enter');

  window.scrollTo(0, 0);
  onTabChange?.(route.tab);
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
  if (!TABS.has(tab)) return;
  const parts = Array.isArray(path) ? path : [path];
  const hash = `#/${[tab, ...parts].map((part) => encodeURIComponent(part)).join('/')}`;
  if (location.hash === hash) return;
  location.hash = hash;
}
