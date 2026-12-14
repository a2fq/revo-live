// إضافات الشاشة: قائمة الدعم، التعليقات، ترتيب الداعمين، أهداف اللايك والمشاركة
import { t } from './i18n.js';
const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const IDS = { top:'#wTop', gifts:'#wGifts', chat:'#wChat', likes:'#wLikes', shares:'#wShares' };
const NAMES = { top:'ترتيب الداعمين', gifts:'قائمة الدعم', chat:'صندوق التعليقات', likes:'هدف اللايكات', shares:'هدف المشاركات' };
const ICONS = [[/rose|وردة/i,'🌹'],[/dough/i,'🍩'],[/heart|قلب/i,'🫰'],[/gg/i,'🎮'],[/crown|تاج/i,'👑']];
let users = new Map(), sum = { likes:0, shares:0 }, opts = { likeGoal:50000, shareGoal:1000, off:[] };
const save = () => { try { localStorage.setItem('revo_overlay', JSON.stringify(opts)); } catch {} };
const safe = url => typeof url === 'string' && url.startsWith('https://');
function avatar(d) {
  if (safe(d.avatar)) return Object.assign(el('img','av'), { src:d.avatar, referrerPolicy:'no-referrer', alt:'' });
  const n = el('span','av', [...String(d.name || '?')][0]);
  n.style.background = `hsl(${[...String(d.name)].reduce((a,c)=>a+c.codePointAt(0),0) % 360} 65% 45%)`;
  return n;
}
function row(box, d, sub, tail) {
  const r = el('div','orow'), text = el('div','otext');
  text.append(el('b', '', d.name), el('span', '', sub)); r.append(avatar(d), text);
  if (tail) r.append(tail);
  box.append(r); while (box.children.length > 4) box.firstChild.remove();
}
function drawTop() {
  const best = [...users.values()].sort((a,b) => b.points - a.points).slice(0,7);
  $('#wTop').replaceChildren(...best.map((u,i) => {
    const r = el('div','orow'), text = el('div','otext');
    text.append(el('b','',u.name), el('span','',`Lv.${1 + Math.floor(Math.sqrt(u.points/10))} · ${u.points} ⭐`));
    r.append(el('em','', i ? String(i+1) : '👑'), avatar(u), text); return r;
  }));
}
function drawGoals() {
  for (const k of ['likes','shares']) {
    const goal = opts[k === 'likes' ? 'likeGoal' : 'shareGoal'] || 1, pct = Math.min(100, Math.floor(sum[k]*100/goal));
    const box = $(IDS[k]);
    box.querySelector('i').style.width = pct + '%';
    box.querySelector('span').textContent = `${k === 'likes' ? '❤️' : '🔁'} ${sum[k].toLocaleString('en')} / ${goal.toLocaleString('en')} · ${pct}%`;
  }
}
export function feed(type, d) {
  const count = d.count || 1;
  if (type === 'like') sum.likes += count;
  if (type === 'share') sum.shares++;
  const gain = type === 'gift' ? (d.value || 1) * count : type === 'share' ? 5 : type === 'like' ? Math.ceil(count/10) : 0;
  if (gain) {
    const u = users.get(d.name) || { name:d.name, points:0 };
    u.points += gain; u.avatar = d.avatar || u.avatar; users.set(d.name, u); drawTop();
  }
  if (type === 'gift') {
    const icon = safe(d.giftImage) ? Object.assign(el('img','gicon'), { src:d.giftImage, alt:'' }) : el('span','gicon', ICONS.find(x => x[0].test(d.gift))?.[1] || '🎁');
    const tail = el('div','tail'); tail.append(el('b','',`${count}×`), icon);
    row($('#wGifts'), d, d.gift, tail);
  }
  if (type === 'chat') row($('#wChat'), d, d.msg);
  drawGoals();
}
export function resetOverlay() { users = new Map(); sum = { likes:0, shares:0 }; ['#wTop','#wGifts','#wChat'].forEach(s => $(s).replaceChildren()); drawGoals(); }
export function initOverlay() {
  try { Object.assign(opts, JSON.parse(localStorage.getItem('revo_overlay'))); } catch {}
  for (const k of Object.keys(IDS)) {
    const box = Object.assign(el('input'), { type:'checkbox', checked:!opts.off.includes(k) });
    const apply = () => $(IDS[k]).classList.toggle('gone', !box.checked);
    box.onchange = () => { opts.off = box.checked ? opts.off.filter(x=>x!==k) : [...opts.off,k]; save(); apply(); };
    const label = el('label'); label.append(box, ' ', el('span','',t(NAMES[k]))); $('#widgets').append(label); apply();
  }
  for (const k of ['likeGoal','shareGoal']) { const i = $('#'+k); i.value = opts[k]; i.oninput = () => { opts[k] = +i.value || 1; save(); drawGoals(); }; }
  drawGoals();
}
