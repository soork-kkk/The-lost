const fs=require('node:fs'); const path=require('node:path');
const FILE=path.join(__dirname,'data','store.json');
const defaults={guildId:null,channels:{panels:{}},roles:{staff:null},farm:{},voice:{},voiceSessions:{},leaves:{},rules:{},tickets:{},weeklyReports:[],registrations:{},promotions:{},nicknameRequests:{},settings:{reminderHour:13,farmTarget:750,timezone:'Asia/Riyadh',lastReminder:null,lastMidnight:null,lastWeek:null}};
function merge(a,b){for(const [k,v] of Object.entries(b||{})){if(v&&typeof v==='object'&&!Array.isArray(v)){a[k]=merge(a[k]&&typeof a[k]==='object'?a[k]:{},v)}else a[k]=v}return a}
function load(){try{return merge(structuredClone(defaults),JSON.parse(fs.readFileSync(FILE,'utf8')))}catch{return structuredClone(defaults)}}
let db=load(); function save(){fs.mkdirSync(path.dirname(FILE),{recursive:true});const t=FILE+'.tmp';fs.writeFileSync(t,JSON.stringify(db,null,2));fs.renameSync(t,FILE)} function get(){return db} module.exports={get,save};
