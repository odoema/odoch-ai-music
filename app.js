/* Odoch AI Music Rankings: app */
{
const CFG = window.ODOCH_CONFIG || {};
const LIVE = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);
const MAX_MB = CFG.MAX_AUDIO_MB || 25;
const CONTACT = (CFG.CONTACT_EMAIL || "").trim();

/* ---------- Reference data ---------- */
const SOURCES = [
  {id:"suno", name:"Suno", c:"#f5c518", url:"https://suno.com", note:"Full songs with vocals from a prompt"},
  {id:"udio", name:"Udio", c:"#ff4fa3", url:"https://www.udio.com", note:"High-fidelity songs with vocals"},
  {id:"elevenlabs", name:"ElevenLabs Music", c:"#a3a3a3", url:"https://elevenlabs.io/music", note:"Studio-grade songs and stems"},
  {id:"riffusion", name:"Riffusion / Producer.ai", c:"#7c5cff", url:"https://www.producer.ai", note:"AI music producer and riffs"},
  {id:"mureka", name:"Mureka", c:"#22c55e", url:"https://www.mureka.ai", note:"Songs, vocals and references"},
  {id:"lyria", name:"Google Lyria / MusicFX", c:"#4285f4", url:"https://deepmind.google/models/lyria/", note:"Google DeepMind music models"},
  {id:"stableaudio", name:"Stable Audio", c:"#ff7a1a", url:"https://stableaudio.com", note:"Stability AI music and sound"},
  {id:"musicgen", name:"Meta MusicGen", c:"#0866ff", url:"https://audiocraft.metademolab.com", note:"Open-source AudioCraft model"},
  {id:"boomy", name:"Boomy", c:"#00c2ff", url:"https://boomy.com", note:"Instant songs, built for release"},
  {id:"aiva", name:"AIVA", c:"#c08a3e", url:"https://www.aiva.ai", note:"Orchestral and cinematic composing"},
  {id:"soundraw", name:"Soundraw", c:"#ef4444", url:"https://soundraw.io", note:"Royalty-free beats you can edit"},
  {id:"mubert", name:"Mubert", c:"#14b8a6", url:"https://mubert.com", note:"Generative tracks and streams"},
  {id:"loudly", name:"Loudly", c:"#e11d48", url:"https://www.loudly.com", note:"AI music for creators"},
  {id:"beatoven", name:"Beatoven.ai", c:"#8b5cf6", url:"https://www.beatoven.ai", note:"Mood-based background music"},
  {id:"other", name:"Other AI tool", c:"#6b7280", url:"", note:"Any tool not listed: name it on upload"}
];
const SRC = Object.fromEntries(SOURCES.map(s => [s.id, s]));
const GENRES = ["Afrobeats","Amapiano","Hip-Hop","R&B","Pop","Gospel","Dancehall","Reggae","Bongo Flava","Kadongo Kamu","EDM","House","Lo-fi","Rock","Jazz","Country","Cinematic","Other"];
const LEVELS = {
  full:"Fully AI (prompt only)",
  lyrics:"AI music, my own lyrics",
  hybrid:"AI plus my vocals or production",
  remix:"Edit or remix of AI output"
};

/* ---------- Helpers ---------- */
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmtN = n => n >= 1e6 ? (n/1e6).toFixed(1).replace(/\.0$/,"")+"M" : n >= 1e3 ? (n/1e3).toFixed(1).replace(/\.0$/,"")+"K" : String(n|0);
const fmtT = s => { s = Math.max(0, s|0); return Math.floor(s/60)+":"+String(s%60).padStart(2,"0"); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);
const hashStr = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const ago = d => { const m = (Date.now() - new Date(d)) / 6e4; if (m < 60) return Math.max(1,m|0)+" min ago"; if (m < 1440) return (m/60|0)+" h ago"; const dd = m/1440|0; return dd < 30 ? dd+" d ago" : new Date(d).toLocaleDateString(); };
const store = {
  get(k, d){ try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
};
function toast(msg){ const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2800); }

function coverArt(seed, title){
  const h = hashStr(seed), h1 = h % 360, h2 = (h1 + 40 + (h >> 8) % 120) % 360;
  const ini = esc(String(title || "?").trim().slice(0,2).toUpperCase());
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h1},85%,58%)"/><stop offset="1" stop-color="hsl(${h2},80%,30%)"/></linearGradient></defs><rect width="200" height="200" fill="url(#g)"/><g fill="none" stroke="#fff" stroke-opacity=".18"><circle cx="${60+h%80}" cy="${60+(h>>4)%80}" r="40"/><circle cx="${60+h%80}" cy="${60+(h>>4)%80}" r="70"/><circle cx="${60+h%80}" cy="${60+(h>>4)%80}" r="100"/></g><text x="16" y="184" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="54" fill="#fff" fill-opacity=".92">${ini}</text></svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}
const coverOf = s => s.cover_url || coverArt(s.id, s.title);
const hot = s => (s.plays + 5*s.likes + 1) / Math.pow((Date.now() - new Date(s.created_at)) / 36e5 + 2, 1.25);

/* ---------- Demo audio: synthesised loops so demo songs really play ---------- */
function synthWav(seed, secs = 24){
  let r = hashStr(seed) || 1; const rnd = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296;
  const sr = 22050, n = sr * secs, out = new Float32Array(n);
  const bpm = 92 + Math.floor(rnd()*34), beat = 60/bpm, root = 45 + Math.floor(rnd()*10);
  const scale = [0,2,3,5,7,8,10], prog = [[0,3,7],[8,12,15],[3,7,10],[10,14,17]];
  const f = m => 440 * Math.pow(2, (m-69)/12);
  const swing = rnd() > .5, arpPat = [0,1,2,1,2,0,1,2].map(() => Math.floor(rnd()*3));
  for (let i = 0; i < n; i++){
    const t = i/sr, b = t/beat, bi = Math.floor(b), bf = b - bi, bar = Math.floor(bi/4) % 4, ch = prog[bar];
    let v = 0;
    const kt = bf*beat; v += Math.sin(2*Math.PI*(50 + 120*Math.exp(-kt*30))*kt) * Math.exp(-kt*9) * .9;            // kick
    if (bi % 2 === 1){ v += (rnd()*2-1) * Math.exp(-kt*22) * .22; }                                            // snare
    const ht = ((b*2) % 1)*beat/2; v += (rnd()*2-1) * Math.exp(-ht*90) * (swing ? .07 : .1);                    // hat
    v += Math.sin(2*Math.PI*f(root-12+ch[0])*t) * .32 * (1 - Math.exp(-kt*40)) * Math.exp(-kt*1.6);          // bass
    const s = b*4, si = Math.floor(s), st = (s-si)*beat/4, note = root+12+ch[arpPat[si%8]] + (si%16>11?12:0);
    const ph = 2*Math.PI*f(note)*t; v += (Math.sin(ph) + .3*Math.sin(2*ph)) * Math.exp(-st*14) * .16;          // arp
    v += ch.reduce((a,c) => a + Math.sin(2*Math.PI*f(root+c)*t), 0) * .025;                                   // pad
    const fade = Math.min(1, t/0.6, (secs - t)/1.5); out[i] = Math.tanh(v*1.1) * .8 * fade;
  }
  void scale;
  const buf = new ArrayBuffer(44 + n*2), dv = new DataView(buf), w = (o,s) => [...s].forEach((c,j) => dv.setUint8(o+j, c.charCodeAt(0)));
  w(0,"RIFF"); dv.setUint32(4, 36+n*2, true); w(8,"WAVEfmt "); dv.setUint32(16,16,true); dv.setUint16(20,1,true); dv.setUint16(22,1,true);
  dv.setUint32(24,sr,true); dv.setUint32(28,sr*2,true); dv.setUint16(32,2,true); dv.setUint16(34,16,true); w(36,"data"); dv.setUint32(40,n*2,true);
  for (let i = 0; i < n; i++) dv.setInt16(44+i*2, Math.max(-1, Math.min(1, out[i])) * 32767, true);
  return new Blob([buf], {type:"audio/wav"});
}

const DEMO = [
  ["Kampala Midnight Drive","Odoch Collective","suno","v4.5","Afrobeats",18400,2210,2],
  ["Boda Boda Flow","Nile Circuit","udio","v1.5","Amapiano",15100,1890,1],
  ["Rain on Lake Victoria","Pearl Synthetics","elevenlabs","Music v1","R&B",12900,1720,4],
  ["Gulu Sunrise","Acholi Wave","suno","v5","Gospel",9800,1610,3],
  ["Neon Matatu","Circuit Ras","mureka","V7","Dancehall",11200,980,6],
  ["Entebbe Skies","Aerial Mind","lyria","Lyria 2","Cinematic",6400,840,5],
  ["Rolex at 2AM","Street Kitchen AI","riffusion","FUZZ","Hip-Hop",7300,760,8],
  ["Kadongo Dreams","Ssebo Model","suno","v4.5","Kadongo Kamu",5200,690,2],
  ["Bongo Ya Kesho","Dar Tensor","udio","v1.5","Bongo Flava",4800,520,9],
  ["Lo-fi for Coders in Ntinda","Ntinda Nights","stableaudio","2.0","Lo-fi",8800,470,14],
  ["Equator Line","Zero Latitude","musicgen","large","House",3100,310,7],
  ["The Pearl Overture","AIVA Orchestra UG","aiva","v3","Cinematic",2600,290,12],
  ["Victory Riddim","Rasta Weights","boomy","","Reggae",2300,240,10],
  ["Jinja Rapids","White Nile Audio","soundraw","","EDM",1900,180,11],
  ["Ugandan Gold","Golden Prompt","suno","v5","Pop",1200,240,1],
  ["Mbale Morning","Elgon Echo","beatoven","","Lo-fi",900,90,13]
].map(([title,artist,source,model,genre,plays,likes,days], i) => ({
  id:"demo"+(i+1), demo:true, user_id:"demo", username:"odoch", title, artist, source, model, genre,
  ai_level:["full","lyrics","hybrid","full"][i%4], prompt:`${genre.toLowerCase()} track, warm, ${["uplifting","late night","dreamy","energetic"][i%4]}, East African flavour`,
  lyrics:"", paid_plan:i % 3 !== 2, plays, likes, duration:24, created_at:new Date(Date.now() - days*864e5 - i*3.6e6).toISOString(), cover_url:""
}));

/* ---------- Local (demo) backend ---------- */
const idb = (() => {
  let dbp;
  const open = () => dbp ||= new Promise((res, rej) => { const q = indexedDB.open("odoch", 1); q.onupgradeneeded = () => q.result.createObjectStore("audio"); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction("audio", mode), r = fn(t.objectStore("audio")); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); };
  return { put:(k,v) => tx("readwrite", s => s.put(v,k)), get:k => tx("readonly", s => s.get(k)), del:k => tx("readwrite", s => s.delete(k)) };
})();
async function sha(s){ try { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,"0")).join(""); } catch { return "x"+hashStr(s); } }

