const C = window.REVO_CONFIG;
export const DEFAULTS = { tiktok:'', instagram:'', telegram:'', accounts:'', pro_price:5000, vip_price:15000 };
export const USERNAME = /^[\p{L}\p{N}_]{3,12}$/u;
const check = r => { if (r.error) throw new Error(r.error.message); return r.data; };
const until = () => new Date(Date.now() + 30*864e5).toISOString();

async function cloud() {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
  const db = createClient(C.supabaseUrl, C.supabaseAnonKey);
  const uid = async () => (await db.auth.getUser()).data.user?.id;
  return {
    demo: false,
    async me() { const id = await uid(); return id ? check(await db.from('profiles').select('*').eq('id', id).single()) : null; },
    async signup({ username, phone, email, password }) {
      const d = check(await db.auth.signUp({ email, password, options:{ data:{ username, phone } } }));
      if (!d.session) throw new Error('تم إنشاء الحساب. افتح بريدك وأكد التسجيل ثم سجل الدخول.');
    },
    async login(email, password) { check(await db.auth.signInWithPassword({ email, password })); },
    async logout() { await db.auth.signOut(); },
    async settings() { return { ...DEFAULTS, ...check(await db.from('settings').select('data').eq('id',1).single()).data }; },
    async saveSettings(data) { check(await db.from('settings').update({ data }).eq('id',1).select().single()); },
    async pay(p) { check(await db.from('payments').insert({ ...p, user_id: await uid() })); },
    async payments() { return check(await db.from('payments').select('*, profiles(username)').order('created_at',{ascending:false}).limit(100)).map(p => ({ ...p, username:p.profiles?.username })); },
    async decide(p, ok) {
      if (ok) await this.setPlan(p.user_id, p.plan);
      check(await db.from('payments').update({ status: ok?'approved':'rejected' }).eq('id', p.id));
    },
    async users() { return check(await db.from('profiles').select('*').order('created_at',{ascending:false}).limit(500)); },
    async setPlan(id, plan) { check(await db.from('profiles').update({ plan, plan_until: plan==='free'?null:until() }).eq('id', id).select().single()); }
  };
}

// وضع تجريبي محلي للمعاينة فقط (ليس آمناً)
function local() {
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem('revo_'+k)) ?? d; } catch { return d; } };
  const set = (k, v) => localStorage.setItem('revo_'+k, JSON.stringify(v));
  const hash = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
  return {
    demo: true,
    async me() { return get('users',[]).find(u => u.id === get('session')) || null; },
    async signup({ username, phone, email, password }) {
      const users = get('users',[]);
      if (users.some(u => u.email===email || u.username.toLowerCase()===username.toLowerCase())) throw new Error('الاسم أو البريد مستخدم');
      const u = { id: crypto.randomUUID(), username, phone, email, pass: await hash(password), plan:'free', is_admin: !users.length };
      set('users',[...users,u]); set('session',u.id);
    },
    async login(email, password) {
      const h = await hash(password), u = get('users',[]).find(x => x.email===email && x.pass===h);
      if (!u) throw new Error('البريد أو كلمة المرور خطأ'); set('session',u.id);
    },
    async logout() { set('session',null); },
    async settings() { return { ...DEFAULTS, ...get('settings',{}) }; },
    async saveSettings(s) { set('settings',s); },
    async pay(p) { const me = await this.me(); set('payments',[{ ...p, id:crypto.randomUUID(), user_id:me.id, username:me.username, status:'pending' }, ...get('payments',[])]); },
    async payments() { return get('payments',[]); },
    async decide(p, ok) { if (ok) await this.setPlan(p.user_id,p.plan); set('payments', get('payments',[]).map(x => x.id===p.id?{...x,status:ok?'approved':'rejected'}:x)); },
    async users() { return get('users',[]); },
    async setPlan(id, plan) { set('users', get('users',[]).map(u => u.id===id?{...u,plan,plan_until:plan==='free'?null:until()}:u)); }
  };
}
export const createBackend = () => C.supabaseUrl && C.supabaseAnonKey ? cloud() : Promise.resolve(local());
