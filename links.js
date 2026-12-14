// يتعرف على المنصة من رابط أو يوزر
export function parseStream(input, selected) {
  const s = input.trim();
  if (!/^https?:\/\/|^[\w-]+(\.[\w-]+)*\.(com|tv|be|live|net)\//i.test(s)) return { platform:selected, channel:s.replace(/^@/,'') };
  let u; try { u = new URL(/^https?:/i.test(s) ? s : 'https://'+s); } catch { return { error:'الرابط غير صحيح' }; }
  const host = u.hostname.replace(/^(www|m)\./,''), path = u.pathname.split('/').filter(Boolean);
  if (host === 'tiktok.com' && path[0]?.startsWith('@')) return { platform:'tiktok', channel:path[0].slice(1) };
  if (/(^|\.)tiktok\.com$/.test(host)) return { error:'الرابط المختصر لا يكفي، اكتب يوزر تيك توك' };
  if (host === 'twitch.tv' && path[0]) return { platform:'twitch', channel:path[0] };
  if (host === 'youtu.be' && path[0]) return { platform:'youtube', channel:path[0] };
  if (host === 'youtube.com') {
    const id = u.searchParams.get('v') || (path[0] === 'live' && path[1]) || (path[0]?.startsWith('@') && path[0]);
    if (id) return { platform:'youtube', channel:id };
  }
  return { error:'هذه المنصة لا تدعم الربط المباشر، استخدم الربط العام' };
}