const Local = {
  user:null,
  async init(){
    const name = store.get("odoch_session", null), users = store.get("odoch_users", {});
    this.user = name && users[name] ? {id:users[name].id, username:name} : null;
  },
  async signUp(username, email, password){
    const users = store.get("odoch_users", {});
    if (users[username.toLowerCase()] || Object.keys(users).some(k => k === username.toLowerCase())) throw new Error("That username is taken.");
    if (Object.values(users).some(u => u.email === email)) throw new Error("An account with that email already exists. Log in instead.");
    const u = {id:uid(), username, email, hash:await sha(email+":"+password), created:new Date().toISOString()};
    users[username.toLowerCase()] = u; store.set("odoch_users", users); store.set("odoch_session", username.toLowerCase());
    this.user = {id:u.id, username}; return {ok:true};
  },
  async google(){ throw new Error("Google sign-in switches on when the site's database (Supabase) is connected. For now, use email."); },
  async signIn(email, password){
    const users = store.get("odoch_users", {}), h = await sha(email+":"+password);
    const e = Object.entries(users).find(([,u]) => u.email === email && u.hash === h);
    if (!e) throw new Error("Wrong email or password.");
    store.set("odoch_session", e[0]); this.user = {id:e[1].id, username:e[1].username};
  },
  async signOut(){ store.set("odoch_session", null); this.user = null; },
  async songs(){
    const mine = store.get("odoch_songs", []), stats = store.get("odoch_demo_stats", {});
    return [...mine, ...DEMO.map(d => ({...d, plays:d.plays + (stats[d.id]?.p||0), likes:d.likes + (stats[d.id]?.l||0)}))];
  },
  async likes(){ return this.user ? store.get("odoch_likes_"+this.user.id, []) : []; },
  async creators(){ const u = Object.values(store.get("odoch_users", {})).sort((a, b) => (a.created || "").localeCompare(b.created || "")); return {total:u.length, first:u.slice(0, 500).map(x => x.username.toLowerCase())}; },
  async weekly(){ const m = new Map(); (await this.songs()).forEach(x => m.set(x.id, Math.round(x.plays * (x.demo ? 0.18 : 1)))); return m; },
  async addSong(meta, audio, cover){
    const id = uid(); let cover_url = "";
    if (cover) cover_url = await resizeImage(cover, 360, "dataurl");
    await idb.put(id, audio);
    const song = {...meta, id, user_id:this.user.id, username:this.user.username, cover_url, plays:0, likes:0, created_at:new Date().toISOString()};
    const all = store.get("odoch_songs", []); all.unshift(song);
    if (!store.set("odoch_songs", all)){ await idb.del(id); throw new Error("Your browser storage is full. Try a smaller cover image."); }
    return song;
  },
  async deleteSong(s){ store.set("odoch_songs", store.get("odoch_songs", []).filter(x => x.id !== s.id)); try { await idb.del(s.id); } catch {} },
  bump(id, key, d){
    if (id.startsWith("demo")){ const st = store.get("odoch_demo_stats", {}); st[id] ||= {p:0,l:0}; st[id][key] += d; store.set("odoch_demo_stats", st); return; }
    const all = store.get("odoch_songs", []), s = all.find(x => x.id === id); if (s){ s[key === "p" ? "plays" : "likes"] += d; store.set("odoch_songs", all); }
  },
  async play(id){ this.bump(id, "p", 1); },
  async track(){},
  async toggleLike(id){
    const k = "odoch_likes_"+this.user.id, l = store.get(k, []), on = !l.includes(id);
    store.set(k, on ? [...l, id] : l.filter(x => x !== id)); this.bump(id, "l", on ? 1 : -1); return on;
  },
  async audioUrl(s){
    if (s.demo) return URL.createObjectURL(synthWav(s.id));
    const b = await idb.get(s.id); if (!b) throw new Error("Audio not found in this browser."); return URL.createObjectURL(b);
  }
};

/* ---------- Supabase (live) backend ---------- */
const Live = {
  sb:null, user:null,
  async init(){
    await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"; s.onload = res; s.onerror = () => rej(new Error("Could not load Supabase")); document.head.appendChild(s); });
    this.sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {auth:{flowType:'pkce', detectSessionInUrl:true, persistSession:true}});
    const { data } = await this.sb.auth.getSession();
    await this.setUser(data.session?.user);
    this.sb.auth.onAuthStateChange((_e, sess) => { this.setUser(sess?.user).then(renderAcct); });
  },
  async setUser(u){
    if (!u){ this.user = null; return; }
    const { data } = await this.sb.from("profiles").select("username").eq("id", u.id).maybeSingle();
    this.user = {id:u.id, username:data?.username || u.user_metadata?.username || "me"};
  },
  async signUp(username, email, password){
    const { data:taken } = await this.sb.from("profiles").select("id").ilike("username", username).maybeSingle();
    if (taken) throw new Error("That username is taken.");
    const { data, error } = await this.sb.auth.signUp({email, password, options:{data:{username}, emailRedirectTo:location.origin + location.pathname}});
    if (error) throw error;
    if (!data.session) return {confirm:true};
    await this.setUser(data.user); return {ok:true};
  },
  async google(){ const { error } = await this.sb.auth.signInWithOAuth({provider:'google', options:{redirectTo:location.origin + location.pathname}}); if (error) throw error; },
  async signIn(email, password){ const { data, error } = await this.sb.auth.signInWithPassword({email, password}); if (error) throw error; await this.setUser(data.user); },
  async signOut(){ await this.sb.auth.signOut(); this.user = null; },
  async songs(){ const { data, error } = await this.sb.from("songs").select("*").order("created_at", {ascending:false}).limit(1000); if (error) throw error; return data; },
  async creators(){ const r = await this.sb.from("profiles").select("username", {count:"exact"}).order("created_at", {ascending:true}).limit(500); return {total:r.count || 0, first:(r.data || []).map(x => x.username.toLowerCase())}; },
  async weekly(){ const { data, error } = await this.sb.rpc("weekly_chart"); if (error) return null; return new Map((data || []).map(r => [r.song_id, Number(r.week_plays)])); },
  async likes(){ if (!this.user) return []; const { data } = await this.sb.from("likes").select("song_id").eq("user_id", this.user.id); return (data||[]).map(r => r.song_id); },
  async addSong(meta, audio, cover){
    const folder = this.user.id, key = uid(), ext = (audio.name.split(".").pop() || "mp3").toLowerCase().replace(/[^a-z0-9]/g,"");
    const ap = `${folder}/${key}.${ext}`;
    let r = await this.sb.storage.from("audio").upload(ap, audio, {contentType:audio.type || "audio/mpeg"}); if (r.error) throw r.error;
    const audio_url = this.sb.storage.from("audio").getPublicUrl(ap).data.publicUrl;
    let cover_url = null, cp = null;
    if (cover){ const blob = await resizeImage(cover, 600, "blob"); cp = `${folder}/${key}.jpg`; r = await this.sb.storage.from("covers").upload(cp, blob, {contentType:"image/jpeg"}); if (!r.error) cover_url = this.sb.storage.from("covers").getPublicUrl(cp).data.publicUrl; }
    const { data, error } = await this.sb.from("songs").insert({...meta, user_id:this.user.id, username:this.user.username, audio_url, audio_path:ap, cover_url, cover_path:cp}).select().single();
    if (error){ await this.sb.storage.from("audio").remove([ap]); throw error; }
    return data;
  },
  async deleteSong(s){
    const { error } = await this.sb.from("songs").delete().eq("id", s.id); if (error) throw error;
    if (s.audio_path) await this.sb.storage.from("audio").remove([s.audio_path]);
    if (s.cover_path) await this.sb.storage.from("covers").remove([s.cover_path]);
  },
  async play(id){ await this.sb.rpc("increment_play", {sid:id}); },
  async track(v){ await this.sb.from("visits").insert(v); },
  async toggleLike(id){
    const { data } = await this.sb.from("likes").select("song_id").eq("user_id", this.user.id).eq("song_id", id).maybeSingle();
    if (data){ await this.sb.from("likes").delete().eq("user_id", this.user.id).eq("song_id", id); return false; }
    const { error } = await this.sb.from("likes").insert({user_id:this.user.id, song_id:id}); if (error) throw error; return true;
  },
  async audioUrl(s){ return s.audio_url; }
};

