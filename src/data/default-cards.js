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
  pat: [
    { text: '你轻轻拍了拍 {name} 的头。', tags: ['亲密'] },
    { text: '你戳了戳 {name} 的脸。', tags: ['调皮'] },
    { text: '你揉了揉 {name} 的头发。', tags: ['亲密'] },
    { text: '你拍了拍 {name} 的肩膀，说辛苦了。', tags: ['关心'] },
    { text: '你牵起 {name} 的手晃了晃。', tags: ['亲密'] },
    { text: '你从背后轻轻抱了抱 {name}。', tags: ['亲密'] },
    { text: '你把 {name} 的衣角拉了一下。', tags: ['调皮'] },
    { text: '你捏了捏 {name} 的脸。', tags: ['调皮'] },
    { text: '你往 {name} 手里塞了一颗糖。', tags: ['关心'] },
    { text: '你在 {name} 旁边坐下，靠了一会儿。', tags: ['陪伴'] },
    { text: '你给 {name} 递了一杯热水。', tags: ['关心'] },
    { text: '你轻轻敲了敲 {name} 的额头。', tags: ['调皮'] },
    { text: '你用额头碰了碰 {name} 的额头。', tags: ['亲密'] },
    { text: '你把 {name} 的头发扎成一个小揪揪。', tags: ['调皮'] },
    { text: '你戳了戳 {name} 的腰，看 TA 躲不躲。', tags: ['调皮'] },
    { text: '你拍了拍 {name} 的背，让 TA 慢一点。', tags: ['安慰'] },
    { text: '你给 {name} 盖好被子。', tags: ['关心'] },
    { text: '你把 {name} 圈进怀里，抱了一小会儿。', tags: ['亲密'] },
    { text: '你拍了拍 {name} 的枕头，催 TA 睡觉。', tags: ['关心'] },
    { text: '你在 {name} 的手心画了一颗心。', tags: ['亲密'] },
    { text: '你翻了翻 {name} 的口袋，找到一颗糖。', tags: ['调皮'] },
    { text: '你摸了摸 {name} 的头，什么也没说。', tags: ['陪伴'] },
    { text: '你忽然凑近，吓了 {name} 一下。', tags: ['调皮'] },
    { text: '你隔着屏幕拍了拍 {name}。', tags: ['日常'] }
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
    { text: '等你有空，我们再一起做点什么。', tags: ['约定'] },
    { text: '今天路过我们常去的那条街，店里还放着以前的歌。', tags: ['日常', '想念'] },
    { text: '风把树叶吹得沙沙响，忽然就想给你写信。', tags: ['日常'] },
    { text: '我在这边一切都好，不用惦记。', tags: ['安抚'] },
    { text: '只是偶尔会想，你现在在做什么。', tags: ['想念'] },
    { text: '记得按时吃饭，别总拿忙当借口。', tags: ['关心'] },
    { text: '天气转凉了，出门多加一件衣服。', tags: ['关心'] },
    { text: '有些话在聊天里说不出口，就写在这里。', tags: ['温柔'] },
    { text: '你不用急着回复我，慢慢看就好。', tags: ['安抚'] },
    { text: '我喜欢听你讲那些很小的事。', tags: ['陪伴'] },
    { text: '哪怕只是今天吃了什么、路上看见了什么。', tags: ['日常'] },
    { text: '如果累了，就停下来休息一会儿。', tags: ['关心'] },
    { text: '世界很吵，但你可以慢一点。', tags: ['安抚'] },
    { text: '我把今天的月亮拍下来了，可惜不能夹在信里。', tags: ['想念', '日常'] },
    { text: '等下次见面，想和你一起去散步。', tags: ['约定'] },
    { text: '不用成为很厉害的人，做你自己就好。', tags: ['支持'] },
    { text: '你难过的时候，我会一直在。', tags: ['陪伴', '支持'] },
    { text: '想说的话有很多，写到最后又觉得你都知道。', tags: ['温柔'] },
    { text: '这封信写得很慢，因为每一句都想写给你。', tags: ['想念'] },
    { text: '收到信的时候，替我把窗打开一会儿。', tags: ['温柔'] },
    { text: '祝你今天也有好心情。', tags: ['日常'] },
    { text: '晚安，明天见。', tags: ['晚安'] },
    { text: '期待你的回信。', tags: ['期待'] },
    { text: '如果你也想我，就在心里说一声。', tags: ['想念'] },
    { text: '纸短情长，剩下的见面再讲。', tags: ['约定', '想念'] }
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
