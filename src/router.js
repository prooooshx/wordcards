import { renderHome } from './views/home.js';
import { renderCards } from './views/cards.js';
import { renderSettings } from './views/settings.js';

const TABS = new Set(['home', 'cards', 'settings']);
const VIEWS = {
  home: renderHome,
  cards: renderCards,
  settings: renderSettings
};

let currentTab = null;
let onTabChange = null;

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '').split('?')[0];
  const tab = raw.split('/')[0] || 'home';
  return TABS.has(tab) ? tab : 'home';
}

function render(tab) {
  if (tab === currentTab) return;
  currentTab = tab;

  const host = document.getElementById('view');
  if (!host) return;

  host.replaceChildren(VIEWS[tab]());
  host.classList.remove('view-enter');
  void host.offsetWidth;
  host.classList.add('view-enter');

  window.scrollTo(0, 0);
  onTabChange?.(tab);
}

function handleHashChange() {
  render(parseHash());
}

export function startRouter({ onTabChange: handler } = {}) {
  onTabChange = handler;
  window.addEventListener('hashchange', handleHashChange);
  render(parseHash());
}

export function navigate(tab) {
  if (!TABS.has(tab)) return;
  if (parseHash() === tab) return;
  location.hash = `#/${tab}`;
}
