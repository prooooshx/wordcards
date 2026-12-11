/**
 * 字卡模块定义。不同功能使用独立字卡库，梦角只从对应模块抽取。
 * enabled 表示该模块在首版是否已经可用。
 */
export const CARD_MODULES = [
  {
    id: 'chat',
    name: '聊天',
    icon: 'chat',
    desc: '梦角聊天时随机发送',
    enabled: true
  },
  {
    id: 'pat',
    name: '拍一拍',
    icon: 'hand',
    desc: '聊天里拍一拍时随机选择',
    enabled: true
  },
  {
    id: 'daily_quote',
    name: '今日寄语',
    icon: 'sparkles',
    desc: '首页每天随机一句',
    enabled: true
  },
  {
    id: 'letter',
    name: '信件',
    icon: 'mail',
    desc: '梦角回信时随机挑选',
    enabled: true
  },
  {
    id: 'moments',
    name: '朋友圈',
    icon: 'more',
    desc: '朋友圈文案与配图',
    enabled: false
  },
  {
    id: 'anniversary',
    name: '纪念日',
    icon: 'heart',
    desc: '纪念日当天的表达',
    enabled: false
  },
  {
    id: 'period',
    name: '经期关心',
    icon: 'calendar',
    desc: '经期期间的关心',
    enabled: false
  },
  {
    id: 'gift',
    name: '心意',
    icon: 'gift',
    desc: '礼物与红包相关',
    enabled: false
  },
  {
    id: 'dream',
    name: '梦记录',
    icon: 'moon',
    desc: '梦角做梦的内容',
    enabled: false
  },
  {
    id: 'interaction',
    name: '互动',
    icon: 'group',
    desc: '互动场景中的对话',
    enabled: false
  }
];
