
require('dotenv').config();

const {
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType
} = require('discord.js');

const commands = [
  // المساعدة
  new SlashCommandBuilder()
    .setName('lost-help')
    .setDescription('عرض أوامر The Lost'),

  // إعدادات الرتب
  new SlashCommandBuilder()
    .setName('set-member-role')
    .setDescription('تحديد رتبة الأعضاء')
    .addRoleOption(o =>
      o.setName('role').setDescription('رتبة الأعضاء').setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('set-staff-role')
    .setDescription('تحديد رتبة الإدارة')
    .addRoleOption(o =>
      o.setName('role').setDescription('رتبة الإدارة').setRequired(true)
    ),

  // إعدادات الرومات
  new SlashCommandBuilder()
    .setName('set-farm-channel')
    .setDescription('تحديد روم الفارم')
    .addChannelOption(o =>
      o.setName('channel').setDescription('روم الفارم')
        .addChannelTypes(ChannelType.GuildText).setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('set-report-channel')
    .setDescription('تحديد روم التقارير')
    .addChannelOption(o =>
      o.setName('channel').setDescription('روم التقارير')
        .addChannelTypes(ChannelType.GuildText).setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('set-review-channel')
    .setDescription('تحديد روم مراجعة الطلبات')
    .addChannelOption(o =>
      o.setName('channel').setDescription('روم المراجعة')
        .addChannelTypes(ChannelType.GuildText).setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('set-suggestion-channel')
    .setDescription('تحديد روم الاقتراحات')
    .addChannelOption(o =>
      o.setName('channel').setDescription('روم الاقتراحات')
        .addChannelTypes(ChannelType.GuildText).setRequired(true)
    ),

  // إعداد اللوحات
  new SlashCommandBuilder()
    .setName('set-panel-channel')
    .setDescription('تحديد روم لوحة')
    .addStringOption(o =>
      o.setName('type').setDescription('نوع اللوحة').setRequired(true)
        .addChoices(
          { name: 'التكتات', value: 'tickets' },
          { name: 'التسجيل والترقيات', value: 'requests' },
          { name: 'تغيير الاسم', value: 'nickname' },
          { name: 'الإجازات', value: 'leave' },
          { name: 'القوانين', value: 'rules' },
          { name: 'الاقتراحات', value: 'suggestions' }
        )
    )
    .addChannelOption(o =>
      o.setName('channel').setDescription('الروم المحدد')
        .addChannelTypes(ChannelType.GuildText).setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('post-panel')
    .setDescription('نشر لوحة واحدة')
    .addStringOption(o =>
      o.setName('type').setDescription('نوع اللوحة').setRequired(true)
        .addChoices(
          { name: 'التكتات', value: 'tickets' },
          { name: 'التسجيل والترقيات', value: 'requests' },
          { name: 'تغيير الاسم', value: 'nickname' },
          { name: 'الإجازات', value: 'leave' },
          { name: 'القوانين', value: 'rules' },
          { name: 'الاقتراحات', value: 'suggestions' }
        )
    ),

  new SlashCommandBuilder()
    .setName('post-all-panels')
    .setDescription('نشر جميع اللوحات في روماتها المحددة'),

  // الفارم والتقارير
  new SlashCommandBuilder()
    .setName('farm-report')
    .setDescription('عرض تقرير الفارم الأسبوعي'),

  new SlashCommandBuilder()
    .setName('farm-set-target')
    .setDescription('تغيير كمية الفارم اليومية')
    .addIntegerOption(o =>
      o.setName('amount').setDescription('الكمية المطلوبة')
        .setMinValue(1).setMaxValue(100000).setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('set-reminder-time')
    .setDescription('تحديد ساعة تذكير الفارم بتوقيت السعودية')
    .addIntegerOption(o =>
      o.setName('hour').setDescription('الساعة بنظام 24')
        .setMinValue(0).setMaxValue(23).setRequired(true)
    ),

  // الفويس
  new SlashCommandBuilder()
    .setName('voice-top')
    .setDescription('عرض ترتيب الفويس الأسبوعي'),

  // القوانين
  new SlashCommandBuilder()
    .setName('rules-add')
    .setDescription('إضافة قسم قوانين')
    .addStringOption(o =>
      o.setName('title').setDescription('عنوان القسم').setRequired(true)
    )
    .addStringOption(o =>
      o.setName('content').setDescription('محتوى القوانين').setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('rules-delete')
    .setDescription('حذف قسم قوانين')
    .addStringOption(o =>
      o.setName('title').setDescription('عنوان القسم').setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('rules-panel')
    .setDescription('نشر لوحة القوانين'),

  new SlashCommandBuilder()
    .setName('lost-status')
    .setDescription('عرض حالة إعدادات البوت'),

  // =========================
  // أوامر الإدارة
  // =========================

  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('حظر عضو من السيرفر')
    .addUserOption(o =>
      o.setName('member').setDescription('العضو').setRequired(true)
    )
    .addStringOption(o =>
      o.setName('reason').setDescription('سبب الحظر').setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('unban')
    .setDescription('فك حظر عضو')
    .addStringOption(o =>
      o.setName('userid').setDescription('معرف العضو').setRequired(true)
    )
    .addStringOption(o =>
      o.setName('reason').setDescription('سبب فك الحظر').setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('kick')
    .setDescription('طرد عضو من السيرفر')
    .addUserOption(o =>
      o.setName('member').setDescription('العضو').setRequired(true)
    )
    .addStringOption(o =>
      o.setName('reason').setDescription('سبب الطرد').setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('إعطاء عضو مهلة')
    .addUserOption(o =>
      o.setName('member').setDescription('العضو').setRequired(true)
    )
    .addStringOption(o =>
      o.setName('duration').setDescription('مثال: 30 دقيقة أو 2 ساعة').setRequired(true)
    )
    .addStringOption(o =>
      o.setName('reason').setDescription('سبب المهلة').setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('untimeout')
    .setDescription('إزالة المهلة عن عضو')
    .addUserOption(o =>
      o.setName('member').setDescription('العضو').setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('clear')
    .setDescription('حذف رسائل من الروم الحالي')
    .addIntegerOption(o =>
      o.setName('amount').setDescription('عدد الرسائل')
        .setMinValue(1).setMaxValue(100).setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('lock')
    .setDescription('قفل روم')
    .addChannelOption(o =>
      o.setName('channel').setDescription('الروم (اختياري)')
        .addChannelTypes(ChannelType.GuildText).setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('unlock')
    .setDescription('فتح روم')
    .addChannelOption(o =>
      o.setName('channel').setDescription('الروم (اختياري)')
        .addChannelTypes(ChannelType.GuildText).setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('تحديد تهدئة الروم')
    .addIntegerOption(o =>
      o.setName('seconds').setDescription('المدة بالثواني، صفر لإلغاء التهدئة')
        .setMinValue(0).setMaxValue(21600).setRequired(true)
    )
    .addChannelOption(o =>
      o.setName('channel').setDescription('الروم (اختياري)')
        .addChannelTypes(ChannelType.GuildText).setRequired(false)
  )
new SlashCommandBuilder()
  .setName('set-ai-channel')
  .setDescription('تحديد روم الذكاء الاصطناعي')
  .addChannelOption(o =>
    o.setName('channel')
      .setDescription('روم الذكاء الاصطناعي')
      .addChannelTypes(ChannelType.GuildText)
      .setRequired(true)
  ),

new SlashCommandBuilder()
  .setName('set-leader-role')
  .setDescription('تحديد رتبة القادة')
  .addRoleOption(o =>
    o.setName('role')
      .setDescription('رتبة القادة')
      .setRequired(true)
  ),
].map(command => command.toJSON());

// تسجيل الأوامر في السيرفر
async function deploy() {
  const token = process.env.DISCORD_TOKEN;
  const clientId = process.env.CLIENT_ID;
  const guildId = process.env.GUILD_ID;

  if (!token || !clientId || !guildId) {
    throw new Error(
      'تأكد من DISCORD_TOKEN و CLIENT_ID و GUILD_ID في متغيرات البيئة.'
    );
  }

  const rest = new REST({ version: '10' }).setToken(token);

  console.log('جاري تسجيل أوامر The Lost...');

  await rest.put(
    Routes.applicationGuildCommands(clientId, guildId),
    { body: commands }
  );

  console.log(`تم تسجيل ${commands.length} أمر بنجاح.`);
}

deploy().catch(error => {
  console.error('فشل تسجيل الأوامر:', error);
  process.exit(1);
});
