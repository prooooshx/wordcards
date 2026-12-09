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
  const parts = raw.split('/').filter(Boolean);
  const tab = TABS.has(parts[0]) ? parts[0] : 'home';
  const param = parts[1] ? decodeURIComponent(parts[1]) : null;
  return { tab, param };
}

function routeKey(route) {
  return route.param ? `${route.tab}/${route.param}` : route.tab;
}

function render(route) {
  const key = routeKey(route);
  if (key === currentRoute) return;
  currentRoute = key;

  const host = document.getElementById('view');
  if (!host) return;

  host.replaceChildren(VIEWS[route.tab]({ param: route.param }));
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

export function navigate(tab, param = null) {
  if (!TABS.has(tab)) return;
  const hash = param ? `#/${tab}/${encodeURIComponent(param)}` : `#/${tab}`;
  if (location.hash === hash) return;
  location.hash = hash;
}
