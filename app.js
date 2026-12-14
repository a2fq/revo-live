import { createBackend, USERNAME } from './backend.js';
import { listFiles, addFile, removeFile, TONES, playTone } from './media.js';

import { t, initLang } from './i18n.js';
import { parseStream } from './links.js';
import { track as record, resetTools, initTools } from './tools.js';
import { MASCOTS, STYLES, ENTRIES, EFFECTS, burst } from './effects.js';
import { feed, resetOverlay, initOverlay } from './overlay.js';
import { youtube } from './youtube.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const el = (tag, props={}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch { return null; } };

const EVENTS = {
  join:{ label:'ترحيب بالداخلين', text:'👋 أهلاً وسهلاً {name}', style:'neon', tone:'pop' },
  like:{ label:'المكبسين', text:'❤️ {name} كبّس {count}', style:'rose', tone:'pop' },
  share:{ label:'المشاركين', text:'🔁 شكراً {name} على المشاركة', style:'neon', tone:'chime' },
  follow:{ label:'المتابعين', text:'⭐ {name} صار من المتابعين', style:'rose', tone:'harp' },
  gift:{ label:'الداعمين', text:'🎁 {name} دعمنا بـ {gift} × {count}', style:'neon', tone:'coin' },
  sub:{ label:'المشتركين', text:'👑 {name} اشترك', style:'rose', tone:'fanfare' },
  chat:{ label:'التعليقات', text:'💬 {name}: {msg}', style:'neon', tone:'', off:true }
};
const LOOK = { join:['cat','','in'], like:['girl','hearts','zoom'], share:['fox','stars','slide'], follow:['hero','sakura','flip'], gift:['dragon','confetti','bounce'], sub:['robot','money','bounce'], chat:['','','slide'] };
for (const [k,[mascot,effect,entry]] of Object.entries(LOOK)) Object.assign(EVENTS[k], { mascot, effect, entry, seconds:5 });
const PLANS = { free:{ name:'عادية', rank:0, files:5 }, pro:{ name:'احترافية', rank:1, files:40 }, vip:{ name:'VIP', rank:2, files:Infinity } };

let api, me, settings, files = [], urls = {}, socket, stats, donors, track = -1;
const saved_ = store('revo_rules') || {};
const rules = Object.fromEntries(Object.entries(EVENTS).map(([k,v]) => [k, { ...v, ...saved_[k] }]));
const plan = () => me.is_admin ? 'vip' : (me.plan_until && new Date(me.plan_until) < new Date() ? 'free' : me.plan || 'free');

/* البنرات */
const queue = []; let showing = 0;
function fire(type, data) {
  const r = rules[type]; if (!r) return;
  stats[type] += type === 'like' || type === 'gift' ? (data.count || 1) : 1;
  if (type === 'gift') donors[data.name] = (donors[data.name] || 0) + (data.value || 1) * (data.count || 1);
  renderStats();
  const text = (r.text === EVENTS[type].text ? t(r.text) : r.text).replace(/\{(name|count|gift|msg)\}/g, (_, k) => data[k] ?? '');
  $('#log').prepend(el('li', { textContent:text })); while ($('#log').children.length > 30) $('#log').lastChild.remove();
  record(type, data, text); feed(type, data);
  if (r.off) return;
  if (queue.length > 30) queue.shift();
  queue.push({ r, text }); pump();
}
function pump() {
  if (showing >= 3 || !queue.length) return;
  const { r, text } = queue.shift(); showing++;
  const style = PLANS[plan()].rank >= PLANS[STYLES[r.style][1]].rank ? r.style : 'neon';
  const b = el('div', { className:'banner s-'+style });
  b.classList.add('e-'+r.entry);
  const custom = files.find(f => f.id === r.image);
  if (custom?.type.startsWith('video')) b.append(el('video', { src:urls[custom.id], autoplay:true, loop:true, muted:true, playsInline:true }));
  else if (custom || MASCOTS[r.mascot]) b.append(el('img', { src:custom ? urls[custom.id] : MASCOTS[r.mascot][1], alt:'' }));
  burst($('#stage'), r.effect);
  b.append(el('span', { textContent:text })); $('#banners').append(b);
  if (urls[r.sound]) new Audio(urls[r.sound]).play().catch(()=>{}); else playTone(r.tone);
  setTimeout(() => { b.remove(); showing--; pump(); }, r.seconds * 1000);
}
function renderStats() {
  $('#stats').replaceChildren(...Object.entries(EVENTS).map(([k,e]) => el('div',{className:'stat'}, el('b',{textContent:stats[k]}), e.label)));
  $('#top').replaceChildren(...Object.entries(donors).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([n,v]) => el('li',{textContent:`${n} — ${v}`})));
}
const resetStats = () => { stats = Object.fromEntries(Object.keys(EVENTS).map(k=>[k,0])); donors = {}; renderStats(); resetTools(); resetOverlay(); };

