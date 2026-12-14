// أدوات التحكم: قراءة صوتية، هدف الدعم، سحب عشوائي، تقرير
import { t } from './i18n.js';
const $ = s => document.querySelector(s);
let total = 0, rows = [], people = new Set();

export function track(type, data, text) {
  rows.push([new Date().toLocaleString('en-GB'), type, data.name, data.count || 1, text]);
  if (rows.length > 5000) rows.shift();
  if (type !== 'join') people.add(data.name);
  if (type === 'gift') total += (data.value || 1) * (data.count || 1);
  drawGoal();
  const speak = (type === 'gift' && $('#ttsGift').checked) || (type === 'chat' && $('#ttsChat').checked);
  if (speak && window.speechSynthesis && !speechSynthesis.pending) speechSynthesis.speak(new SpeechSynthesisUtterance(text.replace(/\p{Extended_Pictographic}/gu, '')));
}
export function resetTools() { total = 0; rows = []; people = new Set(); drawGoal(); $('#winner').textContent = ''; }
function drawGoal() {
  const goal = +$('#goal').value || 0;
  $('#goalBox').hidden = !goal;
  $('#goalBar').max = goal || 1; $('#goalBar').value = total;
  $('#goalText').textContent = `${total} / ${goal}`;
}
function download() {
  const cell = v => { const s = String(v); return `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replaceAll('"', '""')}"`; };
  const csv = '﻿' + [['time','type','name','count','text'], ...rows].map(r => r.map(cell).join(',')).join('\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type:'text/csv' })), download:'revo-live-report.csv' });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function initTools() {
  $('#goal').oninput = drawGoal;
  $('#draw').onclick = () => { const list = [...people]; $('#winner').textContent = list.length ? '🏆 ' + list[crypto.getRandomValues(new Uint32Array(1))[0] % list.length] : t('لا يوجد مشاركون بعد'); };
  $('#report').onclick = download;
  drawGoal();
}
