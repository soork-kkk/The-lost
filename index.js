require('dotenv').config();

const {
  Client, GatewayIntentBits, Partials, ChannelType,
  PermissionFlagsBits, EmbedBuilder, ActionRowBuilder,
  ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder,
  TextInputStyle, StringSelectMenuBuilder, AttachmentBuilder
} = require('discord.js');

const sharp = require('sharp');
const dbs = require('./store');
const db = dbs.get();

db.channels ??= {};
db.channels.panels ??= {};
db.roles ??= {};
db.ai ??= { conversations: {}, escalations: {} };
db.ai.conversations ??= {};
db.ai.escalations ??= {};

const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-6.1-sol';

async function askLostAI(userId, question) {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('مفتاح OPENAI_API_KEY غير مضبوط في الاستضافة.');
  }

  const history = db.ai.conversations[userId] || [];
  const rulesText = Object.values(db.rules || {})
    .map(r => `${r.title}: ${r.content}`)
    .join('\n\n')
    .slice(0, 7000);

  const input = [
    ...history.slice(-12),
    { role: 'user', content: question }
  ];

  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      instructions:
        `أنت مساعد سيرفر The Lost في ديسكورد.
تحدث بالعربية السعودية الواضحة أو بلغة العضو.
أجب باختصار ووضوح.
ساعد في الأسئلة العامة.
لا تخترع قوانين أو صلاحيات أو معلومات خاصة بالسيرفر.
إذا لم تعرف معلومة خاصة بالسيرفر، وجّه العضو للقائد.
لا تطلب كلمات مرور أو مفاتيح API أو بيانات حساسة.

قوانين السيرفر:
${rulesText || 'لم تتم إضافة قوانين بعد.'}`,
      input
    })
  });

  const data = await response.json();

  if (!response.ok) {
    console.error('OpenAI error:', data);
    throw new Error(data.error?.message || 'تعذر الاتصال بالذكاء الاصطناعي.');
  }

  const answer = (data.output || [])
    .flatMap(x => x.content || [])
    .filter(x => x.type === 'output_text')
    .map(x => x.text)
    .join('\n')
    .trim();

  if (!answer) throw new Error('لم يصل رد من الذكاء الاصطناعي.');

  db.ai.conversations[userId] = [
    ...input,
    { role: 'assistant', content: answer }
  ].slice(-14);

  dbs.save();
  return answer;
}
const BRAND = 'The Lost';
const TZ = 'Asia/Riyadh';

db.channels ??= {};
db.channels.panels ??= {};
db.roles ??= {};
db.farm ??= {};
db.voice ??= {};
db.voiceSessions ??= {};
db.leaves ??= {};
db.rules ??= {};
db.tickets ??= {};
db.weeklyReports ??= [];
db.registrations ??= {};
db.promotions ??= {};
db.nicknameRequests ??= {};
db.settings ??= {};

Object.assign(db.settings, {
  reminderHour: 13,
  farmTarget: 750,
  timezone: TZ,
  ...db.settings
});

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates
  ],
  partials: [Partials.Channel, Partials.Message]
});

const COLORS = {
  purple: 0x38245e,
  green: 0x238636,
  red: 0xb42318
};

const PANEL_TYPES = [
  ['tickets', 'التكتات'],
  ['requests', 'التسجيل والترقيات'],
  ['nickname', 'تغيير الاسم'],
  ['leave', 'الإجازات'],
  ['rules', 'القوانين'],
  ['suggestions', 'الاقتراحات']
];

const embed = (title, desc, color = COLORS.purple) =>
  new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(desc)
    .setFooter({ text: BRAND })
    .setTimestamp();

const btn = (id, label, style = ButtonStyle.Primary, emoji) => {
  const b = new ButtonBuilder()
    .setCustomId(id)
    .setLabel(label)
    .setStyle(style);

  if (emoji) b.setEmoji(emoji);
  return b;
};

const row = (...buttons) =>
  new ActionRowBuilder().addComponents(...buttons);
// =============================
// التواصل مع قادة The Lost
// =============================

async function sendLeaderCase(guild, user, details) {
  if (!db.roles.leader) {
    throw new Error('لم يتم تحديد رتبة القادة. استخدم /set-leader-role أولاً.');
  }

  const role = await guild.roles.fetch(db.roles.leader).catch(() => null);

  if (!role) {
    throw new Error('رتبة القادة غير موجودة.');
  }

  await guild.members.fetch();

  const leaders = role.members.filter(member => !member.user.bot);

  if (!leaders.size) {
    throw new Error('لا يوجد أعضاء يحملون رتبة القادة.');
  }

  const id = String(Date.now());

  const history = (db.ai.conversations[user.id] || [])
    .slice(-8)
    .map(message => {
      const speaker = message.role === 'user' ? 'العضو' : 'الذكاء الاصطناعي';
      return `**${speaker}:** ${message.content}`;
    })
    .join('\n\n')
    .slice(0, 2500);

  const item = {
    id,
    guildId: guild.id,
    userId: user.id,
    details,
    context: history,
    status: 'pending',
    createdAt: Date.now(),
    leaderMessages: {}
  };

  db.ai.escalations[id] = item;

  let delivered = 0;

  for (const leader of leaders.values()) {
    try {
      const sent = await leader.send({
        embeds: [
          embed(
            `👑 طلب تواصل مع القائد #${id}`,
            `**العضو:** ${user.tag}\n` +
            `**معرف العضو:** ${user.id}\n\n` +
            `**تفاصيل الطلب:**\n${details}\n\n` +
            `**سياق المحادثة:**\n${history || 'لا توجد محادثة سابقة.'}\n\n` +
            `**طريقة الرد:** اضغط Reply على هذه الرسالة واكتب ردك، وسيصله للعضو مباشرة.`,
            COLORS.purple
          )
        ]
      });

      item.leaderMessages[leader.id] = sent.id;
      delivered++;

      dbs.save();
    } catch (error) {
      console.error(`تعذر إرسال الطلب للقائد ${leader.user.tag}:`, error);
    }
  }

  if (!delivered) {
    delete db.ai.escalations[id];
    dbs.save();
    throw new Error('تعذر إرسال الطلب لأي قائد. تأكد أن الرسائل الخاصة للقادة مفتوحة.');
  }

  return { id, delivered };
}
const isStaff = m =>
  !!m && (
    m.permissions?.has(PermissionFlagsBits.Administrator) ||
    m.permissions?.has(PermissionFlagsBits.ManageGuild) ||
    (db.roles.staff && m.roles?.cache?.has(db.roles.staff))
  );

const dateParts = (d = new Date()) => {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    weekday: 'short'
  }).formatToParts(d);

  return Object.fromEntries(p.map(x => [x.type, x.value]));
};

const dayKey = (d = new Date()) => {
  const p = dateParts(d);
  return `${p.year}-${p.month}-${p.day}`;
};

