const fs = require('node:fs');
const path = require('node:path');
const FILE = path.join(__dirname, '..', 'data', 'store.json');
const defaults = {
  guildId: null, channels: {}, roles: {}, farm: {}, voice: {}, leaves: {}, rules: {}, tickets: {},
  weeklyReports: [], registrations: {}, promotions: {}, nicknameRequests: {}, settings: { reminderHour: 13, farmTarget: 750, timezone: 'Asia/Riyadh', weekStartsOn: 0 }
};
function load() {
  try { return { ...structuredClone(defaults), ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; }
  catch { return structuredClone(defaults); }
}
let db = load();
function save() {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db, null, 2)); fs.renameSync(tmp, FILE);
}
function get() { return db; }
function update(fn) { fn(db); save(); return db; }
module.exports = { get, update, save };
