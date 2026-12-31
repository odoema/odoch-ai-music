"use strict";
const C = {}, L = {}, D = {}, O = [], P0 = {period: '7', interest: '', device: '', source: '', entry: ''};
let P = {...P0}, memo = {}, log = {status: 'loading', data: []}, open = false;
const dash = {
  colors: ['var(--c0)', 'var(--c1)', 'var(--c2)', 'var(--c3)'], params: () => P, setParams(p) { P = {...P, ...p}; run(); }, resetParams() { P = {...P0}; run(); },
  loader: (id, o) => { L[id] = o; }, calc: (id, o) => { C[id] = o; }, draw: (id, fn) => { if (fn) D[id] = fn; else if (open) document.querySelectorAll('[data-draw="' + id + '"]').forEach(D[id]); }, onData: (fn) => { O.push(fn); }, refresh: () => load(),
  data(id) {
    if (id === 'activity') return log;
    if (!memo[id]) { const g = C[id].inputs.map(dash.data), bad = g.find((x) => x.status !== 'ok'); memo[id] = bad ? {status: bad.status, data: []} : {status: 'ok', data: C[id].fn(...g.map((x) => x.data))}; }
    return memo[id];
  }
};
function run() { if (!open) return; memo = {}; O.forEach((f) => f()); for (const n in D) document.querySelectorAll('[data-draw="' + n + '"]').forEach(D[n]); }


