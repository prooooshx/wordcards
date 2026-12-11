export const APP = {
  title: '字卡 · 梦角',
  version: '0.6.0'
};

/**
 * 功能开关。首版只打开核心闭环，其余模块保留入口。
 * 后续加功能时在这里打开，不需要改页面结构。
 */
export const FEATURES = {
  home: true,
  chat: true,
  cards: true,
  contacts: true,
  settings: true,
  backup: false,
  mail: false,
  moments: false,
  tarot: false,
  art: false,
  groupChat: false,
  push: false,
  proxyAI: false
};
