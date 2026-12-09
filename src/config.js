export const APP = {
  name: 'Mochi',
  title: '字卡 · 梦角',
  version: '0.1.0'
};

/**
 * 功能开关。首版只打开核心闭环，其余模块保留入口。
 * 后续加功能时在这里打开，不需要改页面结构。
 */
export const FEATURES = {
  home: true,
  chat: false,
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

/**
 * M1 外壳预览用的占位数据。
 * M3 接入 IndexedDB 后，这些值会由联系人/字卡/打卡数据替换。
 */
export const HOME_PLACEHOLDER = {
  contactName: 'Edm',
  userName: '我',
  togetherSince: '2018-03-05',
  togetherLabel: '和老公在一起',
  dailyQuote: '别走，再陪我一会儿。',
  checkinDays: 72,
  checkedIn: true
};