const weekStart = (d = new Date()) => {
  const p = dateParts(d);
  const x = new Date(`${p.year}-${p.month}-${p.day}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() - x.getUTCDay());
  return x.toISOString().slice(0, 10);
};

const fmt = ms => `${(ms / 3600000).toFixed(1)} ساعة`;

const parseDuration = s => {
  const m = String(s).trim().match(
    /^(\d{1,3})\s*(دقيقة|دقائق|د|يوم|ايام|أيام|ساعات|ساعة|س|h|d|m)$/i
  );

  if (!m) return null;

  const n = Number(m[1]);
  const u = m[2].toLowerCase();

  if (['د', 'دقيقة', 'دقائق', 'm'].includes(u)) return n * 60000;
  if (['س', 'ساعة', 'ساعات', 'h'].includes(u)) return n * 3600000;

  return n * 86400000;
};

function modal(id, title, fields) {
  const m = new ModalBuilder()
    .setCustomId(id)
    .setTitle(title);

  for (const [name, label, style = TextInputStyle.Short, required = true] of fields) {
    m.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId(name)
          .setLabel(label)
          .setStyle(style)
          .setRequired(required)
          .setMaxLength(style === TextInputStyle.Paragraph ? 1000 : 100)
      )
    );
  }

  return m;
}

// =============================
// اللوحات
// =============================

function panelPayload(type) {
  const panels = {
    tickets: {
      title: '🎫 تذاكر The Lost',
      desc: 'اختر نوع الطلب وسيتم فتح قناة خاصة بك مع الإدارة.',
      buttons: [
        ['ticket:complaint', 'شكوى', '🚨'],
        ['ticket:inquiry', 'استفسار', '❓'],
        ['ticket:admin', 'تواصل مع الإدارة', '🛡️'],
        ['ticket:compensation', 'طلب تعويض', '💰']
      ]
    },
    requests: {
      title: '📋 التسجيل والترقيات',
      desc: 'اختر الخدمة المطلوبة لإرسال طلبك إلى الإدارة.',
      buttons: [
        ['registration-open', 'طلب تسجيل عضو', '👥'],
        ['promotion-open', 'طلب ترقية', '⭐']
      ]
    },
    nickname: {
      title: '✏️ تغيير الاسم',
      desc: 'اضغط لتقديم الاسم الجديد المطلوب في السيرفر.',
      buttons: [
        ['nickname-open', 'طلب تغيير الاسم', '✏️']
      ]
    },
    leave: {
      title: '🌴 نظام الإجازات',
      desc: 'قدّم طلب إجازة أو أنهِ إجازتك الحالية.',
      buttons: [
        ['leave-open', 'طلب إجازة', '🌴'],
        ['leave-end', 'إنهاء إجازتي', '↩️']
      ]
    },
    rules: {
      title: '📜 قوانين The Lost',
      desc: 'اختر قسمًا لعرض قوانينه.',
      buttons: []
    },
    suggestions: {
      title: '💡 اقتراحات The Lost',
      desc: 'اضغط الزر واكتب اقتراحك، وسيُنشر في روم الاقتراحات.',
      buttons: [
        ['suggestion-open', 'إرسال اقتراح', '💡']
      ]
    }
  };

  return panels[type];
}

async function publishPanel(guild, type) {
  const chId = db.channels.panels?.[type];
  const ch = chId
    ? await guild.channels.fetch(chId).catch(() => null)
    : null;

  if (!ch || !ch.isTextBased() || !ch.send) {
    throw new Error('الروم غير محدد أو غير متاح. استخدم /set-panel-channel.');
  }

  const p = panelPayload(type);

  if (!p) throw new Error('نوع اللوحة غير معروف.');

  let components = [];

  if (type === 'rules') {
    const opts = Object.entries(db.rules)
      .slice(0, 25)
      .map(([k, v]) => ({
        label: String(v.title).slice(0, 100),
        value: k
      }));

    if (opts.length) {
      components = [
        row(
          new StringSelectMenuBuilder()
            .setCustomId('rules-select')
            .setPlaceholder('اختر قسم القوانين')
            .addOptions(opts)
        )
      ];
    }
  } else if (p.buttons.length) {
    const buttons = p.buttons.map(([id, label, emoji]) =>
      btn(id, label, ButtonStyle.Primary, emoji)
    );

    for (let i = 0; i < buttons.length; i += 5) {
      components.push(row(...buttons.slice(i, i + 5)));
    }
  }

  await ch.send({
    embeds: [embed(p.title, p.desc)],
    components
  });

  return ch;
}

async function publishAllPanels(guild) {
  const results = [];

  for (const [type, label] of PANEL_TYPES) {
    try {
      const ch = await publishPanel(guild, type);
      results.push(`✅ **${label}:** تم النشر في ${ch}`);
    } catch (error) {
      results.push(`❌ **${label}:** ${error.message}`);
    }
  }

  return results;
}

// =============================
// التكتات والطلبات
// =============================

async function openPrivateTicket(i, type, details) {
  const staff = db.roles.staff;

  const overwrites = [
    {
      id: i.guild.id,
      deny: [PermissionFlagsBits.ViewChannel]
    },
    {
      id: i.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles
      ]
    }
  ];

  if (staff) {
    overwrites.push({
      id: staff,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory
      ]
    });
  }

  const ticket = await i.guild.channels.create({
    name: `${type}-${i.user.username}`
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .slice(0, 90),
    type: ChannelType.GuildText,
    permissionOverwrites: overwrites,
    topic: `${BRAND} | ${type} | ${i.user.id}`
  });

  db.tickets[ticket.id] = {
    userId: i.user.id,
    type,
    createdAt: Date.now(),
    status: 'open',
    details
  };

  dbs.save();

  await ticket.send({
    content: `<@${i.user.id}> ${staff ? `<@&${staff}>` : ''}`,
    embeds: [
      embed(
        `طلب ${type}`,
        `صاحب الطلب: <@${i.user.id}>\n${details || 'اكتب تفاصيل طلبك هنا.'}`
      )
    ],
    components: [
      row(btn('ticket-close', 'إغلاق الطلب', ButtonStyle.Danger, '🔒'))
    ]
  });

  return ticket;
}

async function sendReview(i, title, description, buttons) {
  const ch = db.channels.review
    ? await i.guild.channels.fetch(db.channels.review).catch(() => null)
    : null;

  if (!ch || !ch.isTextBased()) {
    throw new Error('حدد روم مراجعة الطلبات باستخدام /set-review-channel.');
  }

  await ch.send({
    embeds: [embed(title, description)],
    components: [row(...buttons)]
  });
}

// =============================
// قرارات الإدارة
// =============================

async function decide(i, kind, uid, decision) {
  if (!isStaff(i.member)) {
    return i.reply({
      content: 'هذا الإجراء للإدارة فقط.',
      ephemeral: true
    });
  }

  const bucket = {
    registration: db.registrations,
    promotion: db.promotions,
    nickname: db.nicknameRequests,
    leave: db.leaves
  }[kind];

  const req = bucket?.[uid];

  if (!req || req.status !== 'pending') {
    return i.reply({
      content: 'تمت معالجة الطلب مسبقًا أو لم يعد موجودًا.',
      ephemeral: true
    });
  }

  const member = await i.guild.members.fetch(uid).catch(() => null);

  if (!member) {
    return i.reply({
      content: 'العضو غير موجود في السيرفر.',
      ephemeral: true
    });
  }

  if (kind === 'registration' && decision === 'accept') {
    const role = req.roleId
      ? i.guild.roles.cache.get(req.roleId)
      : i.guild.roles.cache.find(r => r.name === req.roleName);

    if (role) {
      await member.roles.add(role, `تسجيل معتمد بواسطة ${i.user.tag}`);
    }
  }

  if (kind === 'promotion' && decision === 'accept') {
    const role = req.roleId
      ? i.guild.roles.cache.get(req.roleId)
      : i.guild.roles.cache.find(r => r.name === req.wanted);

    if (role) {
      await member.roles.add(role, `ترقية معتمدة بواسطة ${i.user.tag}`);
    }
  }

  if (kind === 'nickname' && decision === 'accept') {
    const ok = await member
      .setNickname(req.nickname, `اعتماد تغيير الاسم بواسطة ${i.user.tag}`)
      .then(() => true)
      .catch(() => false);

    if (!ok) {
      return i.reply({
        content: 'تعذر تغيير الاسم. تأكد من صلاحية Manage Nicknames وأن رتبة البوت أعلى من رتبة العضو.',
        ephemeral: true
      });
    }
  }

  if (kind === 'leave' && decision === 'accept') {
    const ms = parseDuration(req.duration);

    if (!ms) {
      return i.reply({
        content: 'صيغة المدة غير مفهومة.',
        ephemeral: true
      });
    }

    req.savedRoles = member.roles.cache
      .filter(r => r.id !== i.guild.id && r.id !== client.user.id)
      .map(r => r.id);

    req.endsAt = Date.now() + ms;
    req.status = 'approved';
    req.decidedBy = i.user.id;
    req.decidedAt = Date.now();

    await member.roles
      .remove(req.savedRoles, `إجازة معتمدة بواسطة ${i.user.tag}`)
      .catch(() => {});
  }

  if (!(kind === 'leave' && decision === 'accept')) {
    req.status = decision === 'accept' ? 'accepted' : 'rejected';
    req.decidedBy = i.user.id;
    req.decidedAt = Date.now();
  }

  dbs.save();

  await member.send(
    `${decision === 'accept' ? 'تم قبول' : 'تم رفض'} طلب ${kind} في ${BRAND}.`
  ).catch(() => {});

  return i.update({
    embeds: [
      embed(
        `${decision === 'accept' ? '✅ قبول' : '❌ رفض'} الطلب`,
        `العضو: <@${uid}>\nالقرار بواسطة: ${i.user}`,
        decision === 'accept' ? COLORS.green : COLORS.red
      )
    ],
    components: []
  });
}

async function restoreLeave(guild, uid, early) {
  const req = db.leaves[uid];

  if (!req || req.status !== 'approved') return false;

  const m = await guild.members.fetch(uid).catch(() => null);

  if (m && req.savedRoles?.length) {
    await m.roles.add(req.savedRoles, 'إعادة رتب بعد انتهاء الإجازة').catch(() => {});
  }

  req.status = early ? 'ended-early' : 'completed';
  req.endedAt = Date.now();

  dbs.save();

  if (m) {
    await m.send('انتهت إجازتك وتمت إعادة الرتب المحفوظة.').catch(() => {});
  }

  return true;
}

// =============================
// الفويس والتقارير
// =============================

async function voiceTotal(uid, week) {
  const v = db.voice[uid] || {};
  let total = v.weeks?.[week] || 0;
  const s = db.voiceSessions[uid];

  if (s?.startedAt && s.week === week) {
    total += Date.now() - s.startedAt;
  }

  return total;
}

async function makeTop(guild, week) {
  const scores = [];

  for (const [uid, v] of Object.entries(db.voice)) {
    let ms = v.weeks?.[week] || 0;
    const s = db.voiceSessions[uid];

    if (s?.startedAt && s.week === week) {
      ms += Date.now() - s.startedAt;
    }

    if (ms > 0) {
      const m = await guild.members.fetch(uid).catch(() => null);
      scores.push({
        name: m?.displayName || `عضو ${uid.slice(-4)}`,
        ms
      });
    }
  }

  scores.sort((a, b) => b.ms - a.ms);
  const lines = scores.slice(0, 10);

  const svg = `
  <svg width="1200" height="700" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g">
        <stop stop-color="#160d25"/>
        <stop offset="1" stop-color="#3b1d58"/>
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" rx="32" fill="url(#g)"/>
    <text x="600" y="75" text-anchor="middle" fill="white" font-size="46" font-family="Arial" font-weight="bold">THE LOST • VOICE TOP</text>
    <text x="600" y="118" text-anchor="middle" fill="#c9b6e8" font-size="22" font-family="Arial">Week ${week}</text>
    ${lines.map((x, i) => `
      <text x="90" y="${190 + i * 47}" fill="#fff" font-size="27" font-family="Arial">${i + 1}. ${escapeXml(x.name)}</text>
      <text x="1090" y="${190 + i * 47}" text-anchor="end" fill="#d6b8ff" font-size="25" font-family="Arial">${(x.ms / 3600000).toFixed(1)} h</text>
      <rect x="90" y="${202 + i * 47}" width="${Math.max(20, Math.round(850 * x.ms / (lines[0]?.ms || 1)))}" height="7" rx="3" fill="#a879e8"/>
    `).join('')}
  </svg>`;

  return {
    img: await sharp(Buffer.from(svg)).png().toBuffer(),
    scores: lines
  };
}

function escapeXml(s) {
  return String(s).replace(/[<>&"']/g, c => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    '"': '&quot;',
    "'": '&apos;'
  }[c]));
}

async function weeklyClose(guild) {
  const current = weekStart();
  const prev = db.settings.lastWeek;

  if (!prev) {
    db.settings.lastWeek = current;
    dbs.save();
    return;
  }

  if (current === prev) return;

  for (const [uid, s] of Object.entries(db.voiceSessions)) {
    if (s.startedAt) {
      db.voice[uid] ??= { weeks: {} };
      db.voice[uid].weeks[prev] =
        (db.voice[uid].weeks[prev] || 0) + (Date.now() - s.startedAt);

      s.startedAt = Date.now();
      s.week = current;
    }
  }

  dbs.save();

  const { img, scores } = await makeTop(guild, prev);
  const ch = db.channels.reports
    ? await guild.channels.fetch(db.channels.reports).catch(() => null)
    : null;

  if (ch) {
    await ch.send({
      content: `🏆 **Voice TOP — ${prev}**`,
      files: [
        new AttachmentBuilder(img, {
          name: `the-lost-top-${prev}.png`
        })
      ]
    }).catch(() => {});
  }

  db.weeklyReports.push({
    week: prev,
    createdAt: Date.now(),
    scores
  });

  db.settings.lastWeek = current;
  dbs.save();
}

// =============================
// التذكيرات والمهام المجدولة
// =============================

async function scheduled() {
  const g = client.guilds.cache.get(db.guildId || process.env.GUILD_ID);
  if (!g) return;

  const p = dateParts();
  const today = dayKey();
  const hour = Number(p.hour);
  const minute = Number(p.minute);

  if (
    hour === db.settings.reminderHour &&
    minute === 0 &&
    db.settings.lastReminder !== today
  ) {
    const ch = db.channels.farm
      ? await g.channels.fetch(db.channels.farm).catch(() => null)
      : null;

    if (ch) {
      await ch.send(
        `⏰ ${db.roles.members ? `<@&${db.roles.members}>` : '@here'} تذكير الفارم اليومي: المطلوب **${db.settings.farmTarget} قطعة** وإرفاق صورة الإثبات قبل منتصف الليل بتوقيت السعودية.`
      ).catch(() => {});
    }

    db.settings.lastReminder = today;
    dbs.save();
  }

  if (hour === 0 && minute === 0 && db.settings.lastMidnight !== today) {
    const yesterday = new Date(Date.now() - 86400000);
    const key = dayKey(yesterday);
    const members = await g.members.fetch().catch(() => null);

    if (members) {
      for (const m of members.values()) {
        if (!m.user.bot) {
          db.farm[m.id] ??= {};

          if (!db.farm[m.id][key]) {
            db.farm[m.id][key] = {
              status: 'missed',
              at: Date.now()
            };
          }
        }
      }
    }

    db.settings.lastMidnight = today;
    dbs.save();
  }

  for (const [uid, r] of Object.entries(db.leaves)) {
    if (r.status === 'approved' && r.endsAt <= Date.now()) {
      await restoreLeave(g, uid, false);
    }
  }

  await weeklyClose(g);
}

client.once('ready', () => {
  console.log(`${BRAND} online as ${client.user.tag}`);
  setInterval(() => scheduled().catch(console.error), 60000);
  scheduled().catch(console.error);
});

// =============================
// إثباتات الفارم
// =============================

client.on('messageCreate', async m => {
  if (m.author.bot || !m.guild) return;

  if (m.channel.id === db.channels.farm) {
    const has = m.attachments.some(a =>
      (a.contentType || '').startsWith('image/')
    );

    if (has) {
      const k = dayKey();

      db.farm[m.author.id] ??= {};
      db.farm[m.author.id][k] = {
        status: 'submitted',
        at: Date.now(),
        messageId: m.id
      };

      dbs.save();

      await m.reply(
        `✅ تم تسجيل إثباتك لهذا اليوم. المطلوب ${db.settings.farmTarget} قطعة.`
      ).catch(() => {});
    }
  }
});

// =============================
// تتبع الفويس
// =============================

client.on('voiceStateUpdate', (oldS, newS) => {
  const uid = newS.id;
  const session = db.voiceSessions[uid];

  if (
    oldS.channelId &&
    oldS.channelId !== newS.channelId &&
    session?.startedAt
  ) {
    const wk = session.week || weekStart(new Date(session.startedAt));

    db.voice[uid] ??= { weeks: {} };
    db.voice[uid].weeks[wk] =
      (db.voice[uid].weeks[wk] || 0) + (Date.now() - session.startedAt);

    delete db.voiceSessions[uid];

    if (newS.channelId) {
      db.voiceSessions[uid] = {
        startedAt: Date.now(),
        week: weekStart()
      };
    }

    dbs.save();
  } else if (!oldS.channelId && newS.channelId) {
    db.voiceSessions[uid] = {
      startedAt: Date.now(),
      week: weekStart()
    };

    dbs.save();
  }
});

// =============================
// الترحيب
// =============================

client.on('guildMemberAdd', async member => {
  const ch =
    member.guild.systemChannel ||
    member.guild.channels.cache.find(c =>
      c.type === ChannelType.GuildText &&
      c.permissionsFor(member.guild.members.me)?.has(PermissionFlagsBits.SendMessages)
    );

  if (!ch) return;

  const svg = `
  <svg width="1200" height="420" xmlns="http://www.w3.org/2000/svg">
    <rect width="100%" height="100%" rx="28" fill="#1b1029"/>
    <text x="600" y="130" fill="#fff" text-anchor="middle" font-size="58" font-family="Arial" font-weight="bold">WELCOME TO THE LOST</text>
    <text x="600" y="220" fill="#d8c2f4" text-anchor="middle" font-size="34" font-family="Arial">${escapeXml(member.user.username)}</text>
    <text x="600" y="300" fill="#b68ce8" text-anchor="middle" font-size="28" font-family="Arial">MEMBER #${member.guild.memberCount}</text>
  </svg>`;

  let base = sharp(Buffer.from(svg));

  try {
    const response = await fetch(
      member.user.displayAvatarURL({ extension: 'png', size: 256 })
    );

    if (response.ok) {
      const avatar = await sharp(
        Buffer.from(await response.arrayBuffer())
      ).resize(210, 210).png().toBuffer();

      const circle = Buffer.from(
        '<svg width="220" height="220"><circle cx="110" cy="110" r="105" fill="white"/></svg>'
      );

      const rounded = await sharp(avatar)
        .composite([{ input: circle, blend: 'dest-in' }])
        .png()
        .toBuffer();

      base = base.composite([
        { input: rounded, left: 490, top: 165 }
      ]);
    }
  } catch {}

  const img = await base.png().toBuffer();

  await ch.send({
    content: `أهلاً بك <@${member.id}> في **${BRAND}** • أنت العضو رقم **${member.guild.memberCount}**`,
    files: [
      new AttachmentBuilder(img, { name: 'welcome.png' })
    ]
  }).catch(() => {});
});

// =============================
// أدوات الأوامر الإدارية
// =============================

async function getTargetMember(i) {
  return i.guild.members.fetch(i.options.getUser('member').id).catch(() => null);
}

function canModerate(i, member) {
  if (!member) return false;
  if (member.id === i.user.id) return false;
  if (member.id === i.guild.ownerId) return false;
  if (member.roles.highest.position >= i.member.roles.highest.position &&
      i.user.id !== i.guild.ownerId) return false;
  return true;
}

async function moderationLog(i, title, description, color = COLORS.purple) {
  const ch = db.channels.reports
    ? await i.guild.channels.fetch(db.channels.reports).catch(() => null)
    : null;

  if (ch?.isTextBased()) {
    await ch.send({
      embeds: [embed(title, description, color)]
    }).catch(() => {});
  }
}

// =============================
// استقبال التفاعلات
// =============================

client.on('interactionCreate', async i => {
  try {
    if (i.isChatInputCommand()) {
      const cmd = i.commandName;

      const staffOnly = [
        'set-member-role',
        'set-staff-role',
        'set-farm-channel',
        'set-report-channel',
        'set-review-channel',
        'set-suggestion-channel',
        'set-panel-channel',
        'post-panel',
        'post-all-panels',
        'farm-report',
        'farm-set-target',
        'set-reminder-time',
        'voice-top',
        'rules-add',
        'rules-delete',
        'rules-panel',
        'lost-status',
        'ban',
        'unban',
        'kick',
        'timeout',
        'untimeout',
        'clear',
        'lock',
        'unlock',
        'slowmode',
        'set-ai-channel',
        'set-leader-role'
      ];

      if (staffOnly.includes(cmd) && !isStaff(i.member)) {
        return i.reply({
          content: 'هذا الأمر للإدارة فقط.',
          ephemeral: true
        });
      }
if (cmd === 'set-ai-channel') {
  db.channels.ai = i.options.getChannel('channel').id;
  db.guildId = i.guildId;
  dbs.save();

  return i.reply({
    content: `تم تحديد روم الذكاء الاصطناعي: <#${db.channels.ai}>`,
    ephemeral: true
  });
}

