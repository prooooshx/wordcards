/**
 * 系统字卡种子。首次启动或升级种子版本时写入 IndexedDB。
 * 内容为原创示例，用户可以停用，但系统卡本身不删除。
 */
const SYSTEM_TIME = Date.parse('2026-01-01T00:00:00Z');

const RAW = {
  chat: [
    { text: '今天有没有好好吃饭？', tags: ['关心', '吃饭'] },
    { text: '别只啃饼干，夜宵也要认真吃。', tags: ['关心', '吃饭'] },
    { text: '我在呢，慢慢说。', tags: ['陪伴'] },
    { text: '累了就靠一会儿，不用逞强。', tags: ['安慰', '陪伴'] },
    { text: '今天最想和我分享什么？', tags: ['日常', '提问'] },
    { text: '看到你消息的时候，心情会变好。', tags: ['想念'] },
    { text: '出门记得看天气。', tags: ['关心', '提醒'] },
    { text: '早点睡，明天再想那些事。', tags: ['关心', '睡觉'] },
    { text: '想你了，就来和我说说话。', tags: ['想念'] },
    { text: '今天也辛苦啦。', tags: ['安慰', '日常'] },
    { text: '如果不想说话，我陪你安静一会儿。', tags: ['陪伴', '安慰'] },
    { text: '你刚才在忙什么呀？', tags: ['日常', '提问'] },
    { text: '记得喝水。', tags: ['关心', '提醒'] },
    { text: '今天的你也很可爱。', tags: ['夸夸'] },
    { text: '不管怎样，我站在你这边。', tags: ['支持', '安慰'] },
    { text: '要不要和我说说今天的小事？', tags: ['日常', '提问'] },
    { text: '别把自己逼得太紧。', tags: ['安慰', '关心'] },
    { text: '晚安，做个好梦。', tags: ['睡觉', '晚安'] }
  ],
  daily_quote: [
    { text: '别走，再陪我一会儿。', tags: ['陪伴'] },
    { text: '今天也要好好爱自己。', tags: ['温柔'] },
    { text: '慢慢来，我等你。', tags: ['陪伴'] },
    { text: '你在的地方，就是我想去的地方。', tags: ['想念'] },
    { text: '今天也会是温柔的一天。', tags: ['温柔'] },
    { text: '不用完美，只要是你。', tags: ['接纳'] },
    { text: '想和你一起浪费时间。', tags: ['陪伴'] },
    { text: '明天见，今天也见。', tags: ['日常'] },
    { text: '有你在，日子就有了声音。', tags: ['陪伴'] },
    { text: '先照顾好自己，再来找我。', tags: ['关心'] }
  ],
  letter: [
    { text: '见字如面。今天也很想你。', tags: ['想念'] },
    { text: '写这封信的时候，窗外刚好有风。', tags: ['日常'] },
    { text: '有些话想慢慢说给你听。', tags: ['温柔'] },
    { text: '等你有空，我们再一起做点什么。', tags: ['约定'] }
  ],
  moments: [
    { text: '今天的天空很好看。', tags: ['日常'] },
    { text: '路过一家店，想起你会喜欢。', tags: ['想念'] },
    { text: '日常碎片，也想和你分享。', tags: ['日常'] },
    { text: '今天的心情是晴天。', tags: ['日常'] }
  ],
  anniversary: [
    { text: '又一起走过了一段路。', tags: ['纪念'] },
    { text: '纪念日快乐，明年也一起。', tags: ['纪念', '约定'] },
    { text: '谢谢你还在我身边。', tags: ['感谢'] }
  ],
  period: [
    { text: '这几天别碰冰的。', tags: ['关心', '提醒'] },
    { text: '肚子疼就躺一会儿，我陪你。', tags: ['关心', '陪伴'] },
    { text: '记得喝热水，早点休息。', tags: ['关心', '提醒'] },
    { text: '不舒服要告诉我。', tags: ['关心'] }
  ],
  gift: [
    { text: '看到一个小东西，觉得很适合你。', tags: ['礼物'] },
    { text: '礼物不贵，心意很满。', tags: ['礼物'] },
    { text: '想把这束花送给你。', tags: ['礼物', '浪漫'] }
  ],
  dream: [
    { text: '昨晚梦见你了。', tags: ['梦'] },
    { text: '梦里的我们去了很远的地方。', tags: ['梦'] },
    { text: '醒来还记得那个梦。', tags: ['梦'] }
  ],
  interaction: [
    { text: '过来，牵一下手。', tags: ['互动', '亲密'] },
    { text: '一起靠在沙发上看电影吧。', tags: ['互动', '日常'] },
    { text: '今天想和你去街上走走。', tags: ['互动', '日常'] },
    { text: '抱一下，就一会儿。', tags: ['互动', '亲密'] }
  ]
};

let sequence = 0;

export const DEFAULT_CARDS = Object.entries(RAW).flatMap(([module, items]) =>
  items.map((item, index) => {
    const text = typeof item === 'string' ? item : item.text;
    const tags = typeof item === 'string' ? [] : item.tags || [];
    return {
      id: `sys_${module}_${String(index + 1).padStart(3, '0')}`,
      module,
      text,
      tags,
      source: 'system',
      enabled: true,
      createdAt: SYSTEM_TIME + sequence++,
      updatedAt: SYSTEM_TIME
    };
  })
);