dash.loader('activity', {description: 'Turns the sheet’s cells into one row per logged activity, using its header row.', fn: ({answer}) => {
  const v = (answer && answer.values) || [];
  if (!v.length) throw new Error('The activity sheet came back empty.');
  const h = v[0], at = (n) => { const i = h.indexOf(n); if (i < 0) throw new Error('The sheet has no "' + n + '" column.'); return i; };
  const c = {time: at('Kampala time'), activity: at('Activity'), page: at('Page'), song: at('Song'), device: at('Device'), system: at('System'), browser: at('Browser'), source: at('Came from'), visit: at('Visit'), visitor: at('Visitor'), seconds: at('Visible seconds')};
  return v.slice(1).filter((r) => r[c.activity]).map((r) => {
    const o = {}; for (const k in c) o[k] = r[c[k]] == null ? '' : String(r[c[k]]);
    const m = o.time.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})[ ,]+(\d{1,2}:\d{2}:\d{2})/);
    if (m) o.time = m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') + ' ' + m[4].padStart(8, '0');
    o.seconds = o.seconds === '' ? null : Number(o.seconds);
    return o;
  });
}});
dash.calc('period_events', {title: 'Activity in this period', description: 'Logged activity in the chosen period, without the browsers Claude used for testing.', inputs: ['activity'], fn: (activity) => {
  const tests = new Set(activity.filter((r) => r.source === 'claude-test').map((r) => r.visitor));
  const p = dash.params().period || '7', back = p === 'today' ? 0 : p === 'all' ? null : Number(p) - 1;
  const from = back === null ? '' : new Date(Date.now() + 3 * 3600e3 - back * 86400e3).toISOString().slice(0, 10);
  return activity.filter((r) => !(r.visitor && tests.has(r.visitor)) && r.time.slice(0, 10) >= from);
}});
dash.calc('all_visits', {title: 'Visits in this period', description: 'One row per visit, before the other filters. Interested means 10 seconds or more on screen, a second page, or an action.', inputs: ['period_events'], fn: (period_events) => {
  const by = new Map();
  for (const e of [...period_events].sort((a, b) => a.time < b.time ? -1 : a.time > b.time ? 1 : 0)) { if (!by.has(e.visit)) by.set(e.visit, []); by.get(e.visit).push(e); }
  const names = {home: 'Home', charts: 'Charts', song: 'A song', sources: 'AI sources', challenges: 'Challenges', pro: 'Pricing', about: 'About', upload: 'Upload', search: 'Search', partners: 'Partners', user: 'A creator', me: 'My profile'};
  const channels = [[/whatsapp|^wa\.me$/, 'WhatsApp'], [/facebook|^fb\b/, 'Facebook'], [/instagram/, 'Instagram'], [/tiktok/, 'TikTok'], [/telegram|^t\.me$/, 'Telegram'], [/linkedin|^lnkd\.in$/, 'LinkedIn'], [/snapchat/, 'Snapchat'], [/youtube|^youtu\.be$/, 'YouTube'], [/^t\.co$|twitter|(^|[.-])x(\.com|$|-)/, 'X'], [/google/, 'Google'], [/bing\.com/, 'Bing'], [/^email/, 'Email'], [/^poster/, 'Poster or QR code']];
  const label = (raw) => {
    const t = raw.trim().toLowerCase();
    if (t === 'copied-link') return 'Copied song link';
    if (/\.github\.io$/.test(t)) return 'Your old site address';
    if (t === 'is.gd') return 'Short link (is.gd)';
    const hit = channels.find(([re]) => re.test(t)); if (!hit) return raw;
    if (/^shared-/.test(t)) return hit[1] + ' (song share button)';
    const part = t.includes('.') ? '' : t.split('-').slice(1).join(' ');
    return part && !/^ads$/.test(part) ? hit[1] + ': ' + part : part ? hit[1] + ' ads' : hit[1];
  };
  const known = new Set();
  return [...by].map(([visit, r]) => {
    const has = (...a) => r.some((e) => a.includes(e.activity)), seconds = r.reduce((s, e) => s + (e.seconds || 0), 0);
    const visitor = (r.find((e) => e.visitor) || {}).visitor || '', raw = (r.find((e) => e.source) || {}).source;
    const source = raw ? label(raw) : known.has(visitor) ? 'Came back on their own' : 'Not known'; if (visitor) known.add(visitor);
    return {visit, visitor, time: r[0].time, device: [r[0].device, r[0].system, r[0].browser].join(', '), type: r[0].device || 'Unknown', source, entry: names[r[0].page] || (/^source-/.test(r[0].page) ? 'An AI tool chart' : 'Other'), seconds, did: r.filter((e) => e.activity !== 'Left the site').map((e) => e.activity + ': ' + (e.song || e.page)).join('; ') || 'Came back to an open page',
      played: has('Song played'), reacted: has('Song liked', 'Link copied'), joined: has('Account created'), interested: seconds >= 10 || has('Song played', 'Song liked', 'Link copied', 'Account created', 'Logged in', 'Song uploaded', 'Page viewed')};
  });
}});
dash.calc('choices', {title: 'Filter choices', description: 'The devices, sources and first pages seen in this period.', inputs: ['all_visits'], fn: (all_visits) => ['type', 'source', 'entry'].flatMap((field) => [...new Set(all_visits.map((v) => v[field]))].sort().map((name) => ({field, name})))});
dash.calc('visit_rows', {title: 'Visits shown', description: 'Visits that match every filter.', inputs: ['all_visits'], fn: (all_visits) => {
  const p = dash.params();
  return all_visits.filter((v) => (!p.device || v.type === p.device) && (!p.source || v.source === p.source) && (!p.entry || v.entry === p.entry) && (!p.interest || v.interested === (p.interest === 'yes')));
}});
dash.calc('events', {title: 'Activity shown', description: 'Activity that belongs to the visits shown.', inputs: ['period_events', 'visit_rows'], fn: (period_events, visit_rows) => { const ids = new Set(visit_rows.map((v) => v.visit)); return period_events.filter((e) => ids.has(e.visit)); }});
dash.calc('kpis', {title: 'Headline numbers', description: 'Totals for the visits shown. Typical time is the median, counting only visits that reported a time.', inputs: ['events', 'visit_rows'], fn: (events, visit_rows) => {
  const n = (...a) => events.filter((e) => a.includes(e.activity)).length, engaged = visit_rows.filter((v) => v.interested).length;
  const s = visit_rows.map((v) => v.seconds).filter((x) => x > 0).sort((a, b) => a - b), k = s.length;
  return [{visits: visit_rows.length, visitors: new Set(visit_rows.map((v) => v.visitor).filter(Boolean)).size, engaged_share: visit_rows.length ? engaged / visit_rows.length : 0, median_seconds: k ? (s[(k - 1) >> 1] + s[k >> 1]) / 2 : 0,
    plays: n('Song played'), reactions: n('Song liked', 'Link copied'), joins: n('Account created', 'Song uploaded'), last: events.reduce((m, e) => e.time > m ? e.time : m, '')}];
}});
dash.calc('timeline', {title: 'Visits over time', description: 'Visits counted by the hour or day they started.', inputs: ['visit_rows'], fn: (visit_rows) => {
  if (!visit_rows.length) return [];
  const t = visit_rows.map((v) => v.time).sort(), day = (s) => Date.parse(s.slice(0, 10) + 'T00:00:00Z');
  const hourly = day(t[t.length - 1]) - day(t[0]) <= 86400e3, step = hourly ? 3600e3 : 86400e3;
  const slot = (s) => hourly ? Date.parse(s.slice(0, 13).replace(' ', 'T') + ':00:00Z') : day(s);
  const m = new Map(); for (let x = slot(t[0]); x <= slot(t[t.length - 1]); x += step) m.set(x, {start: new Date(x).toISOString(), unit: hourly ? 'hour' : 'day', interested: 0, quick: 0, total: 0});
  for (const v of visit_rows) { const s = m.get(slot(v.time)); s[v.interested ? 'interested' : 'quick']++; s.total++; }
  return [...m.values()];
}});
dash.calc('songs', {title: 'Songs', description: 'Plays, page views, likes and copied links for each song.', inputs: ['events'], fn: (events) => {
  const m = new Map(), col = {'Song played': 'plays', 'Song liked': 'likes', 'Link copied': 'shares', 'Site opened': 'views', 'Page viewed': 'views'};
  for (const e of events) if (e.song && col[e.activity]) { const s = m.get(e.song) || {song: e.song, plays: 0, views: 0, likes: 0, shares: 0}; s[col[e.activity]]++; m.set(e.song, s); }
  return [...m.values()].sort((a, b) => b.plays - a.plays || b.views - a.views || (a.song < b.song ? -1 : 1));
}});
dash.calc('devices', {title: 'Visits by device', description: 'Visits counted by type of device.', inputs: ['visit_rows'], fn: (visit_rows) => {
  const m = new Map(); for (const v of visit_rows) m.set(v.type, (m.get(v.type) || 0) + 1);
  return [...m].map(([name, visits]) => ({name, visits})).sort((a, b) => b.visits - a.visits);
}});
dash.calc('sources', {title: 'Where visits come from', description: 'Visits, interested visits and visits with a play, for each app, website or tagged link.', inputs: ['visit_rows'], fn: (visit_rows) => {
  const m = new Map(); for (const v of visit_rows) { const s = m.get(v.source) || {name: v.source, visits: 0, interested: 0, played: 0}; s.visits++; if (v.interested) s.interested++; if (v.played) s.played++; m.set(v.source, s); }
  return [...m.values()].sort((a, b) => b.visits - a.visits).slice(0, 12);
}});
dash.calc('entries', {title: 'First page opened', description: 'Visits counted by the page they started on.', inputs: ['visit_rows'], fn: (visit_rows) => {
  const m = new Map(); for (const v of visit_rows) m.set(v.entry, (m.get(v.entry) || 0) + 1);
  return [...m].map(([name, visits]) => ({name, visits})).sort((a, b) => b.visits - a.visits).slice(0, 8);
}});
dash.calc('journey', {title: 'From visit to fan', description: 'Visits that reached each step.', inputs: ['visit_rows'], fn: (visit_rows) => [['Visited', () => true], ['Showed interest', (v) => v.interested], ['Played a song', (v) => v.played], ['Liked or shared', (v) => v.reacted], ['Created an account', (v) => v.joined]].map(([name, test]) => ({name, visits: visit_rows.filter(test).length}))});
dash.calc('heat', {title: 'Busy hours', description: 'Visits counted by weekday and hour they started.', inputs: ['visit_rows'], fn: (visit_rows) => {
  const m = new Map(); for (const v of visit_rows) { const k = (new Date(v.time.slice(0, 10) + 'T00:00:00Z').getUTCDay() + 6) % 7 + '|' + Number(v.time.slice(11, 13)); m.set(k, (m.get(k) || 0) + 1); }
  return [...m].map(([k, visits]) => ({day: Number(k.split('|')[0]), hour: Number(k.split('|')[1]), visits}));
}});
dash.calc('recent', {title: 'Visit detail', description: 'The 50 most recent visits shown.', inputs: ['visit_rows'], fn: (visit_rows) => [...visit_rows].sort((a, b) => a.time < b.time ? 1 : -1).slice(0, 50)});

