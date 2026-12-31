// Odoch AI Music: private activity log and email alerts.
// Run setup() once. The site posts events to doPost; sendAlerts runs every 5 minutes
// and emails the addresses in the ALERT_TO script property (default: the script's owner).
const SITE = 'https://odochmusic.online/';
const EVENTS = { open: 'Site opened', page: 'Page viewed', play: 'Song played', like: 'Song liked', share: 'Link copied',
  signup: 'Account created', login: 'Logged in', upload: 'Song uploaded', leave: 'Left the site' };
const HEAD = ['Kampala time', 'Activity', 'Page', 'Song', 'Device', 'System', 'Browser', 'Came from', 'Visit', 'Visitor', 'Visible seconds', 'Emailed'];

function setup() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('SHEET')) {
    const ss = SpreadsheetApp.create('Odoch AI Music - private activity log');
    ss.setSpreadsheetTimeZone('Africa/Kampala');
    const sh = ss.getSheets()[0].setName('Activity');
    sh.appendRow(HEAD); sh.setFrozenRows(1);
    p.setProperty('SHEET', ss.getId());
  }
  sheet_().getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'sendAlerts').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sendAlerts').timeBased().everyMinutes(5).create();
  Logger.log('Log: https://docs.google.com/spreadsheets/d/' + p.getProperty('SHEET') + '/edit  Emails left today: ' + MailApp.getRemainingDailyQuota());
}

