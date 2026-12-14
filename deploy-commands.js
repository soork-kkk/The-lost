require('dotenv').config();
const { REST, Routes, SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const commands = [
  new SlashCommandBuilder().setName('setup').setDescription('إنشاء رومات ولوحات The Lost الأساسية').setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder().setName('farm-report').setDescription('عرض تقرير الفارم الأسبوعي').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName('rules-add').setDescription('إضافة قسم للقوانين').addStringOption(o=>o.setName('title').setDescription('اسم القسم').setRequired(true)).addStringOption(o=>o.setName('content').setDescription('نص القوانين').setRequired(true)).setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName('rules-delete').setDescription('حذف قسم قوانين').addStringOption(o=>o.setName('title').setDescription('اسم القسم').setRequired(true)).setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName('set-staff-role').setDescription('تحديد رتبة الإدارة').addRoleOption(o=>o.setName('role').setDescription('رتبة الإدارة').setRequired(true)).setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder().setName('set-farm-channel').setDescription('تحديد روم إثباتات الفارم').addChannelOption(o=>o.setName('channel').setDescription('الروم').setRequired(true)).setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName('set-reminder-time').setDescription('تغيير وقت تذكير الفارم (بتوقيت السعودية)').addIntegerOption(o=>o.setName('hour').setDescription('الساعة بنظام 24').setMinValue(0).setMaxValue(23).setRequired(true)).setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
].map(c=>c.toJSON());
(async()=>{
  if (!process.env.DISCORD_TOKEN || !process.env.CLIENT_ID || !process.env.GUILD_ID) throw new Error('أكمل DISCORD_TOKEN و CLIENT_ID و GUILD_ID في ملف .env');
  const rest = new REST({version:'10'}).setToken(process.env.DISCORD_TOKEN);
  await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID), {body:commands});
  console.log('تم تسجيل أوامر The Lost.');
})().catch(console.error);