const nice = (s) => s ? d3.utcFormat('%-d %b, %H:%M')(new Date(s.replace(' ', 'T') + 'Z')) : '—';
const done = (el, g) => el.classList.toggle('dash-skeleton', g.status === 'loading');
const say = (el, text) => { const p = document.createElement('p'); p.className = 'pb-msg'; p.textContent = text; el.replaceChildren(p); };
const toggle = (name, value) => dash.setParams({[name]: dash.params()[name] === value ? '' : value});
document.querySelectorAll('[data-pick]').forEach((s) => s.addEventListener('change', () => dash.setParams({[s.dataset.pick]: s.value})));
document.querySelectorAll('[data-reset]').forEach((b) => b.addEventListener('click', () => dash.resetParams()));
dash.onData(() => document.querySelectorAll('[data-pick]').forEach((s) => { s.value = dash.params()[s.dataset.pick] || (s.dataset.pick === 'period' ? '7' : ''); }));
for (const [name, field] of [['device', 'type'], ['source', 'source'], ['entry', 'entry']]) dash.draw('pick_' + name, (el) => {
  const g = dash.data('choices'), now = dash.params()[name] || '', names = g.status === 'ok' ? g.data.filter((r) => r.field === field).map((r) => r.name) : [];
  if (now && !names.includes(now)) names.push(now);
  el.replaceChildren(new Option('All', ''), ...names.map((n) => new Option(n, n))); el.value = now; el.onchange = () => dash.setParams({[name]: el.value});
});
document.querySelectorAll('[data-key-real]').forEach((i) => { i.style.background = dash.colors[0]; });
document.querySelectorAll('[data-key-quick]').forEach((i) => { i.style.background = 'var(--cds-chart-muted)'; });
const num = d3.format(',');
for (const [name, f] of [['visits', num], ['visitors', num], ['engaged_share', d3.format('.0%')], ['median_seconds', (s) => s < 60 ? d3.format('.0f')(s) + ' s' : Math.floor(s / 60) + 'm ' + Math.round(s % 60) + 's'], ['plays', num], ['reactions', num], ['joins', num], ['last', nice]])
  dash.draw(name, (el) => { const g = dash.data('kpis'); done(el, g); el.textContent = g.status === 'ok' && g.data[0] ? f(g.data[0][name]) : '—'; });