if (cmd === 'set-leader-role') {
  db.roles.leader = i.options.getRole('role').id;
  db.guildId = i.guildId;
  dbs.save();

  return i.reply({
    content: `تم تحديد رتبة القادة: <@&${db.roles.leader}>`,
    ephemeral: true
  });
}
      // المساعدة
      if (cmd === 'lost-help') {
        return i.reply({
          content:
            '**أوامر The Lost:**\n' +
            '`/set-panel-channel` تحديد روم لوحة\n' +
            '`/post-panel` نشر لوحة واحدة\n' +
            '`/post-all-panels` نشر جميع اللوحات\n' +
            '`/set-farm-channel` تحديد روم الفارم\n' +
            '`/set-review-channel` تحديد روم المراجعة\n' +
            '`/farm-report` تقرير الفارم\n' +
            '`/voice-top` ترتيب الفويس\n' +
            '`/rules-add` و`/rules-delete` للقوانين\n\n' +
            '**أوامر الإدارة:**\n' +
            '`/ban` حظر، `/unban` فك الحظر، `/kick` طرد\n' +
            '`/timeout` مهلة، `/untimeout` إزالة المهلة\n' +
            '`/clear` حذف رسائل، `/lock` قفل روم، `/unlock` فتح روم\n' +
            '`/slowmode` تحديد التهدئة.',
          ephemeral: true
        });
      }

      // إعداد الرتب
      if (cmd === 'set-member-role') {
        db.roles.members = i.options.getRole('role').id;
        dbs.save();

        return i.reply({
          content: 'تم تحديد رتبة الأعضاء التي ستُمنشن في تذكير الفارم.',
          ephemeral: true
        });
      }

      if (cmd === 'set-staff-role') {
        db.roles.staff = i.options.getRole('role').id;
        dbs.save();

        return i.reply({
          content: 'تم حفظ رتبة الإدارة.',
          ephemeral: true
        });
      }

      // إعداد الرومات
      if ([
        'set-farm-channel',
        'set-report-channel',
        'set-review-channel',
        'set-suggestion-channel'
      ].includes(cmd)) {
        const key = {
          'set-farm-channel': 'farm',
          'set-report-channel': 'reports',
          'set-review-channel': 'review',
          'set-suggestion-channel': 'suggestions'
        }[cmd];

        db.channels[key] = i.options.getChannel('channel').id;
        db.guildId = i.guildId;
        dbs.save();

        return i.reply({
          content: 'تم حفظ الروم المحدد. لم يتم إنشاء أي روم.',
          ephemeral: true
        });
      }

      if (cmd === 'set-panel-channel') {
        db.channels.panels ??= {};
        db.channels.panels[i.options.getString('type')] =
          i.options.getChannel('channel').id;

        db.guildId = i.guildId;
        dbs.save();

        return i.reply({
          content: 'تم تحديد روم اللوحة. لم يتم إنشاء أي روم.',
          ephemeral: true
        });
      }

      // نشر لوحة واحدة
      if (cmd === 'post-panel') {
        await i.deferReply({ ephemeral: true });

        const ch = await publishPanel(
          i.guild,
          i.options.getString('type')
        );

        return i.editReply(`تم نشر اللوحة في ${ch}.`);
      }

      // نشر جميع اللوحات
      if (cmd === 'post-all-panels') {
        await i.deferReply({ ephemeral: true });

        const results = await publishAllPanels(i.guild);
        const success = results.filter(x => x.startsWith('✅')).length;
        const failed = results.length - success;

        return i.editReply({
          content:
            `📋 **تقرير نشر لوحات ${BRAND}**\n\n` +
            results.join('\n') +
            `\n\n**النتيجة:** ${success} ناجحة — ${failed} لم تنشر.`
        });
      }

      // إعدادات الفارم
      if (cmd === 'farm-set-target') {
        db.settings.farmTarget = i.options.getInteger('amount');
        dbs.save();

        return i.reply({
          content: `تم تحديث المطلوب إلى ${db.settings.farmTarget} قطعة يوميًا.`,
          ephemeral: true
        });
      }

      if (cmd === 'set-reminder-time') {
        db.settings.reminderHour = i.options.getInteger('hour');
        dbs.save();

        return i.reply({
          content: `تم ضبط التذكير الساعة ${db.settings.reminderHour}:00 بتوقيت السعودية.`,
          ephemeral: true
        });
      }

      // تقرير الفارم
      if (cmd === 'farm-report') {
        const wk = weekStart();
        const lines = [];
        const members = await i.guild.members.fetch();

        for (const m of members.values()) {
          if (m.user.bot) continue;

          let done = 0;
          let miss = 0;

          for (let n = 0; n < 7; n++) {
            const d = new Date(`${wk}T00:00:00Z`);
            d.setUTCDate(d.getUTCDate() + n);

            const key = d.toISOString().slice(0, 10);
            const s = db.farm[m.id]?.[key]?.status;

            if (s === 'submitted') done++;
            if (s === 'missed') miss++;
          }

          if (done || miss) {
            lines.push(`• ${m.displayName}: ${done} تسليم / ${miss} غياب`);
          }
        }

        return i.reply({
          embeds: [
            embed(
              'تقرير الفارم الأسبوعي',
              lines.join('\n') || 'لا توجد بيانات مسجلة.'
            )
          ],
          ephemeral: true
        });
      }

      if (cmd === 'voice-top') {
        await i.deferReply({ ephemeral: true });

        const { img } = await makeTop(i.guild, weekStart());

        return i.editReply({
          files: [
            new AttachmentBuilder(img, { name: 'voice-top.png' })
          ]
        });
      }

      // إدارة القوانين
      if (cmd === 'rules-add') {
        const title = i.options.getString('title');
        const content = i.options.getString('content');

        const key =
          Object.keys(db.rules).find(k => db.rules[k].title === title) ||
          String(Date.now());

        db.rules[key] = { title, content };
        dbs.save();

        return i.reply({
          content: 'تم حفظ قسم القوانين. استخدم /rules-panel لتحديث اللوحة.',
          ephemeral: true
        });
      }

      if (cmd === 'rules-delete') {
        const title = i.options.getString('title');
        const key = Object.keys(db.rules).find(
          k => db.rules[k].title === title
        );

        if (key) delete db.rules[key];
        dbs.save();

        return i.reply({
          content: key ? 'تم حذف القسم.' : 'لم أجد هذا القسم.',
          ephemeral: true
        });
      }

      if (cmd === 'rules-panel') {
        await i.deferReply({ ephemeral: true });
        const ch = await publishPanel(i.guild, 'rules');

        return i.editReply(`تم نشر لوحة القوانين في ${ch}.`);
      }

      // حالة الإعدادات
      if (cmd === 'lost-status') {
        return i.reply({
          content:
            `**حالة الإعداد**\n` +
            `الفارم: ${db.channels.farm ? 'محدد' : 'غير محدد'}\n` +
            `التقارير: ${db.channels.reports ? 'محدد' : 'غير محدد'}\n` +
            `مراجعة الطلبات: ${db.channels.review ? 'محدد' : 'غير محدد'}\n` +
            `الاقتراحات: ${db.channels.suggestions ? 'محدد' : 'غير محدد'}\n` +
            `اللوحات المحددة: ${Object.keys(db.channels.panels || {}).join('، ') || 'لا يوجد'}`,
          ephemeral: true
        });
      }

      // =============================
      // أوامر الإدارة
      // =============================

      if (cmd === 'ban') {
        const user = i.options.getUser('member');
        const reason = i.options.getString('reason') || 'لم يتم تحديد سبب';

        const member = await i.guild.members.fetch(user.id).catch(() => null);

        if (member && !canModerate(i, member)) {
          return i.reply({
            content: 'لا يمكنك حظر هذا العضو بسبب ترتيب الرتب.',
            ephemeral: true
          });
        }

        await i.guild.members.ban(user.id, {
          reason: `${reason} | بواسطة ${i.user.tag}`
        });

        await moderationLog(
          i,
          '🔨 حظر عضو',
          `العضو: <@${user.id}>\nالإداري: ${i.user}\nالسبب: ${reason}`,
          COLORS.red
        );

        return i.reply({
          content: `تم حظر ${user.tag} بنجاح.`,
          ephemeral: true
        });
      }

      if (cmd === 'unban') {
        const userId = i.options.getString('userid').trim();
        const reason = i.options.getString('reason') || 'لم يتم تحديد سبب';

        if (!/^\d{17,20}$/.test(userId)) {
          return i.reply({
            content: 'أدخل Discord User ID صحيحًا.',
            ephemeral: true
          });
        }

        await i.guild.members.unban(
          userId,
          `${reason} | بواسطة ${i.user.tag}`
        );

        await moderationLog(
          i,
          '🔓 فك حظر عضو',
          `معرف العضو: ${userId}\nالإداري: ${i.user}\nالسبب: ${reason}`
        );

        return i.reply({
          content: `تم فك الحظر عن العضو ${userId}.`,
          ephemeral: true
        });
      }

      if (cmd === 'kick') {
        const member = await getTargetMember(i);
        const reason = i.options.getString('reason') || 'لم يتم تحديد سبب';

        if (!member) {
          return i.reply({
            content: 'العضو غير موجود في السيرفر.',
            ephemeral: true
          });
        }

        if (!canModerate(i, member)) {
          return i.reply({
            content: 'لا يمكنك طرد هذا العضو بسبب ترتيب الرتب.',
            ephemeral: true
          });
        }

        await member.kick(`${reason} | بواسطة ${i.user.tag}`);

        await moderationLog(
          i,
          '👢 طرد عضو',
          `العضو: <@${member.id}>\nالإداري: ${i.user}\nالسبب: ${reason}`,
          COLORS.red
        );

        return i.reply({
          content: `تم طرد ${member.user.tag}.`,
          ephemeral: true
        });
      }

      if (cmd === 'timeout') {
        const member = await getTargetMember(i);
        const duration = i.options.getString('duration');
        const reason = i.options.getString('reason') || 'لم يتم تحديد سبب';
        const ms = parseDuration(duration);

        if (!member) {
          return i.reply({
            content: 'العضو غير موجود في السيرفر.',
            ephemeral: true
          });
        }

        if (!ms || ms < 60000 || ms > 28 * 86400000) {
          return i.reply({
            content: 'المدة غير صحيحة. الحد الأدنى دقيقة والحد الأعلى 28 يومًا. مثال: 30 دقيقة أو 2 ساعة.',
            ephemeral: true
          });
        }

        if (!canModerate(i, member)) {
          return i.reply({
            content: 'لا يمكنك إعطاء هذا العضو مهلة بسبب ترتيب الرتب.',
            ephemeral: true
          });
        }

        await member.timeout(ms, `${reason} | بواسطة ${i.user.tag}`);

        await moderationLog(
          i,
          '⏳ إعطاء مهلة',
          `العضو: <@${member.id}>\nالمدة: ${duration}\nالإداري: ${i.user}\nالسبب: ${reason}`,
          COLORS.red
        );

        return i.reply({
          content: `تم إعطاء ${member.user.tag} مهلة لمدة ${duration}.`,
          ephemeral: true
        });
      }

      if (cmd === 'untimeout') {
        const member = await getTargetMember(i);

        if (!member) {
          return i.reply({
            content: 'العضو غير موجود في السيرفر.',
            ephemeral: true
          });
        }

        if (!canModerate(i, member)) {
          return i.reply({
            content: 'لا يمكنك إزالة مهلة هذا العضو بسبب ترتيب الرتب.',
            ephemeral: true
          });
        }

        await member.timeout(null, `إزالة المهلة بواسطة ${i.user.tag}`);

        await moderationLog(
          i,
          '✅ إزالة مهلة',
          `العضو: <@${member.id}>\nالإداري: ${i.user}`
        );

        return i.reply({
          content: `تمت إزالة المهلة عن ${member.user.tag}.`,
          ephemeral: true
        });
      }

      if (cmd === 'clear') {
        const amount = i.options.getInteger('amount');

        if (!i.channel || !i.channel.isTextBased() || !i.channel.bulkDelete) {
          return i.reply({
            content: 'لا يمكن حذف الرسائل في هذا الروم.',
            ephemeral: true
          });
        }

        const deleted = await i.channel.bulkDelete(amount, true);

        await i.reply({
          content: `تم حذف ${deleted.size} رسالة. قد لا تُحذف الرسائل الأقدم من 14 يومًا.`,
          ephemeral: true
        });

        await moderationLog(
          i,
          '🧹 حذف رسائل',
          `الروم: <#${i.channelId}>\nالعدد: ${deleted.size}\nالإداري: ${i.user}`
        );

        return;
      }

      if (cmd === 'lock' || cmd === 'unlock') {
        const channel = i.options.getChannel('channel') || i.channel;
        const locked = cmd === 'lock';

        if (!channel.permissionOverwrites) {
          return i.reply({
            content: 'هذا الروم لا يدعم تعديل الصلاحيات.',
            ephemeral: true
          });
        }

        await channel.permissionOverwrites.edit(
          i.guild.roles.everyone,
          {
            SendMessages: locked ? false : null
          },
          { reason: `${locked ? 'قفل' : 'فتح'} الروم بواسطة ${i.user.tag}` }
        );

        await channel.send({
          embeds: [
            embed(
              locked ? '🔒 تم قفل الروم' : '🔓 تم فتح الروم',
              `بواسطة ${i.user}`
            )
          ]
        }).catch(() => {});

        await moderationLog(
          i,
          locked ? '🔒 قفل روم' : '🔓 فتح روم',
          `الروم: ${channel}\nالإداري: ${i.user}`
        );

        return i.reply({
          content: locked
            ? `تم قفل ${channel}.`
            : `تم فتح ${channel}.`,
          ephemeral: true
        });
      }

      if (cmd === 'slowmode') {
        const seconds = i.options.getInteger('seconds');
        const channel = i.options.getChannel('channel') || i.channel;

        if (!channel.setRateLimitPerUser) {
          return i.reply({
            content: 'هذا الروم لا يدعم التهدئة.',
            ephemeral: true
          });
        }

        await channel.setRateLimitPerUser(
          seconds,
          `تغيير التهدئة بواسطة ${i.user.tag}`
        );

        await moderationLog(
          i,
          '🐢 تغيير التهدئة',
          `الروم: ${channel}\nالمدة: ${seconds} ثانية\nالإداري: ${i.user}`
        );

        return i.reply({
          content: seconds === 0
            ? `تم إلغاء التهدئة في ${channel}.`
            : `تم ضبط التهدئة في ${channel} إلى ${seconds} ثانية.`,
          ephemeral: true
        });
      }
    }

    // =============================
    // الأزرار
    // =============================

    if (i.isButton()) {
      const id = i.customId;
if (id === 'ai-contact') {
  return i.showModal(
    modal('ai-contact-submit', 'طلب التواصل مع القائد', [
      ['details', 'اشرح موضوعك للقائد', TextInputStyle.Paragraph]
    ])
  );
}
      if (id.startsWith('ticket:')) {
        const type = id.split(':')[1];

        await i.deferReply({ ephemeral: true });

        const ch = await openPrivateTicket(i, type);

        return i.editReply(`تم فتح طلبك الخاص: ${ch}`);
      }

      if (id === 'ticket-close') {
        const t = db.tickets[i.channelId];

        if (!t) {
          return i.reply({
            content: 'هذه ليست تذكرة مسجلة.',
            ephemeral: true
          });
        }

        if (t.userId !== i.user.id && !isStaff(i.member)) {
          return i.reply({
            content: 'ليس لديك صلاحية إغلاق الطلب.',
            ephemeral: true
          });
        }

        t.status = 'closed';
        t.closedAt = Date.now();
        dbs.save();

        await i.reply({
          content: 'سيتم حذف التذكرة بعد 5 ثوانٍ.'
        });

        setTimeout(() => i.channel.delete().catch(() => {}), 5000);
        return;
      }

      if (id === 'registration-open') {
        return i.showModal(
          modal('registration-submit', 'طلب تسجيل عضو', [
            ['info', 'معلومات التسجيل', TextInputStyle.Paragraph],
            ['role', 'الرتبة المطلوبة/نوع العضوية']
          ])
        );
      }

      if (id === 'promotion-open') {
        return i.showModal(
          modal('promotion-submit', 'طلب ترقية', [
            ['current', 'رتبتك الحالية'],
            ['wanted', 'الرتبة المطلوبة'],
            ['reason', 'سبب طلب الترقية', TextInputStyle.Paragraph]
          ])
        );
      }

      if (id === 'nickname-open') {
        return i.showModal(
          modal('nickname-submit', 'طلب تغيير الاسم', [
            ['nickname', 'الاسم الجديد المطلوب']
          ])
        );
      }

      if (id === 'suggestion-open') {
        return i.showModal(
          modal('suggestion-submit', 'إرسال اقتراح', [
            ['suggestion', 'اكتب اقتراحك', TextInputStyle.Paragraph]
          ])
        );
      }

      if (id === 'leave-open') {
        return i.showModal(
          modal('leave-submit', 'طلب إجازة', [
            ['name', 'الاسم داخل الفصيل'],
            ['reason', 'سبب الإجازة', TextInputStyle.Paragraph],
            ['duration', 'المدة (مثال: 3 أيام)']
          ])
        );
      }

      if (id === 'leave-end') {
        const ok = await restoreLeave(i.guild, i.user.id, true);

        return i.reply({
          content: ok
            ? 'تم إنهاء الإجازة وإعادة الرتب.'
            : 'لا توجد إجازة فعالة.',
          ephemeral: true
        });
      }

      if (id.startsWith('decision:')) {
        const [, kind, decision, uid] = id.split(':');
        return decide(i, kind, uid, decision);
      }
    }

    // =============================
    // قائمة القوانين
    // =============================

    if (i.isStringSelectMenu() && i.customId === 'rules-select') {
      const r = db.rules[i.values[0]];

      return i.reply({
        embeds: [
          embed(r?.title || 'القوانين', r?.content || 'لا يوجد محتوى.')
        ],
        ephemeral: true
      });
    }

    // =============================
    // النماذج
    // =============================

    if (i.isModalSubmit()) {
      if (i.customId === 'suggestion-submit') {
        const ch = db.channels.suggestions
          ? await i.guild.channels.fetch(db.channels.suggestions).catch(() => null)
          : null;

        if (!ch || !ch.isTextBased()) {
          return i.reply({
            content: 'روم الاقتراحات غير مضبوط. اطلب من الإدارة تحديده.',
            ephemeral: true
          });
        }

        await ch.send({
          embeds: [
            embed(
              '💡 اقتراح جديد',
              `من: <@${i.user.id}>\n\n${i.fields.getTextInputValue('suggestion')}`
            )
          ]
        });

        return i.reply({
          content: 'تم إرسال اقتراحك بنجاح.',
          ephemeral: true
        });
      }

      if (i.customId === 'nickname-submit') {
        const nickname = i.fields.getTextInputValue('nickname').trim();

        if (nickname.length < 1 || nickname.length > 32) {
          return i.reply({
            content: 'الاسم يجب أن يكون من 1 إلى 32 حرفًا.',
            ephemeral: true
          });
        }

        if (db.nicknameRequests[i.user.id]?.status === 'pending') {
          return i.reply({
            content: 'لديك طلب تغيير اسم قيد المراجعة.',
            ephemeral: true
          });
        }

        db.nicknameRequests[i.user.id] = {
          nickname,
          status: 'pending',
          requestedAt: Date.now()
        };

        dbs.save();

        await sendReview(
          i,
          'طلب تغيير اسم',
          `العضو: <@${i.user.id}>\nالاسم الحالي: **${i.member.displayName}**\nالاسم المطلوب: **${nickname}**`,
          [
            btn(`decision:nickname:accept:${i.user.id}`, 'قبول', ButtonStyle.Success),
            btn(`decision:nickname:reject:${i.user.id}`, 'رفض', ButtonStyle.Danger)
          ]
        );

        return i.reply({
          content: 'تم إرسال طلبك للإدارة.',
          ephemeral: true
        });
      }

      if (i.customId === 'leave-submit') {
        const duration = i.fields.getTextInputValue('duration').trim();

        if (!parseDuration(duration)) {
          return i.reply({
            content: 'اكتب مدة واضحة مثل 3 أيام أو 12 ساعة.',
            ephemeral: true
          });
        }

        db.leaves[i.user.id] = {
          name: i.fields.getTextInputValue('name'),
          reason: i.fields.getTextInputValue('reason'),
          duration,
          status: 'pending',
          requestedAt: Date.now()
        };

        dbs.save();

        await sendReview(
          i,
          'طلب إجازة جديد',
          `العضو: <@${i.user.id}>\nالاسم: ${db.leaves[i.user.id].name}\nالسبب: ${db.leaves[i.user.id].reason}\nالمدة: ${duration}`,
          [
            btn(`decision:leave:accept:${i.user.id}`, 'قبول', ButtonStyle.Success),
            btn(`decision:leave:reject:${i.user.id}`, 'رفض', ButtonStyle.Danger)
          ]
        );

        return i.reply({
          content: 'تم إرسال طلب الإجازة للإدارة.',
          ephemeral: true
        });
      }

      if (i.customId === 'ai-contact-submit') {
  await i.deferReply({ ephemeral: true });

  const details = i.fields.getTextInputValue('details').trim();

  if (details.length < 5) {
    return i.editReply('اكتب تفاصيل أكثر حتى يفهم القائد طلبك.');
  }

  const result = await sendLeaderCase(i.guild, i.user, details);

  return i.editReply(
    `تم إرسال طلبك إلى ${result.delivered} من القادة. رقم الطلب: #${result.id}`
  );
}
      if (i.customId === 'registration-submit') {
        const info = i.fields.getTextInputValue('info');

        db.registrations[i.user.id] = {
          info,
          roleName: i.fields.getTextInputValue('role').trim(),
          status: 'pending',
          requestedAt: Date.now()
        };

        dbs.save();

        await sendReview(
          i,
          'طلب تسجيل عضو',
          `العضو: <@${i.user.id}>\nالتفاصيل: ${info}\nالرتبة المطلوبة: ${db.registrations[i.user.id].roleName}`,
          [
            btn(`decision:registration:accept:${i.user.id}`, 'قبول', ButtonStyle.Success),
            btn(`decision:registration:reject:${i.user.id}`, 'رفض', ButtonStyle.Danger)
          ]
        );

        return i.reply({
          content: 'تم إرسال طلب التسجيل للإدارة.',
          ephemeral: true
        });
      }

      if (i.customId === 'promotion-submit') {
        const current = i.fields.getTextInputValue('current');
        const wanted = i.fields.getTextInputValue('wanted');
        const reason = i.fields.getTextInputValue('reason');

        const wk = weekStart();
        let done = 0;
        let miss = 0;

        for (const x of Object.values(db.farm[i.user.id] || {})) {
          if (x.status === 'submitted') done++;
          if (x.status === 'missed') miss++;
        }

        const vh = await voiceTotal(i.user.id, wk);

        db.promotions[i.user.id] = {
          current,
          wanted,
          reason,
          status: 'pending',
          requestedAt: Date.now()
        };

        dbs.save();

        await sendReview(
          i,
          'طلب ترقية',
          `العضو: <@${i.user.id}>\nالرتبة الحالية: **${current}**\nالمطلوبة: **${wanted}**\nالسبب: ${reason}\nإحصائيات الفارم المسجلة: ${done} تسليم / ${miss} غياب\nالفويس هذا الأسبوع: ${fmt(vh)}`,
          [
            btn(`decision:promotion:accept:${i.user.id}`, 'قبول', ButtonStyle.Success),
            btn(`decision:promotion:reject:${i.user.id}`, 'رفض', ButtonStyle.Danger)
          ]
        );

        return i.reply({
          content: 'تم إرسال طلب الترقية للإدارة.',
          ephemeral: true
        });
      }
    }
  } catch (e) {
    console.error(e);

    if (i.isRepliable() && !i.replied && !i.deferred) {
      await i.reply({
        content: `تعذر تنفيذ الطلب: ${e.message}`,
        ephemeral: true
      }).catch(() => {});
    } else if (i.deferred) {
      await i.editReply(`تعذر تنفيذ الطلب: ${e.message}`).catch(() => {});
    }
  }
});
// =============================
// AI MESSAGE CREATE - THE LOST
// =============================

