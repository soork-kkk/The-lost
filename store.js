const fs = require('node:fs');
const path = require('node:path');

const FILE = path.join(__dirname, 'data', 'store.json');

const defaults = {
  guildId: null,
  channels: { panels: {}, ai: null },
  roles: { staff: null, leader: null },
  farm: {},
  voice: {},
  voiceSessions: {},
  leaves: {},
  rules: {},
  tickets: {},
  weeklyReports: [],
  registrations: {},
  promotions: {},
  nicknameRequests: {},
  ai: {
    conversations: {},
    escalations: {}
  },
  settings: {
    reminderHour: 13,
    farmTarget: 750,
    timezone: 'Asia/Riyadh',
    lastReminder: null,
    lastMidnight: null,
    lastWeek: null
  }
};

function merge(a, b) {
  for (const [k, v] of Object.entries(b || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      a[k] = merge(
        a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])
          ? a[k]
          : {},
        v
      );
    } else {
      a[k] = v;
    }
  }
  return a;
}

function load() {
  try {
    return merge(
      structuredClone(defaults),
      JSON.parse(fs.readFileSync(FILE, 'utf8'))
    );
  } catch {
    return structuredClone(defaults);
  }
}

const db = load();

function save() {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const temp = FILE + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(db, null, 2));
  fs.renameSync(temp, FILE);
}

function get() {
  return db;
}

module.exports = { get, save };