function select(options, value, onchange) {
  const s = el('select', {}, ...options.map(([v,t,off]) => el('option',{value:v,textContent:t,disabled:!!off})));
  s.value = value || ''; s.onchange = () => onchange(s.value); return s;
}
function renderForms() {
  const pick = (label, ...kinds) => [['', label], ...files.filter(f=>kinds.some(k=>f.type.startsWith(k))).map(f=>[f.id,f.name])];
  $('#eventForms').replaceChildren(...Object.entries(rules).map(([key, r]) => {
    const save = (k, v) => { r[k] = v; store('revo_rules', rules); };
    const on = el('input',{type:'checkbox', checked:!r.off}); on.onchange = () => save('off', !on.checked);
    const text = el('input',{value:r.text === EVENTS[key].text ? t(r.text) : r.text, maxLength:120}); text.onchange = () => save('text', text.value);
    const test = el('button',{textContent:'معاينة', onclick:() => { $('[data-tab=live]').click(); demo(key); }});
    return el('div',{className:'card'},
      el('h3',{}, EVENTS[key].label), el('label',{}, on, ' مفعّل'), text,
      el('div',{className:'row'},
        select(Object.entries(STYLES).map(([v,[n,p]]) => [v, p==='free'?n:`${n} (${PLANS[p].name})`, PLANS[plan()].rank < PLANS[p].rank]), r.style, v=>save('style',v)),
        select([['','بدون نغمة'], ...Object.entries(TONES).map(([v,t])=>[v,t.label])], r.tone, v=>{ save('tone',v); playTone(v); }),
        select(pick('صوت من جهازي','audio'), r.sound, v=>save('sound',v)),
        select(pick('صورة أو فيديو من جهازي','image','video'), r.image, v=>save('image',v)),
        select([['','بدون شخصية'], ...Object.entries(MASCOTS).map(([v,m])=>[v,m[0]])], r.mascot, v=>save('mascot',v)),
        select([['','بدون مؤثر'], ...Object.entries(EFFECTS).map(([v,m])=>[v,m[0]])], r.effect, v=>save('effect',v)),
        select(Object.entries(ENTRIES), r.entry, v=>save('entry',v)),
        select([3,5,8,12].map(n=>[String(n), n+' ⏱']), String(r.seconds), v=>save('seconds',+v)),
        test));
  }));
}
const demo = type => fire(type, { name:'علي', count:type==='like'?15:type==='gift'?5:1, gift:'وردة', msg:'منورين', value:1 });

/* المكتبة والمشغل */
const songs = () => files.filter(f => f.type.startsWith('audio'));
async function refreshFiles() {
  files = await listFiles();
  Object.values(urls).forEach(URL.revokeObjectURL);
  urls = Object.fromEntries(files.map(f => [f.id, URL.createObjectURL(f.blob)]));
  const max = PLANS[plan()].files;
  $('#libInfo').textContent = `${files.length} ملف ${max===Infinity?'(بلا حدود)':'من '+max}`;
  $('#files').replaceChildren(...files.map(f => el('li',{}, f.name+' ',
    ...(f.type.startsWith('audio') ? [el('button',{textContent:'▶', onclick:()=>play(songs().findIndex(s=>s.id===f.id))}), ' '] : []),
    el('button',{className:'ghost', textContent:'حذف', onclick:async()=>{ await removeFile(f.id); refreshFiles(); }}))));
  renderForms();
}
function play(i) {
  const list = songs(); if (!list.length) return;
  track = (i + list.length) % list.length;
  $('#player').src = urls[list[track].id]; $('#player').play().catch(()=>{});
  $('#nowPlaying').textContent = list[track].name;
}
const next = () => play($('#shuffle').checked ? Math.floor(Math.random()*songs().length) : track+1);