const DB = LIVE ? Live : Local;

function resizeImage(file, size, as){
  return new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { const c = document.createElement("canvas"); c.width = c.height = size; const x = c.getContext("2d"), m = Math.min(img.width, img.height);
      x.drawImage(img, (img.width-m)/2, (img.height-m)/2, m, m, 0, 0, size, size); URL.revokeObjectURL(u);
      as === "blob" ? c.toBlob(b => res(b), "image/jpeg", .85) : res(c.toDataURL("image/jpeg", .8)); };
    img.onerror = () => rej(new Error("That cover image could not be read."));
    img.src = u;
  });
}
const audioDuration = file => new Promise(res => { const a = new Audio(), u = URL.createObjectURL(file); a.preload = "metadata"; a.onloadedmetadata = () => { res(isFinite(a.duration) ? a.duration : 0); URL.revokeObjectURL(u); }; a.onerror = () => res(0); a.src = u; });

/* ---------- State ---------- */
const S = { songs:[], liked:new Set(), query:"", chartTab:"hot", chartSrc:"all", chartGenre:"all", weekly:null, creators:{total:0, first:[]}, queue:[], qi:-1, current:null, counted:new Set() };
const byId = id => S.songs.find(s => s.id === id);
async function refresh(){ try { S.songs = await DB.songs(); } catch (e) { S.songs = []; toast("Could not load songs: " + e.message); } S.liked = new Set(await DB.likes().catch(() => [])); S.weekly = await DB.weekly().catch(() => null); S.creators = await DB.creators().catch(() => ({total:0, first:[]})); }
function ranked(list, tab = "hot"){
  const a = [...list];
  if (tab === "hot") a.sort((x,y) => hot(y) - hot(x));
  else if (tab === "top") a.sort((x,y) => y.plays - x.plays);
  else if (tab === "liked") a.sort((x,y) => y.likes - x.likes);
  else if (tab === "week") a.sort((x,y) => wk(y) - wk(x) || hot(y) - hot(x));
  else a.sort((x,y) => new Date(y.created_at) - new Date(x.created_at));
  return a;
}
const wk = s => (S.weekly && S.weekly.get(s.id)) || 0;
const founderNo = u => { const i = S.creators.first.indexOf(String(u || "").toLowerCase()); return i < 0 ? 0 : i + 1; };
const spotsLeft = () => Math.max(0, 500 - S.creators.total);
const srcTag = s => { const o = SRC[s.source] || SRC.other, nm = s.source === "other" && s.source_other ? s.source_other : o.name; return `<a class="tag" href="#source-${o.id}"><i style="background:${o.c}"></i>${esc(nm)}${s.model ? " · " + esc(s.model) : ""}</a>`; };

/* ---------- Rendering ---------- */
const view = () => $("#view");
const card = (s, list) => `<article class="card"><div class="cv"><img src="${coverOf(s)}" alt="" loading="lazy"><button class="play" data-play="${esc(s.id)}" data-list="${list}" aria-label="Play ${esc(s.title)}">${S.current?.id === s.id && !audio.paused ? "❚❚" : "▶"}</button></div>
  <h3><a href="#song-${esc(s.id)}">${esc(s.title)}</a></h3><p class="by">${esc(s.artist)}</p>${srcTag(s)}</article>`;
const chartRows = (list, key, metric) => list.length ? `<ol class="chart">${list.map((s,i) => `<li class="${S.current?.id === s.id ? "playing" : ""}"><span class="n">${i+1}</span><img src="${coverOf(s)}" alt="" loading="lazy">
  <span class="t"><a href="#song-${esc(s.id)}">${esc(s.title)}</a><small>${esc(s.artist)} · ${esc(s.genre || "")}${s.demo ? " · demo" : ""}</small></span>
  <span class="src">${srcTag(s)}</span><span class="num">${metric === "week" ? `<b>${fmtN(wk(s))}</b> this week<br>${fmtN(s.plays)} all time` : `<b>${fmtN(s.plays)}</b> plays<br>${fmtN(s.likes)} likes`}</span>
  <button class="rb" data-play="${esc(s.id)}" data-list="${key}" aria-label="Play ${esc(s.title)}">${S.current?.id === s.id && !audio.paused ? "❚❚" : "▶"}</button></li>`).join("")}</ol>` : `<p class="empty">No songs here yet. <a href="#upload">Be the first to upload one.</a></p>`;
const lists = {};

function renderHome(){
  const top = ranked(S.songs, "hot"), fresh = ranked(S.songs, "new").slice(0, 10), t3 = top.slice(0,3);
  const creators = new Set(S.songs.map(s => s.user_id)).size, plays = S.songs.reduce((a,s) => a + s.plays, 0);
  const counts = SOURCES.map(o => ({...o, n:S.songs.filter(s => s.source === o.id).length})).filter(o => o.n).sort((a,b) => b.n - a.n).slice(0,6);
  lists.home = top.slice(0,10); lists.fresh = fresh; lists.hero = t3;
  view().innerHTML = `
  <section class="band hero"><div class="wrap">
    <div>
      <img class="hero-logo" src="img/logo.webp" alt="Odoch AI Music Rankings" width="1000" height="669">
      <h1>The charts for <span>AI‑made</span> music</h1>
      <p class="lead">Made a banger with Suno, Udio, ElevenLabs or any other AI tool? Upload it in seconds, tag the tool you used, and get heard, ranked and paid as listeners push it up the Odoch charts.</p>
      <div class="ctas"><a class="btn dark" href="#upload">Upload your AI song</a><a class="btn ghost" href="#charts">See the charts</a></div>
      <div class="stats"><span><b>${fmtN(S.songs.length)}</b>songs ranked</span><span><b>${fmtN(plays)}</b>plays</span><span><b>${SOURCES.length - 1}+</b>AI tools tracked</span><span><b>${fmtN(creators)}</b>creators</span></div>
    </div>
    <div class="hero-side">
      ${t3[0] ? `<button class="now1" data-play="${esc(t3[0].id)}" data-list="hero"><img src="${coverOf(t3[0])}" alt=""><span><small>Number 1 right now</small><b>${esc(t3[0].title)} · ${esc(t3[0].artist)}</b></span><i aria-hidden="true">▶</i></button>` : ""}
    </div>
  </div></section>
  <section class="band"><div class="wrap">
    <div class="row-head"><h2>Hot right now</h2><a href="#charts">Full chart →</a></div>
    ${chartRows(lists.home, "home")}
  </div></section>
  <section class="band" style="background:var(--bg2)"><div class="wrap">
    <div class="row-head"><h2>New releases</h2><a href="#charts" data-tab="new">See all new →</a></div>
    ${fresh.length ? `<div class="grid">${fresh.map(s => card(s, "fresh")).join("")}</div>` : `<p class="empty">New songs appear here the moment they are uploaded. <a href="#upload">Upload the first one.</a></p>`}
  </div></section>
  <section class="band promo"><div class="wrap promo-g">
    <img src="img/creator.webp" alt="A creator smiling at a laptop showing an orange sound wave" loading="lazy" width="1468" height="706">
    <div>
      <h2>Your AI song could be the next #1</h2>
      <p>Thousands of great AI songs sit forgotten in download folders. Give yours a stage.</p>
      <ol class="steps"><li><span><b>Make it</b> with Suno, Udio, ElevenLabs or any AI tool.</span></li><li><span><b>Upload it</b> in under a minute and tag the tool you used.</span></li><li><span><b>Share it</b> and climb the Odoch charts as people listen and like.</span></li></ol>
      <div class="actions"><a class="btn hot" href="#upload">Upload your AI song</a><a class="btn ghost promo-ghost" href="#pro">See creator plans</a></div>
      <p class="fine" style="text-align:left;color:#b5aa9e;margin-top:14px">Founding Creators: the first 500 creators get Creator Pro free for 6 months. <b style="color:#f6f1ea">${spotsLeft()} spots left.</b></p>
    </div>
  </div></section>
  <section class="band"><div class="wrap">
    <div class="row-head"><h2>Charts by AI tool</h2><a href="#sources">All AI sources →</a></div>
    ${counts.length ? `<div class="srcs">${counts.map(srcCard).join("")}</div>` : `<p class="empty">Each AI tool gets its own chart as songs arrive. <a href="#sources">See all 15 tools.</a></p>`}
  </div></section>`;
}
const srcCard = o => `<a class="src-card" href="#source-${o.id}" style="--c:${o.c}"><b>${esc(o.name)}</b><small>${esc(o.note)}</small><span class="cnt">${o.n} song${o.n === 1 ? "" : "s"}</span></a>`;