dash.draw('timeline', (el) => {
  const g = dash.data('timeline'); done(el, g);
  if (g.status === 'loading') return el.replaceChildren();
  if (g.status === 'error') return say(el, 'This chart could not load.');
  if (g.status !== 'ok') return el.replaceChildren();
  if (!g.data.length) return say(el, 'No visits for these filters.');
  const rows = g.data, W = el.clientWidth || 600, H = 210, L = 34, B = 24, T = 8, hour = rows[0].unit === 'hour';
  const x = d3.scaleBand(rows.map((r) => r.start), [L, W - 4]).paddingInner(.25).paddingOuter(.15);
  const top = Math.max(4, d3.max(rows, (r) => r.total)), y = d3.scaleLinear([0, top], [H - B, T]).nice();
  const lab = (s) => d3.utcFormat(hour ? '%H:%M' : '%-d %b')(new Date(s)), full = (s) => d3.utcFormat(hour ? '%-d %b, %H:00' : '%a %-d %b')(new Date(s));
  el.replaceChildren();
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).style('display', 'block').attr('role', 'img').attr('aria-label', 'Visits per ' + rows[0].unit + ', up to ' + top + ', split into interested visits and quick looks');
  const every = Math.ceil(rows.length / Math.max(1, Math.floor((W - L) / 62)));
  const ay = svg.append('g').attr('class', 'pb-axis').attr('transform', `translate(${L},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((d) => Number.isInteger(d) ? num(d) : '').tickSize(-(W - L - 4)));
  ay.select('.domain').remove(); ay.selectAll('line').style('stroke', 'var(--cds-chart-grid)');
  const ax = svg.append('g').attr('class', 'pb-axis').attr('transform', `translate(0,${H - B})`).call(d3.axisBottom(x).tickValues(rows.filter((r, i) => i % every === 0).map((r) => r.start)).tickFormat(lab).tickSize(0).tickPadding(8));
  ax.select('.domain').style('stroke', 'var(--cds-chart-axis)');
  const w = Math.min(44, x.bandwidth()), px = (r) => x(r.start) + (x.bandwidth() - w) / 2;
  const bar = (r, a, b, color, round) => { if (b <= a) return; const y1 = y(b), h = Math.max(1, y(a) - y1 - (a ? 2 : 0)), q = round ? Math.min(4, h, w / 2) : 0;
    svg.append('path').attr('d', `M${px(r)},${y1 + h}V${y1 + q}Q${px(r)},${y1} ${px(r) + q},${y1}H${px(r) + w - q}Q${px(r) + w},${y1} ${px(r) + w},${y1 + q}V${y1 + h}Z`).style('fill', color); };
  rows.forEach((r) => { bar(r, 0, r.interested, dash.colors[0], !r.quick); bar(r, r.interested, r.total, 'var(--cds-chart-muted)', true); });
  const tip = d3.select(el).append('div').attr('class', 'pb-tip').attr('hidden', '');
  svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (r) => x(r.start)).attr('y', 0).attr('width', x.step()).attr('height', H - B).style('fill', 'transparent')
    .on('pointerenter pointerdown', (ev, r) => { tip.attr('hidden', null).text(full(r.start) + '\nInterested: ' + r.interested + '\nQuick looks: ' + r.quick);
      const n = tip.node(); tip.style('left', Math.max(0, Math.min(W - n.offsetWidth, px(r) + w / 2 - n.offsetWidth / 2)) + 'px').style('top', Math.max(0, y(r.total) - n.offsetHeight - 6) + 'px'); })
    .on('pointerleave', () => tip.attr('hidden', ''));
});
const PICK = {entries: 'entry', sources: 'source'};
for (const id of ['entries', 'sources', 'journey']) dash.draw(id, (el) => {
  const g = dash.data(id); done(el, g);
  if (g.status === 'error') return say(el, 'This part could not load.');
  if (g.status !== 'ok') return el.replaceChildren();
  const most = d3.max(g.data, (r) => r.visits);
  if (!most) return say(el, 'No visits for these filters.');
  el.replaceChildren(...g.data.map((r) => { const d = document.createElement(PICK[id] ? 'button' : 'div'), a = document.createElement('span'), b = document.createElement('span'), i = document.createElement('i');
    d.className = 'pb-bar'; a.textContent = r.name; b.textContent = num(r.visits); b.dataset.source = id; b.dataset.field = 'visits'; b.dataset.where = 'name=' + encodeURIComponent(r.name); i.style.width = r.visits / most * 100 + '%'; i.style.background = r.visits ? dash.colors[0] : 'transparent';
    if (PICK[id]) { d.type = 'button'; d.setAttribute('aria-pressed', dash.params()[PICK[id]] === r.name); d.onclick = () => toggle(PICK[id], r.name); }
    d.append(a, b, i); if (id === 'sources') { const m = document.createElement('small'); m.textContent = num(r.interested) + ' interested, ' + num(r.played) + ' played a song'; d.append(m); } return d; }));
});
const field = (n) => { const el = document.querySelector('[data-link="' + n + '"]'); return el ? el.value.trim() : ''; };
const madeLink = () => {
  let u; try { u = new URL(/^https?:/i.test(field('page')) ? field('page') : 'https://' + field('page')); } catch { return ''; }
  if (!/^(www\.)?odochmusic\.online$/.test(u.hostname)) return '';
  u.protocol = 'https:'; u.hostname = 'odochmusic.online';
  const part = field('detail').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  u.search = '?ref=' + (field('channel') || 'whatsapp') + (part ? '-' + part : ''); return u.href;
};
const tell = (id) => ['link-copied', 'link-failed', 'link-bad'].forEach((x) => document.querySelectorAll('#' + x).forEach((el) => { el.hidden = x !== id; }));
dash.draw('made_link', (el) => { el.textContent = madeLink() || '—'; });
document.querySelectorAll('[data-link]').forEach((el) => el.addEventListener('input', () => { dash.draw('made_link'); tell(madeLink() ? '' : 'link-bad'); }));
document.querySelectorAll('[data-link-form]').forEach((f) => f.addEventListener('submit', async (e) => { e.preventDefault(); const link = madeLink(); if (!link) return tell('link-bad'); try { await navigator.clipboard.writeText(link); tell('link-copied'); } catch { tell('link-failed'); } }));
const HUE = {Phone: 0, Computer: 1, Tablet: 2, Unknown: 3};
const tipAt = (tip, W, x, y, text) => { tip.attr('hidden', null).text(text); const n = tip.node(); tip.style('left', Math.max(0, Math.min(W - n.offsetWidth, x - n.offsetWidth / 2)) + 'px').style('top', Math.max(0, y - n.offsetHeight - 8) + 'px'); };
dash.draw('devices', (el) => {
  const g = dash.data('devices'); done(el, g);
  if (g.status === 'error') return say(el, 'This chart could not load.');
  if (g.status !== 'ok') return el.replaceChildren();
  if (!g.data.length) return say(el, 'No visits for these filters.');
  el.replaceChildren();
  const W = el.clientWidth || 260, S = Math.min(W, 170), all = d3.sum(g.data, (r) => r.visits), color = (r) => dash.colors[HUE[r.name] ?? 3];
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', S).style('display', 'block').attr('role', 'img').attr('aria-label', 'Visits by device: ' + g.data.map((r) => r.name + ' ' + r.visits).join(', '));
  const tip = d3.select(el).append('div').attr('class', 'pb-tip').attr('hidden', ''), arc = d3.arc().innerRadius(S * .29).outerRadius(S * .48);
  svg.append('g').attr('transform', `translate(${W / 2},${S / 2})`).selectAll('path').data(d3.pie().sort(null).value((r) => r.visits)(g.data)).join('path').attr('d', arc).style('fill', (d) => color(d.data)).style('stroke', 'var(--color-panel)').style('stroke-width', 2).style('cursor', 'pointer')
    .on('click', (ev, d) => toggle('device', d.data.name)).on('pointerenter', (ev, d) => { const [x, y] = arc.centroid(d); tipAt(tip, W, W / 2 + x, S / 2 + y, d.data.name + ': ' + d.data.visits + ' (' + d3.format('.0%')(d.data.visits / all) + ')'); }).on('pointerleave', () => tip.attr('hidden', ''));
  const key = document.createElement('div'); key.className = 'pb-legend'; key.style.justifyContent = 'center'; key.style.marginTop = '10px';
  key.append(...g.data.map((r) => { const s = document.createElement('span'), i = document.createElement('i'), n = document.createElement('b'); i.style.background = color(r); n.textContent = num(r.visits); n.dataset.source = 'devices'; n.dataset.field = 'visits'; n.dataset.where = 'name=' + encodeURIComponent(r.name); s.append(i, r.name + ' ', n); return s; }));
  el.append(key);
});
dash.draw('heat', (el) => {
  const g = dash.data('heat'); done(el, g);
  if (g.status === 'error') return say(el, 'This chart could not load.');
  if (g.status !== 'ok') return el.replaceChildren();
  if (!g.data.length) return say(el, 'No visits for these filters.');
  el.replaceChildren();
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], W = el.clientWidth || 400, L = 34, c = (W - L) / 24, R = 25, most = d3.max(g.data, (r) => r.visits), at = new Map(g.data.map((r) => [r.day + '|' + r.hour, r.visits]));
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', R * 7 + 22).style('display', 'block').attr('role', 'img').attr('aria-label', 'Visits by weekday and hour, busiest cell ' + most), tip = d3.select(el).append('div').attr('class', 'pb-tip').attr('hidden', '');
  const lab = svg.append('g').attr('class', 'pb-axis');
  days.forEach((d, i) => lab.append('text').attr('x', 0).attr('y', i * R + 17).text(d));
  d3.range(0, 24, W < 420 ? 6 : 3).forEach((h) => lab.append('text').attr('x', L + h * c).attr('y', R * 7 + 16).text(String(h).padStart(2, '0')));
  svg.append('g').selectAll('rect').data(d3.cross(d3.range(7), d3.range(24))).join('rect').attr('x', ([d, h]) => L + h * c).attr('y', ([d]) => d * R).attr('width', Math.max(2, c - 2)).attr('height', R - 2)
    .style('fill', ([d, h]) => at.get(d + '|' + h) ? dash.colors[0] : 'var(--color-bg)').style('fill-opacity', ([d, h]) => { const v = at.get(d + '|' + h); return v ? .25 + .75 * v / most : 1; })
    .on('pointerenter pointerdown', (ev, [d, h]) => tipAt(tip, W, L + (h + .5) * c, d * R, days[d] + ' ' + String(h).padStart(2, '0') + ':00\nVisits: ' + (at.get(d + '|' + h) || 0))).on('pointerleave', () => tip.attr('hidden', ''));
});
const table = (id, key, cells) => dash.draw(id, (el) => {
  const g = dash.data(id), rows = g.status === 'ok' ? g.data : [];
  if (g.status === 'error') { const tr = document.createElement('tr'), td = document.createElement('td'); td.colSpan = cells.length; td.textContent = 'This table could not load.'; tr.append(td); return el.replaceChildren(tr); }
  el.replaceChildren(...rows.map((r) => { const tr = document.createElement('tr'); tr.dataset.key = r[key];
    tr.append(...cells.map(([f, cls]) => { const td = document.createElement('td'); td.className = cls; td.textContent = f(r); return td; })); return tr; }));
});
table('songs', 'song', [[(r) => r.song, 'w'], [(r) => num(r.plays), 'n'], [(r) => num(r.views), 'n'], [(r) => num(r.likes), 'n'], [(r) => num(r.shares), 'n']]);
table('recent', 'visit', [[(r) => nice(r.time), 't'], [(r) => r.device, ''], [(r) => r.source, ''], [(r) => num(r.seconds), 'n'], [(r) => r.did, 'w']]);
dash.onData(() => { for (const id of ['songs', 'recent']) { const g = dash.data(id); document.querySelectorAll('#' + id + '-none').forEach((p) => { p.hidden = !(g.status === 'ok' && !g.data.length); }); } });
// Live view: ask the log again every minute, only while someone is looking at the page.
setInterval(() => { if (!document.hidden && open) dash.refresh('activity'); }, 60000);

const $ = (id) => document.getElementById(id), CFG = window.ODOCH_CONFIG, sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {auth: {flowType: 'pkce', persistSession: true, detectSessionInUrl: false}});
function show(view, message = '') { open = view === 'report'; $('login').hidden = open; $('report').hidden = !open; $('err').textContent = message; }
const note = (t) => { $('note').textContent = t; $('note').hidden = !t; };
let busy = false;
async function load() {
  if (busy) return; busy = true;
  try {
    const {data} = await sb.auth.getSession(), token = data.session && data.session.access_token;
    if (!token) return show('login');
    const r = await (await fetch(CFG.ALERT_URL, {method: 'POST', body: JSON.stringify({event: 'dashboard', token})})).json();
    if (r.error === 'login') return show('login', 'Please log in again.');
    if (r.error === 'owner') { await sb.auth.signOut({scope: 'local'}); return show('login', 'That account can’t open this dashboard.'); }
    if (!r.values) throw new Error('busy');
    log = {status: 'ok', data: L.activity.fn({answer: r})}; note(''); show('report'); run();
  } catch (e) {
    if (log.status === 'ok') note('Couldn’t update just now. These are the last numbers loaded.'); else show('login', 'The dashboard couldn’t load. Check your connection and try again.');
  } finally { busy = false; }
}
$('form').addEventListener('submit', async (e) => {
  e.preventDefault(); $('go').disabled = true; $('err').textContent = '';
  const {error} = await sb.auth.signInWithPassword({email: $('email').value.trim().toLowerCase(), password: $('password').value});
  $('password').value = ''; if (error) $('err').textContent = 'That email or password didn’t work.'; else await load();
  $('go').disabled = false;
});
$('out').addEventListener('click', async () => { await sb.auth.signOut({scope: 'local'}); log = {status: 'loading', data: []}; memo = {}; document.querySelectorAll('[data-draw]').forEach((el) => el.replaceChildren()); show('login'); });
let wide = innerWidth, t; addEventListener('resize', () => { if (innerWidth === wide) return; wide = innerWidth; clearTimeout(t); t = setTimeout(run, 150); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && open) load(); });
load();