client.on('messageCreate', async m => {
  if (m.author.bot) return;

  // استقبال رد القائد في الخاص
  if (!m.guild && m.reference?.messageId) {
    const item = Object.values(db.ai.escalations || {}).find(c =>
      c.status === 'pending' &&
      c.leaderMessages?.[m.author.id] === m.reference.messageId
    );

    if (!item) return;

    try {
      const guild = await client.guilds.fetch(item.guildId);
      const leader = await guild.members.fetch(m.author.id).catch(() => null);

      if (!leader || !db.roles.leader ||
          !leader.roles.cache.has(db.roles.leader)) {
        return m.reply('هذا الطلب مخصص للقادة المحددين فقط.');
      }

      const member = await client.users.fetch(item.userId);

      await member.send({
        embeds: [
          embed(
            '👑 رد القائد من The Lost',
            `**رد القائد:**\n${m.content || 'تم استلام رد بدون نص.'}\n\nرقم الطلب: #${item.id}`,
            COLORS.green
          )
        ]
      });

      item.status = 'replied';
      item.repliedAt = Date.now();
      item.repliedBy = m.author.id;

      dbs.save();

      return m.reply('✅ تم إيصال ردك للعضو وإغلاق الطلب.');
    } catch (e) {
      console.error('Leader reply error:', e);
      return m.reply(
        'تعذر إيصال الرد. قد تكون الرسائل الخاصة للعضو مغلقة.'
      );
    }
  }

  if (!m.guild) return;

  // الرد على أسئلة الأعضاء في روم الذكاء الاصطناعي
  if (db.channels.ai && m.channel.id === db.channels.ai) {
    const question = m.content.trim();
    if (!question) return;

    await m.channel.sendTyping().catch(() => {});

    try {
      const answer = await askLostAI(m.author.id, question);
      const chunks = answer.match(/[\s\S]{1,1800}/g) || [answer];

      for (let n = 0; n < chunks.length; n++) {
        await m.channel.send({
          content: n === 0
            ? `<@${m.author.id}> ${chunks[n]}`
            : chunks[n],
          allowedMentions: { users: [m.author.id] },
          components: n === chunks.length - 1
            ? [
                row(
                  btn(
                    'ai-contact',
                    'أبي أكلم القائد',
                    ButtonStyle.Success,
                    '👑'
                  )
                )
              ]
            : []
        });
      }
    } catch (error) {
      console.error('AI error:', error);
      await m.reply(
        'تعذر الرد حاليًا. تأكد من إعداد مفتاح OpenAI وحاول لاحقًا.'
      );
    }

    return;
  }

  // نظام إثبات الفارم الأصلي
  if (m.channel.id === db.channels.farm) {
    // ضع هنا كود الفارم القديم الموجود عندك داخل messageCreate
  }
});

if (!process.env.DISCORD_TOKEN) {
  console.error('Missing DISCORD_TOKEN');
  process.exit(1);
}

dbs.save();
client.login(process.env.DISCORD_TOKEN);