/* البحث */
async function search(q) {
  const out = $('#results'); out.replaceChildren(el('li',{textContent:'جاري البحث...'}));
  try {
    const d = await (await fetch('https://itunes.apple.com/search?media=music&limit=25&term='+encodeURIComponent(q))).json();
    out.replaceChildren(...d.results.map(r => el('li',{}, `${r.trackName} — ${r.artistName}`, el('br'), el('audio',{controls:true, preload:'none', src:r.previewUrl}))));
    if (!d.results.length) out.append(el('li',{textContent:'لا توجد نتائج، جرّب يوتيوب'}));
  } catch { out.replaceChildren(el('li',{textContent:'تعذر البحث، تحقق من الإنترنت'})); }
}

/* الربط بالبث */
const status = t => $('#status').textContent = t;
function disconnect() { attempt++; if (socket) { socket.onclose = null; socket.close(); socket = null; } status('غير متصل'); }
let attempt = 0;
async function connect() {
  const found = parseStream($('#channel').value, $('#platform').value);
  if (found.error) return status(found.error);
  const { platform, channel } = found;
  $('#platform').value = platform; showFields();
  if (!channel && platform !== 'custom') return status('اكتب يوزر البث');
  disconnect(); resetStats(); status('جاري الربط...');
  const mine = ++attempt;
  store('revo_conn', { platform, channel:$('#channel').value, bridge:$('#bridge').value });
  try {
    if (platform === 'youtube') {
      const key = $('#ytKey').value.trim(); if (!key) return status('مفتاح YouTube API');
      store('revo_yt', key);
      const s = await youtube(channel, key, fire, status);
      if (mine !== attempt) return s.close();
      socket = s; return status('متصل');
    }
    if (platform === 'twitch') twitch(channel.toLowerCase()); else if (platform === 'custom') custom(); else tiktok(channel);
    socket.onclose = () => status('انقطع الاتصال');
  } catch (e) { status(e.message); }
}
let room = store('revo_room');
if (!room) { room = crypto.randomUUID(); store('revo_room', room); }
function showFields() {
  const p = $('#platform').value;
  $('#ytKey').hidden = p !== 'youtube';
  $('#bridge').hidden = !['tiktok','custom'].includes(p);
  $('#channel').hidden = p === 'custom';
  $('#hook').hidden = p !== 'custom';
  $('#hook').textContent = `POST ${$('#bridge').value.replace(/^ws/,'http')}/event  room=${room}`;
}
function custom() {
  socket = new WebSocket($('#bridge').value.trim());
  socket.onopen = () => { socket.send(JSON.stringify({ room })); status('متصل'); };
  socket.onmessage = m => { const d = JSON.parse(m.data); d.type === 'status' ? status(d.message) : fire(d.type, d); };
  socket.onerror = () => status('تعذر الوصول لخادم الربط. شغّله أولاً.');
}
function tiktok(channel) {
  socket = new WebSocket($('#bridge').value.trim());
  socket.onopen = () => socket.send(JSON.stringify({ channel }));
  socket.onmessage = m => { const d = JSON.parse(m.data); d.type === 'status' ? status(d.message) : fire(d.type, d); };
  socket.onerror = () => status('تعذر الوصول لخادم الربط. شغّله أولاً.');
}
function twitch(channel) {
  socket = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
  socket.onopen = () => { ['CAP REQ :twitch.tv/tags twitch.tv/commands twitch.tv/membership','NICK justinfan'+Math.floor(Math.random()*1e5),'JOIN #'+channel].forEach(l=>socket.send(l)); status('متصل'); };
  socket.onmessage = m => m.data.split('\r\n').forEach(line => {
    if (line.startsWith('PING')) return socket.send('PONG :tmi.twitch.tv');
    const x = line.match(/^(?:@(\S+) )?:(\S+) (PRIVMSG|JOIN|USERNOTICE) #\S+(?: :(.*))?$/); if (!x) return;
    const tags = Object.fromEntries((x[1]||'').split(';').map(t=>t.split('=')));
    const name = tags['display-name'] || x[2].split('!')[0];
    if (x[3] === 'JOIN') { if (!name.startsWith('justinfan')) fire('join', { name }); }
    else if (x[3] === 'USERNOTICE') { if (/sub/.test(tags['msg-id'])) fire('sub', { name }); }
    else if (tags.bits) fire('gift', { name, gift:'Bits', count:+tags.bits });
    else fire('chat', { name, msg:x[4] });
  });
}

/* الاشتراكات والأدمن */
function renderPlans() {
  const info = { free:['4 أشكال بنرات وكل الشخصيات','5 ملفات من جهازك','كل أحداث البث'], pro:['8 أشكال بنرات','40 ملفاً من جهازك'], vip:['كل البنرات ومنها الملكي','ملفات بلا حدود'] };
  const price = { free:'مجاناً', pro:`${settings.pro_price} د.ع / شهر`, vip:`${settings.vip_price} د.ع / شهر` };
  $('#planCards').replaceChildren(...Object.entries(PLANS).map(([k,p]) => el('div',{className:'card'}, el('h3',{textContent:p.name+(plan()===k?' ✓':'')}), el('b',{textContent:price[k]}), el('ul',{}, ...info[k].map(t=>el('li',{textContent:t}))))));
  const acc = settings.accounts.split('\n').filter(Boolean);
  $('#payAccounts').replaceChildren(...(acc.length?acc:['لم تُضف حسابات الاستلام بعد']).map(a=>el('li',{textContent:a})));
  const social = [['TikTok',settings.tiktok,'https://www.tiktok.com/@'],['Instagram',settings.instagram,'https://www.instagram.com/'],['Telegram',settings.telegram,'https://t.me/']].filter(s=>s[1]);
  $('#socials').replaceChildren(...social.map(([n,u,base]) => el('a',{href:base+encodeURIComponent(u.replace(/^@/,'')), target:'_blank', rel:'noopener'}, el('button',{textContent:n}))));
}
async function renderAdmin() {
  const F = { sTiktok:'tiktok', sInsta:'instagram', sTele:'telegram', sPay:'accounts', sPro:'pro_price', sVip:'vip_price' };
  for (const [id,k] of Object.entries(F)) $('#'+id).value = settings[k];
  $('#settingsForm').onsubmit = async e => {
    e.preventDefault();
    for (const [id,k] of Object.entries(F)) settings[k] = k.endsWith('price') ? +$('#'+id).value : $('#'+id).value.trim();
    try { await api.saveSettings(settings); renderPlans(); $('#setMsg').textContent = 'تم الحفظ'; } catch (x) { $('#setMsg').textContent = x.message; }
  };
  const act = fn => async () => { try { await fn(); await renderAdmin(); } catch (x) { alert(x.message); } };
  const pays = await api.payments();
  $('#payList').replaceChildren(...pays.map(p => el('li',{}, `${p.username} | ${PLANS[p.plan].name} | ${p.method} | ${p.ref} | ${p.status} `,
    ...(p.status==='pending' ? [el('button',{textContent:'قبول',onclick:act(()=>api.decide(p,true))}), ' ', el('button',{className:'ghost',textContent:'رفض',onclick:act(()=>api.decide(p,false))})] : []))));
  $('#userList').replaceChildren(...(await api.users()).map(u => el('li',{}, `${u.username} | ${u.email} | ${u.phone||''} `,
    select(Object.entries(PLANS).map(([v,p])=>[v,p.name]), u.plan, v=>act(()=>api.setPlan(u.id,v))()))));
}

/* الدخول والتشغيل */
let signup = false;
$('#toggleAuth').onclick = () => {
  signup = !signup;
  $('.signup').hidden = !signup;
  $('#authTitle').textContent = signup ? 'حساب جديد' : 'تسجيل الدخول';
  $('#authForm button').textContent = signup ? 'إنشاء الحساب' : 'دخول';
  $('#toggleAuth').textContent = signup ? 'عندي حساب' : 'ما عندك حساب؟ سجّل الآن';
};
$('#authForm').onsubmit = async e => {
  e.preventDefault(); const msg = t => $('#authMsg').textContent = t;
  const email = $('#fEmail').value.trim().toLowerCase(), password = $('#fPass').value;
  try {
    if (signup) {
      const username = $('#fUser').value.trim(), phone = $('#fPhone').value.trim();
      if (!USERNAME.test(username)) return msg('اسم المستخدم من 3 إلى 12 حرف أو رقم بدون فراغات');
      if (!/^\+?\d{10,15}$/.test(phone)) return msg('رقم الهاتف غير صحيح');
      await api.signup({ username, phone, email, password });
    } else await api.login(email, password);
    msg(''); await start();
  } catch (x) { msg(x.message); }
};
async function start() {
  me = await api.me(); settings = await api.settings();
  $('#auth').hidden = !!me; $('#app').hidden = !me; $('#logoutBtn').hidden = !me;
  $('#demoNote').hidden = !api.demo;
  if (!me) return;
  $('#who').textContent = `${me.username} · ${me.is_admin ? 'المالك' : PLANS[plan()].name}`;
  $('#adminTab').hidden = !me.is_admin;
  resetStats(); await refreshFiles(); renderPlans();
  if (me.is_admin) await renderAdmin();
}
$('#tabs').onclick = e => {
  const button = e.target.closest('button'), tab = button?.dataset.tab; if (!tab) return;
  $$('#tabs button').forEach(b => b.classList.toggle('on', b === button));
  $$('[data-page]').forEach(p => p.hidden = p.dataset.page !== tab);
};
$('#logoutBtn').onclick = async () => { disconnect(); $('#player').pause(); await api.logout(); location.reload(); };
$('#connectBtn').onclick = connect; $('#stopBtn').onclick = disconnect;
$('#tests').append(...Object.entries(EVENTS).filter(([k])=>k!=='chat').map(([k,e]) => el('button',{className:'ghost',textContent:e.label,onclick:()=>demo(k)})));
$('#fullBtn').onclick = () => $('#stage').requestFullscreen?.();
$('#stageBg').onchange = e => $('#stage').style.background = e.target.value;
$('#upload').onchange = async e => {
  const room = PLANS[plan()].files - files.length, chosen = [...e.target.files];
  for (const f of chosen.slice(0, Math.max(0,room))) await addFile(f);
  await refreshFiles(); if (chosen.length > room) alert('وصلت حد الملفات في باقتك');
  e.target.value = '';
};
$('#player').onended = next; $('#nextBtn').onclick = next; $('#prevBtn').onclick = () => play(track-1);
$('#searchForm').onsubmit = e => { e.preventDefault(); search($('#q').value); };
$$('[data-ext]').forEach(b => b.onclick = () => open(b.dataset.ext + encodeURIComponent($('#q').value), '_blank', 'noopener'));
$('#payForm').onsubmit = async e => {
  e.preventDefault();
  try { await api.pay({ plan:$('#payPlan').value, method:$('#payMethod').value, ref:$('#payRef').value }); e.target.reset(); $('#payMsg').textContent = 'وصل طلبك، سيتم التفعيل بعد التأكد من الحوالة'; if (me.is_admin) renderAdmin(); }
  catch (x) { $('#payMsg').textContent = x.message; }
};
const saved = store('revo_conn') || {};
$('#bridge').value = saved.bridge || window.REVO_CONFIG.bridgeUrl; $('#channel').value = saved.channel || '';
$('#platform').value = saved.platform || 'tiktok'; $('#ytKey').value = store('revo_yt') || '';
$('#platform').onchange = showFields; $('#bridge').oninput = showFields; showFields();
initTools(); initOverlay();
const look = store('revo_look') || { pos:'top', size:'1' };
const applyLook = () => { $('#stage').dataset.pos = look.pos; $('#stage').style.setProperty('--size', look.size); store('revo_look', look); };
$('#pos').value = look.pos; $('#size').value = look.size; applyLook();
$('#pos').onchange = e => { look.pos = e.target.value; applyLook(); };
$('#size').oninput = e => { look.size = e.target.value; applyLook(); }; initLang($('#lang'));

/* التثبيت */
let prompt_;
const native = !!window.Capacitor, standalone = matchMedia('(display-mode: standalone)').matches;
$('#installBtn').hidden = native || standalone;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt_ = e; });
$('#installBtn').onclick = () => {
  const apk = window.REVO_CONFIG.apkUrl;
  if (apk && /android/i.test(navigator.userAgent)) location.href = apk;
  else if (prompt_) prompt_.prompt();
  else alert('آيفون: افتح بـ Safari ← زر المشاركة ← إضافة إلى الشاشة الرئيسية.\nأندرويد/حاسوب: قائمة المتصفح ← تثبيت التطبيق.');
};
if ('serviceWorker' in navigator && !native) navigator.serviceWorker.register('sw.js').catch(()=>{});

createBackend().then(b => { api = b; return start(); }).catch(e => { $('#auth').hidden = false; $('#authMsg').textContent = 'خطأ بالاتصال: '+e.message; });
