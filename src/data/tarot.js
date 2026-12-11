/**
 * 22 张大阿卡纳初版牌组。牌义为原创简述，后续可替换为更完整的韦特释义。
 */
export const TAROT_DECK = [
  {
    id: 'fool',
    number: '0',
    name: '愚者',
    symbol: '🌀',
    keywords: ['新开始', '自由', '冒险'],
    upright: '新的阶段正在打开，允许自己带着好奇迈出第一步。',
    reversedMeaning: '别急着出发，先确认方向和脚下是否稳妥。'
  },
  {
    id: 'magician',
    number: 'I',
    name: '魔术师',
    symbol: '✨',
    keywords: ['行动', '创造', '掌控'],
    upright: '你已经拥有需要的工具，现在是把想法变成行动的时候。',
    reversedMeaning: '小心只想不做，或者把力气用在了不该用的地方。'
  },
  {
    id: 'high-priestess',
    number: 'II',
    name: '女祭司',
    symbol: '🌙',
    keywords: ['直觉', '安静', '秘密'],
    upright: '答案在安静里，先听自己的直觉，不必急着说出口。',
    reversedMeaning: '别忽略心里那个细小的声音，也不要替别人猜太多。'
  },
  {
    id: 'empress',
    number: 'III',
    name: '皇后',
    symbol: '🌷',
    keywords: ['丰盛', '照顾', '温柔'],
    upright: '适合好好照顾自己，也适合让关系里多一点松弛和温柔。',
    reversedMeaning: '付出太多会累，先把自己的杯子倒满。'
  },
  {
    id: 'emperor',
    number: 'IV',
    name: '皇帝',
    symbol: '🏛️',
    keywords: ['秩序', '边界', '责任'],
    upright: '需要一点结构和边界，把重要的事排好顺序。',
    reversedMeaning: '过度控制会让关系变紧，试着留出呼吸的空间。'
  },
  {
    id: 'hierophant',
    number: 'V',
    name: '教皇',
    symbol: '📜',
    keywords: ['规则', '承诺', '传统'],
    upright: '适合谈清楚彼此的约定，认真对待正在承诺的事。',
    reversedMeaning: '不必被旧规则绑住，你们的相处方式可以由你们自己定义。'
  },
  {
    id: 'lovers',
    number: 'VI',
    name: '恋人',
    symbol: '💞',
    keywords: ['选择', '连接', '心意'],
    upright: '这是关于心意和选择的一张牌，坦诚会带来更近的连接。',
    reversedMeaning: '犹豫和回避会消耗彼此，先弄清楚自己真正想要什么。'
  },
  {
    id: 'chariot',
    number: 'VII',
    name: '战车',
    symbol: '🛞',
    keywords: ['前进', '意志', '方向'],
    upright: '方向已经清楚，集中注意力往前推进。',
    reversedMeaning: '太用力反而会偏，先停一下重新握稳方向。'
  },
  {
    id: 'strength',
    number: 'VIII',
    name: '力量',
    symbol: '🦁',
    keywords: ['勇气', '耐心', '温柔'],
    upright: '真正的力量不是硬撑，而是温柔而坚定地面对。',
    reversedMeaning: '别把害怕藏起来，承认它反而会让你更有力量。'
  },
  {
    id: 'hermit',
    number: 'IX',
    name: '隐者',
    symbol: '🕯️',
    keywords: ['独处', '寻找', '内省'],
    upright: '这段关系里需要一点自己的空间，安静想清楚再回应。',
    reversedMeaning: '独处太久会变成封闭，记得给在意的人留一扇门。'
  },
  {
    id: 'wheel',
    number: 'X',
    name: '命运之轮',
    symbol: '🎡',
    keywords: ['转折', '周期', '变化'],
    upright: '事情正在转动，顺势而为比强行抓住更有效。',
    reversedMeaning: '低潮只是周期的一部分，不必把此刻当成永远。'
  },
  {
    id: 'justice',
    number: 'XI',
    name: '正义',
    symbol: '⚖️',
    keywords: ['平衡', '诚实', '因果'],
    upright: '需要一次诚实、公平的沟通，把话说清楚。',
    reversedMeaning: '别用道理压住感受，也别委屈自己维持表面平衡。'
  },
  {
    id: 'hanged-man',
    number: 'XII',
    name: '倒吊人',
    symbol: '🙃',
    keywords: ['暂停', '换位', '等待'],
    upright: '暂时停下来不是退步，换个角度看会看到新的答案。',
    reversedMeaning: '如果等待已经变成拖延，就该做一个决定了。'
  },
  {
    id: 'death',
    number: 'XIII',
    name: '死神',
    symbol: '🦋',
    keywords: ['结束', '蜕变', '放下'],
    upright: '旧的阶段正在结束，放下之后才有新的空间。',
    reversedMeaning: '抓住过去不放会让你停在原地，允许自己告别。'
  },
  {
    id: 'temperance',
    number: 'XIV',
    name: '节制',
    symbol: '🍵',
    keywords: ['调和', '节奏', '耐心'],
    upright: '慢一点，找到属于你们的节奏和分寸。',
    reversedMeaning: '过度或不足都会失衡，回到中间的位置。'
  },
  {
    id: 'devil',
    number: 'XV',
    name: '恶魔',
    symbol: '⛓️',
    keywords: ['执念', '欲望', '束缚'],
    upright: '留意让你反复内耗的执念，它可能比事情本身更重。',
    reversedMeaning: '你正在松开一条束缚，继续把主动权拿回来。'
  },
  {
    id: 'tower',
    number: 'XVI',
    name: '高塔',
    symbol: '🗼',
    keywords: ['打破', '真相', '重建'],
    upright: '某个旧的认知正在被打破，真相会带来短暂的不适。',
    reversedMeaning: '变化没有想象中可怕，别为了安全继续假装。'
  },
  {
    id: 'star',
    number: 'XVII',
    name: '星星',
    symbol: '⭐',
    keywords: ['希望', '疗愈', '愿望'],
    upright: '保留一点天真的期待，疗愈正在慢慢发生。',
    reversedMeaning: '别因为一次失望就把所有希望关掉。'
  },
  {
    id: 'moon',
    number: 'XVIII',
    name: '月亮',
    symbol: '🌙',
    keywords: ['不安', '潜意识', '想象'],
    upright: '有些不安来自想象而不是事实，先别急着下结论。',
    reversedMeaning: '雾正在散开，你会发现事情比你担心的清楚。'
  },
  {
    id: 'sun',
    number: 'XIX',
    name: '太阳',
    symbol: '☀️',
    keywords: ['明朗', '快乐', '靠近'],
    upright: '气氛正在变明朗，适合坦率表达喜欢和开心。',
    reversedMeaning: '快乐需要被看见，不要因为习惯而忽略已经拥有的好。'
  },
  {
    id: 'judgement',
    number: 'XX',
    name: '审判',
    symbol: '📯',
    keywords: ['觉醒', '决定', '回应'],
    upright: '是时候回应心里的召唤，做一个清楚的决定。',
    reversedMeaning: '反复回头只会拖慢你，承认已经发生的事。'
  },
  {
    id: 'world',
    number: 'XXI',
    name: '世界',
    symbol: '🌍',
    keywords: ['完成', '圆满', '整合'],
    upright: '一个阶段正在完整收束，适合庆祝和感谢走过的路。',
    reversedMeaning: '还差最后一步，别在快到终点时放弃。'
  }
];
