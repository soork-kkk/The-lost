require('dotenv').config();
const {
  Client, GatewayIntentBits, Partials, ChannelType, PermissionFlagsBits,
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder,
  TextInputBuilder, TextInputStyle, StringSelectMenuBuilder, AttachmentBuilder
} = require('discord.js');
const sharp = require('sharp');
const dbs = require('./store');
const db = dbs.get();
const TZ = 'Asia/Riyadh';
const BRAND = 'The Lost';
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildVoiceStates], partials:[Partials.Channel, Partials.Message] });
const ticketTypes = [
  ['complaint','الشكاوى','تقديم شكوى للإدارة'], ['inquiry','الاستفسارات','إرسال استفسار'], ['admin-contact','تواصل الإدارة','التواصل مع الإدارة'],
  ['compensation','طلبات التعويض','تقديم طلب تعويض'], ['suggestion','الاقتراحات','إرسال اقتراح'], ['registration','تسجيل الأعضاء الجدد','طلب تسجيل عضو جديد'], ['promotion','طلبات الترقية','طلب ترقية']
];
const slug = s => s.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff-]/g,'-').slice(0,80);
const staffRoleId = () => db.roles.staff || null;
const isStaff = member => member.permissions.has(PermissionFlagsBits.Administrator) || (staffRoleId() && member.roles.cache.has(staffRoleId()));
const nowRiyadh = () => new Date(new Date().toLocaleString('en-US',{timeZone:TZ}));
const dateKey = (d=nowRiyadh()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const weekKey = (d=nowRiyadh()) => { const x=new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate()-x.getDay()); return dateKey(x); };
const fmtHours = ms => `${(ms/3600000).toFixed(1)} ساعة`;
function embed(title, description, color=0x38245e) { return new EmbedBuilder().setColor(color).setTitle(title).setDescription(description).setFooter({text:BRAND}).setTimestamp(); }
function panelRow(type) { return new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`ticket:${type}`).setLabel('فتح طلب').setStyle(ButtonStyle.Primary).setEmoji('📨')); }
async function sendTicketPanels(guild) {
  const parent = await guild.channels.create({name:'The Lost | الطلبات',type:ChannelType.GuildCategory}).catch(()=>null);
  const archive = await guild.channels.create({name:'The Lost | التذاكر',type:ChannelType.GuildCategory}).catch(()=>null);
  for (const [key,title,desc] of ticketTypes) {
    const ch = await guild.channels.create({name:slug(title),type:ChannelType.GuildText,parent:parent?.id,topic:`لوحة ${title} الخاصة بـ ${BRAND}`}).catch(()=>null);
    if (ch) { db.channels[`panel_${key}`]=ch.id; await ch.send({embeds:[embed(`📌 ${title}`,`${desc}\n\nاضغط الزر بالأسفل لفتح طلب خاص مع الإدارة.`)],components:[panelRow(key)]}); }
  }
  if (archive) db.channels.ticketCategory=archive.id;
  // Dedicated nickname-change submission room and staff review room.
  const nickPanel = await guild.channels.create({name:'طلبات-تغيير-الاسم',type:ChannelType.GuildText,topic:'قدّم طلب تغيير اسمك في السيرفر من الزر أدناه.'}).catch(()=>null);
  const nickReviewPerms = [{id:guild.id,deny:[PermissionFlagsBits.ViewChannel]}];
  if (staffRoleId()) nickReviewPerms.push({id:staffRoleId(),allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory]});
  const nickReview = await guild.channels.create({name:'مراجعة-تغيير-الأسماء',type:ChannelType.GuildText,permissionOverwrites:nickReviewPerms,topic:'طلبات تغيير أسماء الأعضاء — للإدارة فقط.'}).catch(()=>null);
  if (nickPanel) {
    db.channels.nicknamePanel=nickPanel.id;
    await nickPanel.send({embeds:[embed('✏️ طلب تغيير الاسم',`إذا تبي تغيّر اسمك في سيرفر **${BRAND}** اضغط الزر وأرسل الاسم الجديد. طلبك بيروح للإدارة للمراجعة.`)],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('nickname-open').setLabel('طلب تغيير الاسم').setStyle(ButtonStyle.Primary).setEmoji('✏️'))]});
  }
  if (nickReview) db.channels.nicknameReview=nickReview.id;
  dbs.save();
}
async function setupGuild(guild) {
  const existing = Object.keys(db.channels).length > 0;
  if (existing) return 'يبدو أن الإعداد الأساسي موجود مسبقاً. استخدم أوامر التحديد لتعديل القنوات.';
  const farm = await guild.channels.create({name:'إثباتات-الفارم',type:ChannelType.GuildText,topic:'أرسل صورة إثبات تسليم 750 قطعة يومياً هنا.'});
  const rules = await guild.channels.create({name:'القوانين',type:ChannelType.GuildText});
  const reports = await guild.channels.create({name:'تقارير-الفويس-والفارم',type:ChannelType.GuildText});
  const register = await guild.channels.create({name:'التسجيل-والترقيات',type:ChannelType.GuildText});
  db.guildId=guild.id; db.channels.farm=farm.id; db.channels.rules=rules.id; db.channels.reports=reports.id; db.channels.requests=register.id;
  await rules.send({embeds:[embed('📜 قوانين The Lost','اختر قسم القوانين من القائمة لعرض تفاصيله.')],components:[new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('rules-select').setPlaceholder('اختر قسم القوانين').addOptions([{label:'لا توجد أقسام بعد',value:'none'}]))]});
  await sendTicketPanels(guild);
  dbs.save();
  return 'تم إنشاء الرومات الأساسية ولوحات الطلبات المنفصلة. أكمل ضبط رتبة الإدارة وروم الفارم إذا احتجت.';
}
async function refreshRules(guild) {
  const ch = guild.channels.cache.get(db.channels.rules); if (!ch) return;
  const messages = await ch.messages.fetch({limit:20}).catch(()=>null);
  if (messages) for (const m of messages.values()) if (m.author.id===client.user.id) await m.delete().catch(()=>{});
  const entries=Object.entries(db.rules);
  const options=entries.slice(0,25).map(([key,v])=>({label:v.title.slice(0,100),value:key}));
  if (!options.length) options.push({label:'لا توجد أقسام بعد',value:'none'});
  await ch.send({embeds:[embed('📜 قوانين The Lost','اختر القسم المطلوب من القائمة.')],components:[new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('rules-select').setPlaceholder('اختر قسم القوانين').addOptions(options))]});
}
async function createTicket(interaction,type) {
  const title=ticketTypes.find(x=>x[0]===type)?.[1] || 'طلب';
  const parent=db.channels.ticketCategory;
  const staff=staffRoleId();
  const perms=[{id:interaction.guild.id,deny:[PermissionFlagsBits.ViewChannel]},{id:interaction.user.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory,PermissionFlagsBits.AttachFiles]}];
  if(staff) perms.push({id:staff,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory]});
  const ch=await interaction.guild.channels.create({name:`${type}-${slug(interaction.user.username)}`.slice(0,90),type:ChannelType.GuildText,parent,permissionOverwrites:perms,topic:`${title} | صاحب الطلب: ${interaction.user.tag}`});
  db.tickets[ch.id]={userId:interaction.user.id,type,createdAt:Date.now(),status:'open'}; dbs.save();
  await ch.send({content:`<@${interaction.user.id}> ${staff?`<@&${staff}>`:''}`,embeds:[embed(`${title} — ${BRAND}`,`أهلاً <@${interaction.user.id}>. اكتب تفاصيل طلبك هنا، وسيتم الرد عليك من الإدارة.`,0x4a3470)],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket-close').setLabel('إغلاق الطلب').setStyle(ButtonStyle.Danger))]});
  await interaction.reply({content:`تم فتح طلبك في ${ch}.`,ephemeral:true});
}
function modal(id,title,fields) { const m=new ModalBuilder().setCustomId(id).setTitle(title); for(const [key,label,style=TextInputStyle.Short] of fields) m.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(key).setLabel(label).setStyle(style).setRequired(true).setMaxLength(1000))); return m; }
async function openLeave(interaction) { await interaction.showModal(modal('leave-submit','طلب إجازة',[['name','الاسم داخل الفصيل'],['reason','سبب الإجازة',TextInputStyle.Paragraph],['duration','مدة الإجازة (مثال: 3 أيام)']])); }
async function approveLeave(interaction,userId) {
  const req=db.leaves[userId]; if(!req || req.status!=='pending') return interaction.reply({content:'الطلب غير موجود أو تمت معالجته.',ephemeral:true});
  const member=await interaction.guild.members.fetch(userId).catch(()=>null); if(!member) return interaction.reply({content:'لم أجد العضو في السيرفر.',ephemeral:true});
  const saved=member.roles.cache.filter(r=>r.id!==interaction.guild.id && !r.managed).map(r=>r.id);
  const leaveRole=interaction.guild.roles.cache.find(r=>r.name==='إجازة');
  if(leaveRole) await member.roles.set([leaveRole.id]).catch(()=>{});
  req.roles=saved; req.status='approved'; req.startedAt=Date.now();
  const days=Math.max(1,Math.min(30,parseInt(req.duration,10)||1)); req.endsAt=Date.now()+days*86400000; dbs.save();
  await interaction.reply({content:`تم قبول إجازة <@${userId}> لمدة ${days} يوم.`,ephemeral:true});
  await interaction.message.edit({embeds:[embed('طلب إجازة — مقبول',`العضو: <@${userId}>\nالمدة: ${days} يوم\nبواسطة: ${interaction.user}` ,0x238636)],components:[]}).catch(()=>{});
}
async function restoreLeave(guild,userId,early=false) {
  const req=db.leaves[userId]; if(!req || req.status!=='approved') return false;
  const member=await guild.members.fetch(userId).catch(()=>null); if(member && req.roles?.length) await member.roles.add(req.roles).catch(()=>{});
  req.status=early?'ended-early':'completed'; req.actualEnd=Date.now(); dbs.save(); return true;
}
async function makeWeeklyImage(guild,week) {
  const scores=Object.entries(db.voice).map(([id,v])=>({id,ms:v.weeks?.[week]||0})).filter(x=>x.ms>0).sort((a,b)=>b.ms-a.ms).slice(0,15);
  const rows=await Promise.all(scores.map(async(s,i)=>{const m=await guild.members.fetch(s.id).catch(()=>null); return `<text x="70" y="${180+i*58}" fill="#f7f3ff" font-size="27">${i+1}. ${escapeXml(m?.displayName||'عضو')} — ${fmtHours(s.ms)}</text>`;}));
  const svg=`<svg width="1000" height="${230+scores.length*58}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g"><stop stop-color="#120d20"/><stop offset="1" stop-color="#38245e"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><text x="70" y="80" fill="#ffffff" font-size="44" font-weight="bold">THE LOST | WEEKLY VOICE TOP</text><text x="70" y="125" fill="#c8b7e8" font-size="22">Week of ${week} • Riyadh time</text>${rows.join('')}</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
function escapeXml(s){return String(s).replace(/[<>&'"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&apos;','"':'&quot;'}[c]));}
async function weeklyRollover(guild) {
  const wk=weekKey(); if(db.settings.lastWeek===wk) return;
  if(db.settings.lastWeek) {
    const prev=db.settings.lastWeek; const img=await makeWeeklyImage(guild,prev);
    const ch=guild.channels.cache.get(db.channels.reports); if(ch) await ch.send({content:`🏆 ترتيب الفويس الأسبوعي — ${prev}`,files:[new AttachmentBuilder(img,{name:`the-lost-voice-${prev}.png`})]}).catch(()=>{});
    db.weeklyReports.push({week:prev,createdAt:Date.now()});
  }
  db.settings.lastWeek=wk; dbs.save();
}
async function scheduledTasks() {
  const guild=client.guilds.cache.get(process.env.GUILD_ID); if(!guild) return;
  const d=nowRiyadh(), key=dateKey();
  // Reminder at the configured Riyadh hour.
  if(d.getHours()===db.settings.reminderHour && d.getMinutes()===0 && db.settings.lastReminder!==key) {
    const ch=guild.channels.cache.get(db.channels.farm);
    if(ch) await ch.send(`🔔 تذكير يومي من **${BRAND}**: المطلوب تسليم **${db.settings.farmTarget||750} قطعة** وإرفاق صورة الإثبات هنا قبل الساعة 12 منتصف الليل بتوقيت السعودية.`).catch(()=>{});
    db.settings.lastReminder=key; dbs.save();
  }
  // At midnight, close yesterday and mark non-submitters as missed.
  if(d.getHours()===0 && d.getMinutes()===0 && db.settings.lastMidnight!==key) {
    const y=new Date(d); y.setDate(y.getDate()-1); const yk=dateKey(y);
    for(const [uid,days] of Object.entries(db.farm)) { days[yk]=days[yk]||{status:'missed',at:Date.now()}; }
    db.settings.lastMidnight=key; dbs.save();
  }
  for(const [uid,req] of Object.entries(db.leaves)) if(req.status==='approved' && req.endsAt && req.endsAt<=Date.now()) await restoreLeave(guild,uid,false);
  await weeklyRollover(guild);
}
client.once('ready', async()=>{console.log(`${BRAND} bot online as ${client.user.tag}`); setInterval(()=>scheduledTasks().catch(console.error),60_000); await scheduledTasks().catch(console.error);});
client.on('messageCreate',async message=>{
  if(message.author.bot || !message.guild) return;
  if(message.channel.id===db.channels.farm) {
    const hasImage=message.attachments.some(a=>/^image\//.test(a.contentType||''));
    if(hasImage) { const key=dateKey(); db.farm[message.author.id] ||= {}; db.farm[message.author.id][key]={status:'submitted',at:Date.now(),messageId:message.id}; dbs.save(); await message.reply(`✅ تم تسجيل إثبات الفارم لهذا اليوم. الكمية المطلوبة: **${db.settings.farmTarget||750} قطعة**.`).catch(()=>{}); }
  }
});
client.on('voiceStateUpdate',(oldS,newS)=>{
  const id=newS.id; const v=db.voice[id] ||= {weeks:{},startedAt:null};
  if(!oldS.channelId && newS.channelId) v.startedAt=Date.now();
  if(oldS.channelId && !newS.channelId && v.startedAt) { const wk=weekKey(new Date(v.startedAt).toLocaleString('en-US',{timeZone:TZ})); v.weeks[wk]=(v.weeks[wk]||0)+(Date.now()-v.startedAt); v.startedAt=null; }
  dbs.save();
});
client.on('guildMemberAdd',async member=>{
  const ch=member.guild.systemChannel || member.guild.channels.cache.find(c=>c.type===ChannelType.GuildText && c.permissionsFor(member.guild.members.me).has(PermissionFlagsBits.SendMessages));
  if(ch) await ch.send({embeds:[new EmbedBuilder().setColor(0x38245e).setTitle(`أهلاً بك في ${BRAND}`).setDescription(`نورت السيرفر يا <@${member.id}>\nأنت العضو رقم **${member.guild.memberCount}**`).setThumbnail(member.user.displayAvatarURL({size:256})).setImage('https://dummyimage.com/1200x400/1a102b/ffffff.png&text=THE+LOST').setFooter({text:BRAND})]}).catch(()=>{});
});
client.on('interactionCreate',async i=>{
 try {
  if(i.isChatInputCommand()) {
    if(i.commandName==='setup') return i.reply({content:await setupGuild(i.guild),ephemeral:true});
    if(i.commandName==='set-staff-role'){db.roles.staff=i.options.getRole('role').id;dbs.save();return i.reply({content:'تم حفظ رتبة الإدارة.',ephemeral:true});}
    if(i.commandName==='set-farm-channel'){db.channels.farm=i.options.getChannel('channel').id;dbs.save();return i.reply({content:'تم تحديد روم الفارم.',ephemeral:true});}
    if(i.commandName==='set-reminder-time'){db.settings.reminderHour=i.options.getInteger('hour');dbs.save();return i.reply({content:`تم ضبط التذكير على ${String(db.settings.reminderHour).padStart(2,'0')}:00 بتوقيت السعودية.`,ephemeral:true});}
    if(i.commandName==='rules-add'){const title=i.options.getString('title'),content=i.options.getString('content');const key=String(Date.now());db.rules[key]={title,content};dbs.save();await refreshRules(i.guild);return i.reply({content:'تمت إضافة قسم القوانين وتحديث اللوحة.',ephemeral:true});}
    if(i.commandName==='rules-delete'){const title=i.options.getString('title');const key=Object.keys(db.rules).find(k=>db.rules[k].title===title);if(key)delete db.rules[key];dbs.save();await refreshRules(i.guild);return i.reply({content:key?'تم حذف القسم.':'لم أجد قسماً بهذا الاسم.',ephemeral:true});}
    if(i.commandName==='farm-report'){
      const wk=weekKey(), start=new Date(`${wk}T00:00:00`); const lines=[];
      const members=await i.guild.members.fetch();
      for(const m of members.values()) if(!m.user.bot){let done=0,miss=0;for(let n=0;n<7;n++){const x=new Date(start);x.setDate(x.getDate()+n);const k=dateKey(x);const s=db.farm[m.id]?.[k]?.status;if(s==='submitted')done++;else if(s==='missed')miss++;}if(done||miss)lines.push(`${m.displayName}: ${done} تسليم / ${miss} غياب`);}
      return i.reply({embeds:[embed('تقرير الفارم الأسبوعي',lines.join('\n')||'لا توجد تسليمات مسجلة بعد.')],ephemeral:true});
    }
  }
  if(i.isButton()){
    if(i.customId.startsWith('ticket:')) return createTicket(i,i.customId.split(':')[1]);
    if(i.customId==='ticket-close'){const t=db.tickets[i.channel.id];if(!t)return i.reply({content:'هذه القناة ليست تذكرة مسجلة.',ephemeral:true});if(i.user.id!==t.userId&&!isStaff(i.member))return i.reply({content:'لا تملك صلاحية إغلاق الطلب.',ephemeral:true});t.status='closed';t.closedAt=Date.now();dbs.save();await i.reply('سيتم إغلاق الطلب.');setTimeout(()=>i.channel.delete().catch(()=>{}),4000);return;}
    if(i.customId==='nickname-open') return i.showModal(modal('nickname-submit','طلب تغيير الاسم',[['nickname','الاسم الجديد المطلوب']]));
    if(i.customId.startsWith('nickname-decision:')) {
      if(!isStaff(i.member)) return i.reply({content:'هذا الإجراء للإدارة فقط.',ephemeral:true});
      const [,decision,userId]=i.customId.split(':');
      const req=db.nicknameRequests[userId];
      if(!req || req.status!=='pending') return i.reply({content:'هذا الطلب تمت معالجته أو لم يعد موجوداً.',ephemeral:true});
      const member=await i.guild.members.fetch(userId).catch(()=>null);
      if(decision==='accept') {
        if(!member) return i.reply({content:'العضو لم يعد موجوداً في السيرفر.',ephemeral:true});
        const changed=await member.setNickname(req.nickname,`اعتماد طلب تغيير الاسم بواسطة ${i.user.tag}`).then(()=>true).catch(()=>false);
        if(!changed) return i.reply({content:'تعذر تغيير الاسم. تأكد أن رتبة البوت أعلى من رتبة العضو ولديه صلاحية Manage Nicknames.',ephemeral:true});
        req.status='accepted';
      } else req.status='rejected';
      req.decidedAt=Date.now(); req.decidedBy=i.user.id; dbs.save();
      if(member) await member.send(decision==='accept'?`تم قبول طلب تغيير اسمك في ${BRAND}. اسمك الجديد: **${req.nickname}**`:`تم رفض طلب تغيير اسمك في ${BRAND}.`).catch(()=>{});
      await i.update({embeds:[embed(decision==='accept'?'✅ تم قبول طلب تغيير الاسم':'❌ تم رفض طلب تغيير الاسم',`العضو: <@${userId}>\nالاسم المطلوب: **${req.nickname}**\nالقرار بواسطة: ${i.user}`,decision==='accept'?0x238636:0xb42318)],components:[]});
      return;
    }
    if(i.customId==='leave-open') return openLeave(i);
    if(i.customId.startsWith('leave-approve:')) return approveLeave(i,i.customId.split(':')[1]);
    if(i.customId==='leave-end'){const ok=await restoreLeave(i.guild,i.user.id,true);return i.reply({content:ok?'تم إنهاء الإجازة وإرجاع رتبك.':'لا توجد إجازة فعالة باسمك.',ephemeral:true});}
    if(i.customId.startsWith('promotion:')) {const [_,decision,userId]=i.customId.split(':');if(!isStaff(i.member))return i.reply({content:'هذا الزر للإدارة فقط.',ephemeral:true});const p=db.promotions[userId];if(p)p.status=decision;dbs.save();await i.update({content:`تم ${decision==='accept'?'قبول':'رفض'} طلب الترقية للعضو <@${userId}> بواسطة ${i.user}.`,components:[]});return;}
  }
  if(i.isStringSelectMenu()&&i.customId==='rules-select'){const r=db.rules[i.values[0]];return i.reply({embeds:[embed(r?.title||'القوانين',r?.content||'لا يوجد محتوى.')],ephemeral:true});}
  if(i.isModalSubmit()){
    if(i.customId==='nickname-submit') {
      const nickname=i.fields.getTextInputValue('nickname').trim();
      if(!nickname || nickname.length>32) return i.reply({content:'الاسم يجب أن يكون بين حرف واحد و32 حرفاً.',ephemeral:true});
      const existing=db.nicknameRequests[i.user.id];
      if(existing?.status==='pending') return i.reply({content:'لديك طلب تغيير اسم قيد المراجعة بالفعل.',ephemeral:true});
      const req=db.nicknameRequests[i.user.id]={nickname,status:'pending',requestedAt:Date.now(),oldNickname:i.member.displayName};
      dbs.save();
      const target=i.guild.channels.cache.get(db.channels.nicknameReview);
      if(!target) return i.reply({content:'روم مراجعة الطلبات غير مضبوط. تواصل مع الإدارة.',ephemeral:true});
      const row=new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`nickname-decision:accept:${i.user.id}`).setLabel('قبول').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`nickname-decision:reject:${i.user.id}`).setLabel('رفض').setStyle(ButtonStyle.Danger)
      );
      await target.send({embeds:[embed('✏️ طلب تغيير اسم جديد',`العضو: <@${i.user.id}>\nالاسم الحالي: **${req.oldNickname}**\nالاسم المطلوب: **${nickname}**`)],components:[row]});
      return i.reply({content:'تم إرسال طلبك للإدارة. بنبلغك بالقرار برسالة خاصة.',ephemeral:true});
    }
    if(i.customId==='leave-submit'){const duration=i.fields.getTextInputValue('duration');db.leaves[i.user.id]={name:i.fields.getTextInputValue('name'),reason:i.fields.getTextInputValue('reason'),duration,status:'pending',requestedAt:Date.now()};dbs.save();const target=i.guild.channels.cache.get(db.channels.requests)||i.channel;const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`leave-approve:${i.user.id}`).setLabel('قبول الإجازة').setStyle(ButtonStyle.Success));await target.send({embeds:[embed('طلب إجازة جديد',`العضو: <@${i.user.id}>\nالاسم: ${db.leaves[i.user.id].name}\nالسبب: ${db.leaves[i.user.id].reason}\nالمدة: ${duration}`)],components:[row]});return i.reply({content:'تم إرسال طلب الإجازة للإدارة.',ephemeral:true});}
  }
 } catch(e){console.error(e);if(i.isRepliable()&&!i.replied&&!i.deferred)await i.reply({content:'حدث خطأ أثناء تنفيذ الطلب. تأكد من صلاحيات البوت.',ephemeral:true}).catch(()=>{});}
});
if(!process.env.DISCORD_TOKEN) { console.error('ضع DISCORD_TOKEN في ملف .env'); process.exit(1); }
client.login(process.env.DISCORD_TOKEN);
