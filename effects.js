// شخصيات أصلية (SVG) ومؤثرات البنرات
const eyes = c => [38,62].map(x=>`<ellipse cx="${x}" cy="54" rx="7" ry="10" fill="${c}"/><circle cx="${x+2}" cy="50" r="3.5" fill="#fff"/><circle cx="${x-2}" cy="58" r="1.6" fill="#fff"/>`).join('');
const face = '<path d="M44 70q6 6 12 0" stroke="#7a2e3a" stroke-width="2.5" fill="none" stroke-linecap="round"/><ellipse cx="28" cy="66" rx="6" ry="3" fill="#ff7a9c" opacity=".6"/><ellipse cx="72" cy="66" rx="6" ry="3" fill="#ff7a9c" opacity=".6"/>';
const svg = body => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`);
const head = skin => `<circle cx="50" cy="55" r="34" fill="${skin}"/>`;
export const MASCOTS = {
  cat:['قطة', svg(`<path d="M18 45L20 8l26 20zM82 45L80 8 54 28z" fill="#ffb347"/>${head('#ffd08a')}${eyes('#2b6cff')}${face}`)],
  fox:['ثعلب', svg(`<path d="M14 50L16 6l32 24zM86 50L84 6 52 30z" fill="#e8591a"/>${head('#ff7b2e')}<path d="M20 62q30 50 60 0q-30 12-60 0z" fill="#fff"/>${eyes('#4a1d00')}${face}`)],
  girl:['بطلة', svg(`<path d="M8 92Q0 8 50 8t42 84L74 80H26z" fill="#ff5fa8"/>${head('#ffe0c7')}<path d="M16 52Q18 16 50 18t34 34Q66 46 58 30Q44 50 16 52z" fill="#ff5fa8"/>${eyes('#8a2be2')}${face}`)],
  hero:['بطل', svg(`${head('#ffdcbc')}<path d="M14 52L6 30l18 4-4-24 20 14L50 2l10 22 20-14-4 24 18-4-8 22Q70 34 50 36T14 52z" fill="#2430a8"/>${eyes('#0a8f6a')}${face}`)],
  robot:['روبوت', svg(`<path d="M50 6v16" stroke="#9fd8ff" stroke-width="5"/><circle cx="50" cy="8" r="7" fill="#00e5ff"/><rect x="16" y="22" width="68" height="66" rx="20" fill="#c9d6f2"/><rect x="24" y="38" width="52" height="34" rx="14" fill="#14183a"/>${eyes('#00e5ff')}`)],
  dragon:['تنين', svg(`<path d="M24 36L10 6l30 20zM76 36L90 6 60 26z" fill="#ffd23f"/>${head('#3ecf8e')}${eyes('#7a0019')}${face}`)]
};
export const STYLES = {
  neon:['نيون','free'], rose:['وردي','free'], sakura:['ساكورا','free'], ice:['جليدي','free'],
  fire:['ناري','pro'], cyber:['سايبر','pro'], gold:['ذهبي','pro'], emerald:['زمردي','pro'],
  royal:['ملكي','vip'], galaxy:['مجرة','vip'], anime:['أنمي','vip'], rainbow:['قوس قزح','vip']
};
export const ENTRIES = { in:'صعود', zoom:'تكبير', slide:'انزلاق', flip:'قلب', bounce:'قفز' };
export const EFFECTS = { confetti:['قصاصات',['🎊','✨','🟡','🔵']], hearts:['قلوب',['❤️','💖','💜']], sakura:['زهور',['🌸','🌺']], stars:['نجوم',['⭐','🌟','💫']], fire:['لهب',['🔥']], money:['كنوز',['💎','👑','🪙']] };
export function burst(stage, key) {
  if (!EFFECTS[key] || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const glyphs = EFFECTS[key][1];
  for (let i = 0; i < 28; i++) {
    const p = document.createElement('i');
    p.className = 'bit'; p.textContent = glyphs[i % glyphs.length];
    p.style.cssText = `left:${Math.random()*95}%;animation-delay:${Math.random()*.8}s;font-size:${14+Math.random()*18}px`;
    stage.append(p); setTimeout(() => p.remove(), 3800);
  }
}