function renderCharts(srcId){
  const fixed = srcId && SRC[srcId];
  let list = S.songs;
  const src = fixed ? srcId : S.chartSrc;
  if (src !== "all") list = list.filter(s => s.source === src);
  if (S.chartGenre !== "all") list = list.filter(s => s.genre === S.chartGenre);
  list = ranked(list, S.chartTab).slice(0, 100); lists.chart = list;
  const o = fixed && SRC[srcId];
  view().innerHTML = `<section class="banner" style="--img:url('img/crowd.webp')"><div class="wrap">
    ${o ? `<div class="row-head"><div><h1>${esc(o.name)} chart</h1><p style="margin:0">${esc(o.note)}. Every song here was made with ${esc(o.name)}.${o.url ? ` <a href="${o.url}" rel="noopener" target="_blank">Visit ${esc(o.name)} ↗</a>` : ""}</p></div><a class="btn hot" href="#upload">Upload a ${esc(o.name)} song</a></div>`
      : `<h1>Odoch Top 100</h1><p>Ranked by plays and likes from logged-in listeners. <b>This week</b> is the Odoch Weekly Top 10, counted over the last 7 days.</p>`}
  </div></section>
  <section class="band"><div class="wrap">
    <div class="filters">
      <div class="seg" role="tablist">${[["hot","Hot"],["week","This week"],["top","Most played"],["liked","Most liked"],["new","Newest"]].map(([k,l]) => `<button data-ctab="${k}" class="${S.chartTab === k ? "on" : ""}">${l}</button>`).join("")}</div>
      ${fixed ? "" : `<select id="fSrc" aria-label="AI source"><option value="all">All AI tools</option>${SOURCES.map(s => `<option value="${s.id}" ${S.chartSrc === s.id ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select>`}
      <select id="fGenre" aria-label="Genre"><option value="all">All genres</option>${GENRES.map(g => `<option ${S.chartGenre === g ? "selected" : ""}>${esc(g)}</option>`).join("")}</select>
      ${list.length ? `<button class="btn" data-playall="chart">▶ Play all</button>` : ""}
    </div>
    ${S.chartTab === "week" && !S.weekly ? `<p class="fine" style="text-align:left">Weekly counts switch on once the site owner runs <code>supabase/weekly-chart.sql</code>. Until then this list follows the Hot chart.</p>` : ""}
    ${chartRows(list, "chart", S.chartTab === "week" ? "week" : "")}
  </div></section>`;
}

function renderSources(){
  view().innerHTML = `<section class="banner" style="--img:url('img/studio-hands.webp')"><div class="wrap">
    <h1>AI sources</h1><p>Every song on Odoch is labelled with the AI tool that made it, so listeners always know what they're hearing. Pick a tool to see its own chart.</p>
  </div></section>
  <section class="band"><div class="wrap">
    ${scoreboard()}
    <h2 style="margin-top:40px">Every AI tool's chart</h2>
    <div class="srcs">${SOURCES.map(o => srcCard({...o, n:S.songs.filter(s => s.source === o.id).length})).join("")}</div>
  </div></section>`;
}
function scoreboard(){
  const rowsB = SOURCES.map(o => { const l = S.songs.filter(s => s.source === o.id); return {...o, n:l.length, plays:l.reduce((a, s) => a + s.plays, 0), likes:l.reduce((a, s) => a + s.likes, 0)}; }).filter(r => r.n).sort((a, b) => b.plays - a.plays);
  const total = rowsB.reduce((a, r) => a + r.plays, 0) || 1;
  if (!rowsB.length) return `<h2 style="margin:0">AI tool scoreboard</h2><p class="empty">The scoreboard fills in as songs are played. <a href="#upload">Upload a song</a> to put your AI tool on the board.</p>`;
  return `<div class="row-head"><div><h2 style="margin:0">AI tool scoreboard</h2><p style="color:var(--mute);margin:4px 0 0">Which AI tools make the songs people actually listen to, by share of all plays on Odoch.</p></div></div>
  <ol class="board">${rowsB.map((r, i) => `<li><span class="n">${i + 1}</span><a href="#source-${r.id}"><i style="background:${r.c}"></i>${esc(r.name)}</a><span class="barw"><span class="bar" style="width:${(r.plays / total * 100).toFixed(1)}%;background:${r.c}"></span></span><span class="num"><b>${(r.plays / total * 100).toFixed(1)}%</b> of plays<br>${r.n} song${r.n === 1 ? "" : "s"} · ${fmtN(r.likes)} likes</span></li>`).join("")}</ol>`;
}

const SITE_BASE = location.origin + location.pathname.replace(/[^/]*$/, "");
// The tag says which share button a visitor came through ("Came from" in the owner's report).
const songUrl = (s, tag) => s.demo ? SITE_BASE + "#song-" + s.id : SITE_BASE + "s/" + s.id + ".html" + (tag ? "?ref=" + tag : "");
const shareText = (s, short) => short ? `Listen to "${s.title}" by ${s.artist}, made with ${(SRC[s.source] || SRC.other).name}, on the Odoch AI Music charts` : `Listen to "${s.title}" by ${s.artist} on Odoch, the charts for AI-made music. Play it so it climbs the chart: ${songUrl(s, "shared-whatsapp")}`;
function renderSong(id){
  const s = byId(id);
  if (!s){ view().innerHTML = `<section class="band"><div class="wrap"><p class="empty">Song not found. <a href="#charts">Back to the charts</a></p></div></section>`; return; }
  const rank = ranked(S.songs, "hot").findIndex(x => x.id === id) + 1, srcRank = ranked(S.songs.filter(x => x.source === s.source), "hot").findIndex(x => x.id === id) + 1;
  const mine = DB.user && DB.user.id === s.user_id && !s.demo;
  lists.single = [s];
  view().innerHTML = `<section class="band"><div class="wrap song">
    <div class="art"><img src="${coverOf(s)}" alt="Cover of ${esc(s.title)}"></div>
    <div>
      <h1>${esc(s.title)}</h1>
      <p style="font-size:18px;margin:0">by <b>${esc(s.artist)}</b> · uploaded by <a href="#u-${esc(s.username)}">@${esc(s.username)}</a> · ${ago(s.created_at)}</p>
      <div class="meta">${srcTag(s)}${s.genre ? `<span class="tag">${esc(s.genre)}</span>` : ""}${s.ai_level ? `<span class="tag">${esc(LEVELS[s.ai_level] || s.ai_level)}</span>` : ""}${s.paid_plan ? `<span class="tag ok" title="Made on a paid plan of the AI tool">✓ Commercially cleared</span>` : `<span class="tag" title="Free-plan songs can be streamed but not sold or licensed">Free-plan song</span>`}${s.demo ? `<span class="tag demo">Demo song with sample audio</span>` : ""}</div>
      <div class="actions">
        <button class="btn hot" data-play="${esc(s.id)}" data-list="single">▶ Play</button>
        <button class="btn ${S.liked.has(s.id) ? "like on" : ""}" data-like="${esc(s.id)}">♥ ${S.liked.has(s.id) ? "Liked" : "Like"}</button>
        <button class="btn" data-share="${esc(s.id)}">Copy link</button>
        <a class="btn" href="https://wa.me/?text=${encodeURIComponent(shareText(s))}" target="_blank" rel="noopener">WhatsApp</a>
        <a class="btn" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText(s, true))}&url=${encodeURIComponent(songUrl(s, "shared-x"))}" target="_blank" rel="noopener">Post on X</a>
        ${s.paid_plan ? `<a class="btn ghost" href="#partners">License this song</a>` : ""}
        ${mine ? `<button class="btn ghost" data-del="${esc(s.id)}">Delete</button>` : ""}
      </div>
      <div class="facts"><div><b>#${rank}</b><small>Odoch Hot chart</small></div><div><b>#${srcRank}</b><small>on ${esc((SRC[s.source]||SRC.other).name)}</small></div><div><b>${fmtN(s.plays)}</b><small>plays</small></div><div><b>${fmtN(s.likes)}</b><small>likes</small></div></div>
      ${s.prompt ? `<h3>Prompt used</h3><div class="box">${esc(s.prompt)}</div>` : ""}
      ${s.lyrics ? `<h3>Lyrics</h3><div class="box">${esc(s.lyrics)}</div>` : ""}
      ${CONTACT && !s.demo ? `<p class="fine" style="text-align:left;margin-top:24px">Is this your song, a cloned voice, or against our rules? <a href="mailto:${esc(CONTACT)}?subject=${encodeURIComponent("Report song: " + s.title)}&body=${encodeURIComponent("Song link: " + songUrl(s) + "\n\nWhat is wrong:\n")}">Report it</a>.</p>` : ""}
    </div>
  </div></section>`;
}

function renderUser(name){
  const own = name === "me";
  if (own && !DB.user){ openAuth("login"); location.hash = "#home"; return; }
  const uname = own ? DB.user.username : name;
  const list = ranked(S.songs.filter(s => s.username?.toLowerCase() === uname.toLowerCase()), "new"); lists.user = list;
  const plays = list.reduce((a,s) => a + s.plays, 0), likes = list.reduce((a,s) => a + s.likes, 0);
  const isMe = DB.user && DB.user.username.toLowerCase() === uname.toLowerCase();
  view().innerHTML = `<section class="band"><div class="wrap">
    <div class="uhead"><span class="avatar">${esc(uname[0]?.toUpperCase())}</span><div><h1 style="margin:0">@${esc(uname)}</h1>${founderNo(uname) ? `<span class="tag founder">★ Founding Creator #${founderNo(uname)}</span>` : ""}<p style="margin:0;color:var(--mute)">${list.length} song${list.length === 1 ? "" : "s"} · ${fmtN(plays)} plays · ${fmtN(likes)} likes</p></div>
    ${isMe ? `<a class="btn hot" href="#upload" style="margin-left:auto">Upload a song</a><button class="btn ghost" id="logout">Log out</button>` : ""}</div>
    ${list.length ? `<div class="grid">${list.map(s => card(s, "user")).join("")}</div>` : `<p class="empty">${isMe ? `You haven't uploaded anything yet. <a href="#upload">Upload your first AI song.</a>` : "No songs yet."}</p>`}
    ${isMe && founderNo(uname) ? `<div class="notice" style="margin-top:24px"><b>You're Founding Creator #${founderNo(uname)} of 500.</b> You'll get Creator Pro free for 6 months when it launches.</div>` : ""}
    ${isMe && S.liked.size ? `<h2 style="margin-top:40px">Songs you liked</h2><div class="grid">${(lists.likedL = S.songs.filter(s => S.liked.has(s.id))).map(s => card(s, "likedL")).join("")}</div>` : ""}
    ${isMe && CONTACT ? `<p class="fine" style="text-align:left;margin-top:40px">Want your account and data deleted? <a href="mailto:${esc(CONTACT)}?subject=${encodeURIComponent("Delete my Odoch account: @" + uname)}">Request deletion</a>. See our <a href="privacy.html">privacy policy</a>.</p>` : ""}
  </div></section>`;
}

function renderSearch(){
  const q = S.query.toLowerCase().trim();
  const list = !q ? [] : ranked(S.songs.filter(s => [s.title, s.artist, s.username, s.genre, (SRC[s.source]||{}).name, s.source_other, s.prompt].join(" ").toLowerCase().includes(q)), "hot");
  lists.search = list;
  view().innerHTML = `<section class="band"><div class="wrap"><h1>Results for “${esc(S.query)}”</h1>${list.length ? chartRows(list, "search") : `<p class="empty">Nothing matched. Try a genre, an artist or an AI tool like “Suno”.</p>`}</div></section>`;
}

function renderUpload(){
  if (!DB.user){
    view().innerHTML = `<section class="band"><div class="wrap formcard gate"><img src="img/join.webp" alt="A smiling woman with headphones listening on her phone" width="1356" height="554"><h1>Upload your AI song</h1><p>Create a free account first. It takes about 10 seconds.</p><div class="actions" style="justify-content:center"><button class="btn hot" data-auth-open="signup">Create account</button><button class="btn" data-auth-open="login">Log in</button></div></div></section>`;
    return;
  }
  view().innerHTML = `<section class="band"><div class="wrap"><form class="formcard" id="upForm" novalidate>
    <h1>Upload your AI song</h1>
    <p style="color:var(--mute);margin-top:0">Fields marked * are required. The AI tool you pick is shown on your song everywhere it appears.</p>
    <div class="legend">1. Which AI made it? *</div>
    <div class="chips" id="srcChips">${SOURCES.map(o => `<button type="button" class="chip" data-src="${o.id}"><i style="background:${o.c}"></i>${esc(o.name)}</button>`).join("")}</div>
    <p class="hint" id="udioHint" hidden>Udio has switched off downloads, and its songs are meant to stay inside Udio's own app. Only upload a Udio song if Udio's terms let you share it outside Udio.</p>
    <div class="two" style="margin-top:12px">
      <label class="f" id="otherWrap" hidden>Name of the AI tool *<input name="source_other" maxlength="40" placeholder="e.g. Tad AI"></label>
      <label class="f">Model or version<input name="model" maxlength="30" placeholder="e.g. v4.5, v5, Lyria 2"><small>Optional, but it helps listeners compare.</small></label>
    </div>
    <div class="legend">2. The track</div>
    <label class="drop" id="audioDrop">Choose or drop your audio file *<small>MP3, WAV, M4A, OGG or FLAC, up to ${MAX_MB} MB</small><input type="file" name="audio" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac"></label>
    <div class="two" style="margin-top:16px">
      <label class="f">Song title *<input name="title" maxlength="120" required></label>
      <label class="f">Artist name *<input name="artist" maxlength="60" value="${esc(DB.user.username)}"></label>
      <label class="f">Genre *<select name="genre"><option value="">Choose a genre</option>${GENRES.map(g => `<option>${esc(g)}</option>`).join("")}</select></label>
      <label class="f">How was it made? *<select name="ai_level">${Object.entries(LEVELS).map(([k,v]) => `<option value="${k}">${esc(v)}</option>`).join("")}</select></label>
    </div>
    <label class="drop" id="coverDrop">Cover image<small>Square works best. If you skip it, we'll make one for you.</small><input type="file" name="cover" accept="image/*"></label>
    <div class="legend">3. Behind the song (optional)</div>
    <label class="f">Prompt you used<textarea name="prompt" maxlength="1000" placeholder="e.g. upbeat afrobeats, female vocals, talking drums, love song about Kampala nights"></textarea><small>Sharing your prompt helps other creators learn and builds trust with listeners.</small></label>
    <label class="f">Lyrics<textarea name="lyrics" maxlength="5000"></textarea></label>
    <div class="legend">4. Rights *</div>
    <p class="f" style="margin:0 0 8px">Was this song made on a <b>paid plan</b> of the AI tool?</p>
    <div class="radios">
      <label class="radio"><input type="radio" name="paid_plan" value="yes"> <span><b>Yes, on a paid plan</b><small>You hold commercial rights, so the song can earn money on Odoch (licensing, challenge prizes, and later tips).</small></span></label>
      <label class="radio"><input type="radio" name="paid_plan" value="no"> <span><b>No, a free plan, or I'm not sure</b><small>The song is streamed and ranked like any other, but it can't be sold or licensed.</small></span></label>
    </div>
    <label class="check"><input type="checkbox" name="rights"> <span>I made this song with the AI tool I selected, and I have the right to share it publicly under that tool's terms (some free plans don't allow this). It doesn't copy another artist's voice or song without permission. I agree to the <a href="terms.html" target="_blank">terms of service</a>.</span></label>
    <p class="err" id="upErr" role="alert"></p>
    <button class="btn hot wide" id="upBtn">Publish to the charts</button>
  </form></div></section>`;
  const f = $("#upForm"); let srcSel = "";
  f.querySelectorAll("[data-src]").forEach(b => b.onclick = () => { srcSel = b.dataset.src; f.querySelectorAll("[data-src]").forEach(x => x.classList.toggle("on", x === b)); $("#otherWrap").hidden = srcSel !== "other"; $("#udioHint").hidden = srcSel !== "udio"; });
  const wire = (id, nm) => { const d = $(id), inp = d.querySelector("input"); const show = () => { const fl = inp.files[0]; d.classList.toggle("has", !!fl); d.firstChild.textContent = fl ? `✓ ${fl.name} (${(fl.size/1048576).toFixed(1)} MB) ` : d.dataset.lbl; };
    d.dataset.lbl = d.firstChild.textContent; inp.onchange = show;
    d.ondragover = e => { e.preventDefault(); }; d.ondrop = e => { e.preventDefault(); if (e.dataTransfer.files.length){ inp.files = e.dataTransfer.files; show(); } }; void nm; };
  wire("#audioDrop", "audio"); wire("#coverDrop", "cover");
  f.onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(f), err = $("#upErr"), btn = $("#upBtn"), audioF = f.audio.files[0], coverF = f.cover.files[0];
    const v = k => String(fd.get(k) || "").trim();
    const fail = m => { err.textContent = m; };
    if (!srcSel) return fail("Pick the AI tool you used.");
    if (srcSel === "other" && !v("source_other")) return fail("Type the name of the AI tool you used.");
    if (!audioF) return fail("Add your audio file.");
    if (!/^audio\//.test(audioF.type) && !/\.(mp3|wav|m4a|ogg|flac|aac)$/i.test(audioF.name)) return fail("That file doesn't look like audio.");
    if (audioF.size > MAX_MB * 1048576) return fail(`Audio must be ${MAX_MB} MB or smaller.`);
    if (!v("title")) return fail("Give your song a title.");
    if (!v("artist")) return fail("Add an artist name.");
    if (!v("genre")) return fail("Choose a genre.");
    if (!fd.get("paid_plan")) return fail("Tell us whether the song was made on a paid plan.");
    if (!f.rights.checked) return fail("Please confirm you have the right to share this song.");
    err.textContent = ""; btn.disabled = true; btn.textContent = "Uploading…";
    try {
      const duration = await audioDuration(audioF);
      const song = await DB.addSong({title:v("title"), artist:v("artist"), source:srcSel, source_other:srcSel === "other" ? v("source_other") : null, model:v("model") || null, genre:v("genre"), ai_level:v("ai_level"), prompt:v("prompt") || null, lyrics:v("lyrics") || null, paid_plan:fd.get("paid_plan") === "yes", duration}, audioF, coverF);
      notify("upload", {song:songName(song)}); await refresh(); toast("Your song is live on the charts!"); location.hash = "#song-" + song.id;
    } catch (ex) { fail(ex.message || "Upload failed. Please try again."); btn.disabled = false; btn.textContent = "Publish to the charts"; }
  };
}

const contactBlock = what => CONTACT
  ? `<p>Email <a href="mailto:${esc(CONTACT)}?subject=${encodeURIComponent(what)}">${esc(CONTACT)}</a> with the subject “${esc(what)}”.</p>`
  : `<p class="muted">Contact details are coming soon. In the meantime, create an account so we can reach you.</p>`;

function renderPricing(){
  view().innerHTML = `<section class="band"><div class="wrap">
    <h1>Creator plans</h1>
    <p class="sub">Listening is always free. Creators choose how far they want to go.</p>
    <div class="notice"><b>Payments are launching soon.</b> Founding Creators, the first 500 creators to sign up, will get Creator Pro free for 6 months. <b>${spotsLeft()} of 500 spots left.</b> Create an account now to claim a place.</div>
    <div class="plans">
      <div class="plan"><h3>Free</h3><div class="price">UGX 0</div><ul><li>3 uploads a month</li><li>Listed on every chart</li><li>Basic play counts</li><li>Your own creator profile</li></ul>${DB.user ? `<a class="btn wide" href="#upload">Upload a song</a>` : `<button class="btn wide" data-auth-open="signup">Create a free account</button>`}</div>
      <div class="plan best"><span class="flag">Most popular</span><h3>Creator Pro</h3><div class="price">UGX 10,000<small> a month · MTN MoMo or Airtel Money</small></div><div class="alt">US$4.99 a month or US$49 a year by card, worldwide</div><ul><li>Unlimited uploads</li><li>Full analytics: who listens, where and for how long</li><li>Verified creator badge and custom profile</li><li>Entry to paid brand challenges</li><li>Sell licences to your paid-plan songs</li></ul><button class="btn hot wide" data-auth-open="signup">Become a Founding Creator</button></div>
      <div class="plan"><h3>Boost</h3><div class="price">UGX 5,000 to 70,000<small> per campaign</small></div><div class="alt">US$2 to US$20 by card</div><ul><li>Your song in Promoted slots on Home and genre pages</li><li>Runs for 1 to 7 days</li><li>A results report at the end</li><li>Always labelled Promoted</li></ul><button class="btn wide" disabled>Coming soon</button></div>
    </div>
    <div class="rule-box"><b>Our one rule: money never buys chart position.</b> Boosts buy promoted placement that is always labelled. The charts themselves come only from real listening and likes, so a number 1 on Odoch means something.</div>
  </div></section>`;
}

function renderChallenges(){
  view().innerHTML = `<section class="banner" style="--img:url('img/crowd.webp')"><div class="wrap">
    <h1>Challenges</h1><p>Themed contests where creators compete, fans vote, and the best song wins. Brands run challenges to find their next jingle or campaign anthem.</p>
  </div></section>
  <section class="band"><div class="wrap">
    <ol class="steps light"><li><span><b>A brief is announced,</b> for example “an anthem for Kampala”, with the rules and the reward.</span></li><li><span><b>Creators make and upload songs</b> with any AI tool, tagged to the challenge.</span></li><li><span><b>Fans listen and vote</b> on Odoch, and the leaderboard updates live.</span></li><li><span><b>The winner is announced,</b> and the song is featured, played and rewarded.</span></li></ol>
    <div class="ch-card"><div><span class="tag">Coming soon</span><h2>Kampala Anthem</h2><p>Odoch's first challenge: the song that sounds most like Kampala, in any genre and made with any AI tool. The date, rules and reward will be announced here.</p></div>${DB.user ? `<a class="btn hot" href="#upload">Get a song ready</a>` : `<button class="btn hot" data-auth-open="signup">Sign up to take part</button>`}</div>
    <p style="margin-top:12px">Only songs marked “Commercially cleared” can win cash prizes or be used by a sponsoring brand.</p>
    <h2 style="margin-top:36px">Run a challenge for your brand</h2>
    <p>Get original songs made for your brand by Africa's AI music creators, with fan voting that builds buzz along the way. <a href="#partners">See partner options</a>.</p>
  </div></section>`;
}

function renderPartners(){
  view().innerHTML = `<section class="band"><div class="wrap">
    <h1>Work with Odoch</h1>
    <p class="sub">Odoch is the neutral chart for AI-made music, built in Kampala for creators everywhere.</p>
    <div class="plans four">
      <div class="plan"><h3>Brands</h3><p>Run a challenge: creators compete to make your jingle or campaign anthem, and fans vote.</p><div class="alt">From US$3,000 per challenge</div></div>
      <div class="plan"><h3>Businesses and media</h3><p>License commercially cleared AI songs for ads, videos, radio and podcasts. Creators keep 75% of every sale.</p><div class="alt">Licensing marketplace beta: 2027</div></div>
      <div class="plan"><h3>AI music companies</h3><p>The Odoch AI Music Index tracks which tools, genres and prompts are winning with real listeners.</p><div class="alt">Reports and API: 2028</div></div>
      <div class="plan"><h3>Investors</h3><p>Odoch is raising a pre-seed round to grow from Kampala across Africa and worldwide. A business plan is available on request.</p><div class="alt">Pre-seed round open</div></div>
    </div>
    <h2 style="margin-top:36px">Get in touch</h2>
    ${contactBlock("Partnership enquiry")}
  </div></section>`;
}

function renderAbout(){
  view().innerHTML = `<section class="banner tall" style="--img:url('img/party.webp')"><div class="wrap"><h1>A home for the new AI music scene</h1></div></section>
  <section class="band"><div class="wrap prose">
    <p>Millions of songs are now being made with AI tools every day, and most of them end up buried in a downloads folder. Odoch AI Music Rankings gives them a stage: one place to upload, listen, and see which AI-made songs people actually love.</p>
    <h2>How the charts work</h2>
    <ul>
      <li><b>Hot</b> mixes plays and likes (a like counts as five plays) and gently favours newer songs, so fresh tracks can break through.</li>
      <li><b>Most played</b> and <b>Most liked</b> are all-time totals.</li>
      <li>A play counts after 10 seconds of listening, only from logged-in listeners, and once per song per listener per day. This keeps bots and repeat-clicking off the charts.</li>
      <li><b>Money never buys chart position.</b> When creators pay to promote a song, it appears only in slots clearly labelled Promoted, never higher in the charts.</li>
      <li>Every AI tool has its own chart, so Suno songs, Udio songs and the rest each get their own leaderboard.</li>
    </ul>
    <h2>The transparency rule</h2>
    <p>Every upload must say which AI tool made it, the model version if known, and how much a human was involved. Sharing the prompt is optional but encouraged. Listeners deserve to know what they're hearing, and creators deserve credit for the craft of prompting, writing and editing.</p>
    <h2>Upload rules</h2>
    <ul>
      <li>Only upload songs you made, and that your AI tool's plan lets you share publicly.</li>
      <li>Say honestly whether a song was made on a paid plan. Only paid-plan songs, marked "Commercially cleared", can earn money on Odoch.</li>
      <li>No cloning of real artists' voices, and no re-uploads of other people's songs.</li>
      <li>No hateful, sexual or violent content.</li>
    </ul>
    <p>${LIVE ? "Accounts and songs are shared with everyone who visits." : "<b>This site is in demo mode:</b> accounts and uploads stay in your own browser until the site owner connects the shared database."}</p>
    <p><a class="btn hot" href="#upload">Upload your AI song</a></p>
  </div></section>`;
}

/* ---------- Account UI ---------- */
function renderAcct(){
  $("#acct").innerHTML = DB.user
    ? `<a class="btn hot" href="#upload">Upload</a><a class="avatar" href="#me" title="@${esc(DB.user.username)}">${esc(DB.user.username[0].toUpperCase())}</a>`
    : `<button class="btn ghost" data-auth-open="login">Log in</button><button class="btn hot" data-auth-open="signup">Sign up</button>`;
}
let authMode = "signup";
function openAuth(mode){ authMode = mode; setAuthMode(); $("#authModal").hidden = false; setTimeout(() => $("#authForm").querySelector(mode === "signup" ? "[name=username]" : "[name=email]").focus(), 30); }
function setAuthMode(){
  document.querySelectorAll("[data-auth]").forEach(b => b.classList.toggle("on", b.dataset.auth === authMode));
  document.querySelectorAll("#authForm [data-only]").forEach(el => el.hidden = el.dataset.only !== authMode);
  $("#authTitle").textContent = authMode === "signup" ? "Join Odoch" : "Welcome back";
  $("#authBtn").textContent = authMode === "signup" ? "Create account" : "Log in";
  $("#authErr").textContent = "";
  $("#authForm [name=password]").autocomplete = authMode === "signup" ? "new-password" : "current-password";
}
$("#googleBtn").onclick = async () => {
  const btn = $("#googleBtn"), err = $("#authErr"); err.textContent = ""; btn.disabled = true;
  try { await DB.google(); } catch (ex) { err.textContent = ex.message || "Google sign-in failed. Please try again."; btn.disabled = false; }
};
$("#authForm").onsubmit = async e => {
  e.preventDefault(); const f = e.target, err = $("#authErr"), btn = $("#authBtn");
  const username = f.username.value.trim(), email = f.email.value.trim().toLowerCase(), password = f.password.value;
  if (authMode === "signup" && !/^[A-Za-z0-9_]{3,20}$/.test(username)) return err.textContent = "Username: 3 to 20 letters, numbers or underscores.";
  if (!/^\S+@\S+\.\S+$/.test(email)) return err.textContent = "Enter a valid email.";
  if (password.length < 6) return err.textContent = "Password must be at least 6 characters.";
  btn.disabled = true; err.textContent = "";
  try {
    if (authMode === "signup"){
      const r = await DB.signUp(username, email, password); notify("signup");
      if (r.confirm){ err.textContent = ""; $("#authModal").hidden = true; toast("Check your email to confirm your account, then log in."); return; }
      toast(`Welcome to Odoch, @${username}!`);
    } else { await DB.signIn(email, password); notify("login"); toast("Logged in."); }
    $("#authModal").hidden = true; f.reset(); await refresh(); renderAcct(); route();
  } catch (ex) { err.textContent = ex.message || "Something went wrong."; }
  finally { btn.disabled = false; }
};

/* ---------- Player ---------- */
const audio = $("#audio");
audio.volume = .85;
async function playSong(s, list){
  if (list){ S.queue = list; S.qi = list.findIndex(x => x.id === s.id); }
  if (S.current?.id === s.id){ audio.paused ? audio.play().catch(() => {}) : audio.pause(); return; }
  S.current = s; $("#player").hidden = false;
  $("#pCover").src = coverOf(s); $("#pTitle").textContent = s.title; $("#pTitle").href = "#song-" + s.id;
  $("#pArtist").textContent = `${s.artist} · ${(SRC[s.source]||SRC.other).name}`; $("#pLike").classList.toggle("on", S.liked.has(s.id));
  try {
    if (audio.dataset.blob) URL.revokeObjectURL(audio.src);
    const u = await DB.audioUrl(s); audio.dataset.blob = u.startsWith("blob:") ? "1" : ""; audio.src = u;
    await audio.play();
  } catch (e) { toast(e.message && !/interrupted|abort/i.test(e.message) ? e.message : "Tap play to start."); }
  syncButtons();
}
function step(d){ if (!S.queue.length) return; S.qi = (S.qi + d + S.queue.length) % S.queue.length; playSong(S.queue[S.qi]); }
function syncButtons(){
  const playing = !audio.paused; $("#pPlay").textContent = playing ? "❚❚" : "▶"; $("#pPlay").setAttribute("aria-label", playing ? "Pause" : "Play");
  document.querySelectorAll("[data-play]").forEach(b => { if (b.classList.contains("disc")) return; const on = S.current?.id === b.dataset.play && playing; const t = b.textContent.trim();
    if (t === "▶" || t === "❚❚") b.textContent = on ? "❚❚" : "▶"; else if (b.classList.contains("btn")) b.textContent = on ? "❚❚ Pause" : "▶ Play"; });
  document.querySelectorAll(".chart li").forEach(li => li.classList.toggle("playing", li.querySelector("[data-play]")?.dataset.play === S.current?.id));
}
audio.onplay = audio.onpause = syncButtons;
audio.onended = () => step(1);
audio.ontimeupdate = () => {
  const d = audio.duration || 0, t = audio.currentTime; $("#pCur").textContent = fmtT(t); $("#pDur").textContent = fmtT(d);
  if (!seeking) $("#pSeek").value = d ? t/d*1000 : 0;
  const s = S.current;
  if (s && !S.counted.has(s.id) && (t >= 10 || (d && t/d > .5))){
    S.counted.add(s.id); notify("play", {song:songName(s)});
    if (!DB.user){ if (!S.nudged){ S.nudged = true; toast("Log in to make your plays count on the charts"); } return; }
    const k = "odoch_played_" + DB.user.id, seen = store.get(k, {}), now = Date.now();
    if (seen[s.id] && now - seen[s.id] < 864e5) return;
    seen[s.id] = now; store.set(k, seen); s.plays++; DB.play(s.id).catch(() => {});
  }
};
let seeking = false;
$("#pSeek").oninput = () => { seeking = true; }; $("#pSeek").onchange = e => { if (audio.duration) audio.currentTime = e.target.value/1000*audio.duration; seeking = false; };
$("#pVol").oninput = e => { audio.volume = e.target.value/100; };
$("#pPlay").onclick = () => S.current && (audio.paused ? audio.play().catch(() => {}) : audio.pause());
$("#pPrev").onclick = () => audio.currentTime > 3 ? (audio.currentTime = 0) : step(-1);
$("#pNext").onclick = () => step(1);
$("#pLike").onclick = () => S.current && like(S.current.id);

async function like(id){
  if (!DB.user){ openAuth("signup"); toast("Create a free account to like songs."); return; }
  try { const on = await DB.toggleLike(id); const s = byId(id); if (on) notify("like", {song:songName(s)}); if (s) s.likes += on ? 1 : -1; on ? S.liked.add(id) : S.liked.delete(id);
    if (S.current?.id === id) $("#pLike").classList.toggle("on", on); toast(on ? "Added to your likes" : "Removed from your likes");
    if (location.hash.startsWith("#song-")) route(); } catch (e) { toast(e.message); }
}

/* ---------- Global events ---------- */
document.addEventListener("click", async e => {
  const t = e.target.closest("[data-play],[data-playall],[data-like],[data-share],[data-del],[data-auth-open],[data-auth],[data-close],[data-ctab],#logout,[data-tab]");
  if (!t) return;
  if (t.dataset.play){ const s = byId(t.dataset.play); if (s) playSong(s, lists[t.dataset.list] || [s]); }
  else if (t.dataset.playall){ const l = lists[t.dataset.playall]; if (l?.length){ S.current = null; playSong(l[0], l); } }
  else if (t.dataset.like) like(t.dataset.like);
  else if (t.dataset.share){ notify("share", {song:songName(byId(t.dataset.share))}); const url = SITE_BASE + "?ref=copied-link#song-" + t.dataset.share; try { await navigator.clipboard.writeText(url); toast("Link copied. Share it everywhere!"); } catch { toast(url); } }
  else if (t.dataset.del){ const s = byId(t.dataset.del); if (t.dataset.sure){ try { await DB.deleteSong(s); await refresh(); toast("Song deleted."); location.hash = "#me"; } catch (ex) { toast(ex.message); } } else { t.dataset.sure = "1"; t.textContent = "Tap again to delete"; } }
  else if (t.dataset.authOpen) openAuth(t.dataset.authOpen);
  else if (t.dataset.auth){ authMode = t.dataset.auth; setAuthMode(); }
  else if (t.dataset.close !== undefined) $("#authModal").hidden = true;
  else if (t.dataset.ctab){ S.chartTab = t.dataset.ctab; route(); }
  else if (t.dataset.tab){ S.chartTab = t.dataset.tab; }
  else if (t.id === "logout"){ await DB.signOut(); S.liked = new Set(); renderAcct(); toast("Logged out."); location.hash = "#home"; }
});
document.addEventListener("change", e => {
  if (e.target.id === "fSrc"){ S.chartSrc = e.target.value; route(); }
  if (e.target.id === "fGenre"){ S.chartGenre = e.target.value; route(); }
});
$("#authModal").addEventListener("click", e => { if (e.target.id === "authModal") $("#authModal").hidden = true; });
document.addEventListener("keydown", e => {
  if (e.key === "Escape") $("#authModal").hidden = true;
  if (e.code === "Space" && S.current && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement.tagName)){ e.preventDefault(); $("#pPlay").click(); }
});
$("#searchForm").onsubmit = e => { e.preventDefault(); S.query = $("#searchInput").value; if (location.hash === "#search") route(); else location.hash = "#search"; };
let st; $("#searchInput").oninput = e => { clearTimeout(st); st = setTimeout(() => { S.query = e.target.value; if (S.query.trim()){ location.hash === "#search" ? route() : (location.hash = "#search"); } }, 250); };

/* ---------- Router ---------- */
let lastSrc = null;
function route(){
  const h = decodeURIComponent(location.hash.slice(1)) || "home";
  const name = h.startsWith("song-") ? "song" : h.startsWith("source-") ? "source" : h.startsWith("u-") ? "user" : h;
  track(name); viewed(h);
  document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === name || (name === "source" && a.dataset.nav === "sources")));
  if (name === "source"){ const sid = h.slice(7); if (lastSrc !== sid){ lastSrc = sid; S.chartGenre = "all"; } } else lastSrc = null;
  ({ home:renderHome, charts:() => renderCharts(), sources:renderSources, about:renderAbout, pro:renderPricing, challenges:renderChallenges, partners:renderPartners, upload:renderUpload, search:renderSearch,
     me:() => renderUser("me"), song:() => renderSong(h.slice(5)), source:() => renderCharts(h.slice(7)), user:() => renderUser(h.slice(2)) }[name] || renderHome)();
  syncButtons();
}
let lastHash = "", lastTracked = "", firstVisit = true;
// Anonymous, cookie-free visit counting: page type, where the visit came from, phone or computer. No IP addresses or names.
function track(page){
  if (!LIVE || page === lastTracked) return; lastTracked = page;
  let vid = store.get("odoch_vid", ""); if (!vid){ vid = uid(); store.set("odoch_vid", vid); }
  const q = new URLSearchParams(location.search); let ref = "";
  if (firstVisit){ try { const r = document.referrer && new URL(document.referrer).hostname; if (r && r !== location.hostname) ref = r; } catch {} }
  const v = { page:String(page).slice(0, 40), ref:ref.slice(0, 100), source:(q.get("utm_source") || q.get("ref") || "").slice(0, 40), device:matchMedia("(max-width: 760px)").matches ? "mobile" : "desktop", visitor:vid.slice(0, 40), first:firstVisit };
  firstVisit = false; DB.track(v).catch(() => {});
}
// Owner alerts: activity sent to a private log (tracker/Code.gs). No names, emails or IP addresses are sent.
// Open the site once with ?owner=1 to leave this browser out of the log (?owner=0 puts it back).
const VISIT = uid().slice(-8), songName = s => s ? `${s.title} by ${s.artist}` : "";
{ const o = new URLSearchParams(location.search).get("owner"); if (o === "1" || o === "0"){ store.set("odoch_owner", o === "1"); toast(o === "1" ? "This browser is now left out of the activity log." : "This browser is back in the activity log."); } }
function deviceInfo(){
  const u = navigator.userAgent, ipad = /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1);
  return { device: ipad || (/Android/.test(u) && !/Mobile/.test(u)) ? "Tablet" : /Mobi|iPhone|Android/.test(u) ? "Phone" : "Computer",
    system: /Android/.test(u) ? "Android" : ipad || /iPhone|iPod/.test(u) ? "iOS" : /Windows/.test(u) ? "Windows" : /Macintosh/.test(u) ? "macOS" : /CrOS/.test(u) ? "ChromeOS" : /Linux/.test(u) ? "Linux" : "Other",
    browser: /SamsungBrowser/.test(u) ? "Samsung Internet" : /Edg/.test(u) ? "Edge" : /OPR|Opera/.test(u) ? "Opera" : /Firefox|FxiOS/.test(u) ? "Firefox" : /Chrome|CriOS/.test(u) ? "Chrome" : /Safari/.test(u) ? "Safari" : "Other" };
}
function notify(event, extra = {}){
  try {
    if (!LIVE || !CFG.ALERT_URL || store.get("odoch_owner", false)) return;
    const h = decodeURIComponent(location.hash.slice(1)) || "home", s = h.startsWith("song-") && byId(h.slice(5));
    const body = JSON.stringify({ event, page:(h.startsWith("song-") ? "song" : h.startsWith("u-") ? "user" : h).slice(0, 60), song:songName(s), visit:VISIT, visitor:String(store.get("odoch_vid", "")).slice(-8), ...deviceInfo(), ...extra });
    if (!navigator.sendBeacon?.(CFG.ALERT_URL, body)) fetch(CFG.ALERT_URL, {method:"POST", mode:"no-cors", keepalive:true, body}).catch(() => {});
  } catch {}
}
let lastView = null, seenAt = document.hidden ? 0 : Date.now();
function viewed(h){
  if (h === lastView) return; const first = lastView === null; lastView = h;
  if (!first) return notify("page");
  notify("open", {from:cameFrom()});
}
// Best available answer to "which link, app or website brought this visit?" Empty when the browser doesn't say.
function cameFrom(){
  try {
    const q = new URLSearchParams(location.search), u = navigator.userAgent, tag = q.get("ref") || q.get("utm_source");
    if (tag){ // drop the tag from the address bar, so copying the address later doesn't pass it on
      ["ref", "utm_source", "utm_medium", "utm_campaign"].forEach(k => q.delete(k));
      history.replaceState(null, "", location.pathname + (q.size ? "?" + q : "") + location.hash);
      return tag.slice(0, 60);
    }
    const app = [[/Instagram/, "instagram"], [/FBAN|FBAV|FB_IAB/, "facebook"], [/musical_ly|BytedanceWebview|TikTok/i, "tiktok"], [/LinkedInApp/, "linkedin"], [/Snapchat/, "snapchat"], [/Twitter/, "x"], [/WhatsApp/, "whatsapp"], [/Telegram/, "telegram"]].find(([re]) => re.test(u));
    if (app) return app[1];
    const id = [["fbclid", "facebook"], ["igsh", "instagram"], ["igshid", "instagram"], ["ttclid", "tiktok"], ["twclid", "x"], ["gclid", "google-ads"]].find(([k]) => q.has(k));
    if (id) return id[1];
    const r = document.referrer && new URL(document.referrer).hostname; // Android apps can appear here as com.whatsapp
    return r && r !== location.hostname ? r.slice(0, 60) : "";
  } catch { return ""; }
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden){ seenAt = Date.now(); return; }
  const seconds = seenAt ? Math.round((Date.now() - seenAt) / 1000) : 0; seenAt = 0;
  if (seconds && lastView !== null) notify("leave", {seconds});
});
function renderSocial(){
  const S2 = CFG.SOCIAL || {}, names = {tiktok:"TikTok", instagram:"Instagram", x:"X", whatsapp:"WhatsApp Channel", youtube:"YouTube"};
  const links = Object.entries(names).filter(([k]) => S2[k]).map(([k, n]) => `<a href="${esc(S2[k])}" target="_blank" rel="noopener">${n}</a>`);
  const el = $("#social"); if (el) el.innerHTML = links.length ? `<b>Follow Odoch:</b> ${links.join("")}` : "";
}
window.addEventListener("hashchange", () => { route(); if (lastHash !== location.hash) window.scrollTo(0,0); lastHash = location.hash; });

/* ---------- Boot ---------- */
(async () => {
  $("#yr").textContent = new Date().getFullYear();
  try { await DB.init(); } catch (e) { toast(e.message); }
  if (/[?&](code|error)=/.test(location.search)){ const err = new URLSearchParams(location.search).get("error_description"); history.replaceState(null, "", location.pathname + location.hash); if (err) toast(err); else if (DB.user) toast(`Welcome, @${DB.user.username}!`); }
  if (!LIVE){ const m = $("#modeBanner"); m.hidden = false; m.innerHTML = "<b>Demo mode.</b> Accounts and uploads are saved in this browser only. Songs marked demo use sample audio."; }
  renderSocial(); await refresh(); renderAcct(); route();
})();
}
