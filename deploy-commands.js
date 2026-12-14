
require('dotenv').config();

const {
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType
} = require('discord.js');

const admin = PermissionFlagsBits.Administrator;

const commands = [
  new SlashCommandBuilder()
    .setName('lost-help')
    .setDescription('عرض أوامر The Lost ومساعدة الإدارة'),

  new SlashCommandBuilder()
    .setName('set-member-role')
    .setDescription('تحديد رتبة الأعضاء التي تُمنشن في تذكير الفارم')
    .addRoleOption(o =>
      o.setName('role')
        .setDescription('رتبة الأعضاء')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('set-staff-role')
    .setDescription('تحديد رتبة الإدارة')
    .addRoleOption(o =>
      o.setName('role')
        .setDescription('رتبة الإدارة')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('set-farm-channel')
    .setDescription('تحديد روم إثباتات الفارم')
    .addChannelOption(o =>
      o.setName('channel')
        .setDescription('روم موجود مسبقاً')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('set-report-channel')
    .setDescription('تحديد روم تقارير الفارم والفويس')
    .addChannelOption(o =>
      o.setName('channel')
        .setDescription('روم موجود مسبقاً')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('set-review-channel')
    .setDescription('تحديد روم مراجعة الطلبات الخاصة')
    .addChannelOption(o =>
      o.setName('channel')
        .setDescription('روم الإدارة الموجود مسبقاً')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('set-suggestion-channel')
    .setDescription('تحديد روم نشر الاقتراحات')
    .addChannelOption(o =>
      o.setName('channel')
        .setDescription('روم الاقتراحات الموجود مسبقاً')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('set-panel-channel')
    .setDescription('تحديد روم لوحة من اللوحات')
    .addStringOption(o =>
      o.setName('type')
        .setDescription('نوع اللوحة')
        .setRequired(true)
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
      o.setName('channel')
        .setDescription('اختر روم موجود مسبقاً')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('post-panel')
    .setDescription('نشر أو تحديث لوحة في روم تم تحديده مسبقاً')
    .addStringOption(o =>
      o.setName('type')
        .setDescription('نوع اللوحة')
        .setRequired(true)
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
    .setName('farm-report')
    .setDescription('عرض تقرير الفارم الأسبوعي'),

  new SlashCommandBuilder()
    .setName('farm-set-target')
    .setDescription('تغيير كمية الفارم اليومية')
    .addIntegerOption(o =>
      o.setName('amount')
        .setDescription('الكمية المطلوبة')
        .setMinValue(1)
        .setMaxValue(100000)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('set-reminder-time')
    .setDescription('تغيير ساعة تذكير الفارم بتوقيت السعودية')
    .addIntegerOption(o =>
      o.setName('hour')
        .setDescription('الساعة بنظام 24')
        .setMinValue(0)
        .setMaxValue(23)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('voice-top')
    .setDescription('عرض ترتيب الفويس لهذا الأسبوع'),

  new SlashCommandBuilder()
    .setName('rules-add')
    .setDescription('إضافة أو تعديل قسم قوانين')
    .addStringOption(o =>
      o.setName('title')
        .setDescription('عنوان القسم')
        .setRequired(true)
    )
    .addStringOption(o =>
      o.setName('content')
        .setDescription('محتوى القوانين')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('rules-delete')
    .setDescription('حذف قسم قوانين')
    .addStringOption(o =>
      o.setName('title')
        .setDescription('عنوان القسم')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('rules-panel')
    .setDescription('نشر لوحة القوانين في الروم المحدد'),

  new SlashCommandBuilder()
    .setName('lost-status')
    .setDescription('عرض حالة إعدادات البوت')
].map(command => command.toJSON());

(async () => {
  if (
    !process.env.DISCORD_TOKEN ||
    !process.env.CLIENT_ID ||
    !process.env.GUILD_ID
  ) {
    throw new Error(
      'تأكد من DISCORD_TOKEN و CLIENT_ID و GUILD_ID في Railway Variables'
    );
  }

  const rest = new REST({ version: '10' })
    .setToken(process.env.DISCORD_TOKEN);

  await rest.put(
    Routes.applicationGuildCommands(
      process.env.CLIENT_ID,
      process.env.GUILD_ID
    ),
    { body: commands }
  );

  console.log(`Registered ${commands.length} The Lost commands.`);
})().catch(error => {
  console.error(error);
  process.exit(1);
});