function sheet_() {
  return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET')).getSheetByName('Activity');
}
// Visitors control this text, so keep it short, one line, and never a formula.
function clean_(v, n) {
  const s = String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

// The private dashboard page sends its Odoch log-in token. Supabase says whose it is, and only the owner's account gets the log.
const OWNER_ID = '9e38616e-7b9c-4541-b7b4-f205fdb49a39';
const AUTH_URL = 'https://yhhqbldnekqwaapytbqb.supabase.co/auth/v1/user';
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InloaHFibGRuZWtxd2FhcHl0YnFiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0NjE1NTYsImV4cCI6MjExMjAzNzU1Nn0.PGZTIcALfyu57k1VfaaEhpbAr49qDp1uThZ43O7hPXM';
function dashboard_(token) {
  const out = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  if (typeof token !== 'string' || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return out({ error: 'login' });
  const c = CacheService.getScriptCache(), k = 'd' + Math.floor(Date.now() / 60000), n = Number(c.get(k) || 0);
  if (n >= 60) return out({ error: 'busy' });
  c.put(k, String(n + 1), 120);
  const res = UrlFetchApp.fetch(AUTH_URL, { headers: { apikey: ANON_KEY, Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return out({ error: 'login' });
  if (JSON.parse(res.getContentText()).id !== OWNER_ID) return out({ error: 'owner' });
  const sh = sheet_(), last = sh.getLastRow(), cols = HEAD.length - 1, top = Math.max(2, last - 9999);
  const rows = last < 2 ? [] : sh.getRange(top, 1, last - top + 1, cols).getValues();
  return out({ values: [HEAD.slice(0, cols)].concat(rows.map(x => [Utilities.formatDate(new Date(x[0]), 'Africa/Kampala', 'dd/MM/yyyy HH:mm:ss')].concat(x.slice(1).map(String)))) });
}

function doPost(e) {
  const done = ContentService.createTextOutput('ok');
  const raw = e && e.postData && e.postData.contents || '';
  if (!raw || raw.length > 8000) return done;
  let d; try { d = JSON.parse(raw); } catch (x) { return done; }
  if (d && d.event === 'dashboard') return dashboard_(d.token);
  if (raw.length > 2000) return done;
  if (!d || !Object.prototype.hasOwnProperty.call(EVENTS, d.event)) return done;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return done;
  try {
    const c = CacheService.getScriptCache(), k = 'm' + Math.floor(Date.now() / 60000), n = Number(c.get(k) || 0);
    if (n >= 200) return done;               // flood limit per minute
    c.put(k, String(n + 1), 120);
    sheet_().appendRow([new Date(), EVENTS[d.event], clean_(d.page, 60), clean_(d.song, 140), clean_(d.device, 12), clean_(d.system, 20),
      clean_(d.browser, 20), clean_(d.from, 100), clean_(d.visit, 12), clean_(d.visitor, 12), d.event === 'leave' ? Math.min(Math.max(Number(d.seconds) || 0, 0), 86400) : '']);
  } finally { lock.releaseLock(); }
  return done;
}
function doGet() { return ContentService.createTextOutput('ok'); }

const esc_ = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function sendAlerts() {
  const p = PropertiesService.getScriptProperties(), sh = sheet_(), last = sh.getLastRow();
  if (last < 2) return;
  if (MailApp.getRemainingDailyQuota() < 1) return;   // nothing is lost: it goes out when the allowance resets
  // The hourly backup task fills in the same Emailed column, so nothing is sent twice.
  const top = Math.max(2, last - 1999), all = sh.getRange(top, 1, last - top + 1, HEAD.length).getValues();
  const rows = all.filter(r => !r[11]);
  // Someone leaving is logged and added to the next alert, but does not trigger an email alone.
  if (rows.every(r => r[1] === EVENTS.leave)) return;
  const m = buildAlert_(rows, 'https://docs.google.com/spreadsheets/d/' + p.getProperty('SHEET') + '/edit');
  MailApp.sendEmail({ to: p.getProperty('ALERT_TO') || Session.getEffectiveUser().getEmail(), subject: m.subject, body: m.text, htmlBody: m.html, name: 'Odoch AI Music alerts' });
  sh.getRange(top, 12, all.length, 1).setValues(all.map(r => [r[11] || 'script']));
}

function buildAlert_(rows, log) {
  const visits = {};
  rows.forEach(r => (visits[r[8] || '?'] = visits[r[8] || '?'] || []).push(r));
  const ids = Object.keys(visits), count = k => rows.filter(r => r[1] === EVENTS[k]).length;
  const extra = [['play', 'play'], ['like', 'like'], ['signup', 'new account'], ['upload', 'upload'], ['share', 'share']]
    .map(([k, w]) => [count(k), w]).filter(x => x[0]).map(([n, w]) => n + ' ' + w + (n > 1 ? 's' : ''));
  const subject = 'Odoch AI Music: ' + ids.length + ' visit' + (ids.length > 1 ? 's' : '') + (extra.length ? ', ' + extra.join(', ') : '');
  const t = d => Utilities.formatDate(new Date(d), 'Africa/Kampala', 'd MMM yyyy, HH:mm:ss');
  const blocks = ids.slice(0, 30).map(id => {
    const v = visits[id], f = v[0], secs = v.reduce((a, r) => a + (Number(r[10]) || 0), 0);
    return { title: t(f[0]) + ' Kampala time', info: [f[4], f[5], f[6]].filter(String).join(' / ') + '. Came from: ' + (v.map(r => r[7]).find(String) || 'direct or unknown') +
      '. Visitor ' + f[9] + (secs ? '. Visible time: ' + secs + ' s' : ''), steps: v.slice(0, 40).map(r => r[1] + (r[3] || r[2] ? ': ' + (r[3] || r[2]) : '')) };
  });
  const more = ids.length > 30 ? 'Plus ' + (ids.length - 30) + ' more visits in the log.' : '';
  return { subject,
    text: blocks.map(b => b.title + '\n' + b.info + '\n' + b.steps.map(s => '- ' + s).join('\n')).join('\n\n') + '\n\n' + (more ? more + '\n' : '') + 'Full log: ' + log + '\nSite: ' + SITE,
    html: '<div style="font-family:Arial,sans-serif;font-size:14px;color:#222">' + blocks.map(b => '<p style="margin:16px 0 4px"><b>' + esc_(b.title) + '</b><br>' + esc_(b.info) + '</p><ul style="margin:0">' +
      b.steps.map(s => '<li>' + esc_(s) + '</li>').join('') + '</ul>').join('') + '<p>' + more + '</p><p><a href="' + log + '">Full log</a> &middot; <a href="' + SITE + '">Site</a></p></div>' };
}
