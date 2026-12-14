// دردشة YouTube عبر الواجهة الرسمية (تحتاج مفتاح API خاص بك)
export async function youtube(channel, key, fire, status) {
  let stopped = false, timer;
  const get = async (path, params) => {
    const r = await (await fetch(`https://www.googleapis.com/youtube/v3/${path}?`+new URLSearchParams({ ...params, key }))).json();
    if (r.error) throw new Error(r.error.message); return r;
  };
  let video = channel;
  if (!/^[\w-]{11}$/.test(channel)) {
    const c = (await get('channels', { part:'id', forHandle:channel.replace(/^@?/,'@') })).items?.[0];
    if (!c) throw new Error('القناة غير موجودة');
    video = (await get('search', { part:'id', channelId:c.id, eventType:'live', type:'video' })).items?.[0]?.id.videoId;
  }
  const chat = video && (await get('videos', { part:'liveStreamingDetails', id:video })).items?.[0]?.liveStreamingDetails?.activeLiveChatId;
  if (!chat) throw new Error('لا يوجد بث مباشر الآن');
  let page, first = true;
  const poll = async () => {
    try {
      const r = await get('liveChat/messages', { liveChatId:chat, part:'snippet,authorDetails', ...(page && { pageToken:page }) });
      if (stopped) return;
      if (!first) for (const m of r.items) {
        const name = m.authorDetails.displayName, type = m.snippet.type;
        if (type === 'superChatEvent') fire('gift', { name, gift:m.snippet.superChatDetails.amountDisplayString, count:1 });
        else if (type === 'superStickerEvent') fire('gift', { name, gift:'Super Sticker', count:1 });
        else if (type === 'newSponsorEvent') fire('sub', { name });
        else if (type === 'textMessageEvent') fire('chat', { name, msg:m.snippet.displayMessage });
      }
      first = false; page = r.nextPageToken;
      timer = setTimeout(poll, Math.max(8000, r.pollingIntervalMillis || 0));
    } catch (e) { status(e.message); }
  };
  poll();
  return { close() { stopped = true; clearTimeout(timer); } };
}
