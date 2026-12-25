const SITE_ORIGIN = 'https://beshnas.github.io';
const WORKER_ORIGIN = 'https://beshnas-moderation.shsdolby.workers.dev';
const GITHUB_OWNER = 'beshnas';
const GITHUB_REPO = 'beshnas.github.io';
const GITHUB_REPOSITORY_ID = 1511063324;
const MANAGER_LOGIN = 'shahabsystem';
const REPORT_REASONS = new Set(['اطلاعات نادرست', 'محتوای نامناسب', 'کسب‌وکار دیگر فعال نیست', 'حقوقی یا حریم خصوصی', 'سایر']);
const TEXT = new TextEncoder();

function b64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function b64url(bytes) { return b64(bytes).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_'); }
function fromB64(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}
function randomToken(size = 32) { return b64url(crypto.getRandomValues(new Uint8Array(size))); }
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
}
function page(html, status = 200, nonce = '') {
  const headers = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'none'; base-uri 'none'; form-action 'self' https://github.com; frame-ancestors 'none'`
  };
  return new Response(html, { status, headers });
}
function reportCors(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}
function adminSessionCors(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Accept',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}
function cookieValue(request, name) {
  const cookies = request.headers.get('Cookie') || '';
  for (const part of cookies.split(';')) {
    const trimmed = part.trim();
    const at = trimmed.indexOf('=');
    if (at > -1 && trimmed.slice(0, at) === name) return trimmed.slice(at + 1);
  }
  return '';
}
function safeSlug(value) { return typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 120; }
function safeId(value) { return typeof value === 'string' && /^[0-9a-f-]{36}$/i.test(value); }
function cookieHeader(value, maxAge) {
  return `bm_session=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None`;
}
function clearCookieHeader() { return 'bm_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None'; }
function workerOrigin(request) { return new URL(request.url).origin; }
function isSameOriginPost(request) { return request.headers.get('Origin') === workerOrigin(request); }

async function masterBytes(env) {
  if (!env.MASTER_KEY) throw new Error('MASTER_KEY secret is not configured');
  const bytes = fromB64(env.MASTER_KEY);
  if (bytes.length !== 32) throw new Error('MASTER_KEY must be 32 bytes encoded as base64');
  return bytes;
}
async function encryptionKey(env) {
  return crypto.subtle.importKey('raw', await masterBytes(env), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}
async function encryptJson(value, env) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await encryptionKey(env), TEXT.encode(JSON.stringify(value)));
  return `${b64url(iv)}.${b64url(new Uint8Array(ciphertext))}`;
}
async function decryptJson(value, env) {
  const [ivText, cipherText] = String(value).split('.');
  const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(ivText) }, await encryptionKey(env), fromB64(cipherText));
  return JSON.parse(new TextDecoder().decode(clear));
}
async function hmacBytes(data, env) {
  const key = await crypto.subtle.importKey('raw', await masterBytes(env), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, TEXT.encode(data)));
}
async function signSession(login, env) {
  const payload = b64url(TEXT.encode(JSON.stringify({ login, exp: Date.now() + 8 * 60 * 60 * 1000 })));
  return `${payload}.${b64url(await hmacBytes(payload, env))}`;
}
async function sessionLogin(request, env) {
  try {
    const token = cookieValue(request, 'bm_session');
    const [payload, signature] = token.split('.');
    if (!payload || !signature) return null;
    const key = await crypto.subtle.importKey('raw', await masterBytes(env), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    if (!await crypto.subtle.verify('HMAC', key, fromB64(signature), TEXT.encode(payload))) return null;
    const data = JSON.parse(new TextDecoder().decode(fromB64(payload)));
    if (data.login !== MANAGER_LOGIN || data.exp < Date.now()) return null;
    return data.login;
  } catch { return null; }
}
async function requireAdmin(request, env) { return sessionLogin(request, env); }

async function appConfig(env) {
  const row = await env.MODERATION_DB.prepare('SELECT encrypted_config FROM app_config WHERE id = 1').first();
  return row ? decryptJson(row.encrypted_config, env) : null;
}
async function storeAppConfig(config, env) {
  const encrypted = await encryptJson(config, env);
  await env.MODERATION_DB.prepare('INSERT INTO app_config (id, encrypted_config, updated_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET encrypted_config = excluded.encrypted_config, updated_at = excluded.updated_at').bind(encrypted, Math.floor(Date.now() / 1000)).run();
}
async function createState(purpose, env) {
  const now = Math.floor(Date.now() / 1000);
  await env.MODERATION_DB.prepare('DELETE FROM oauth_states WHERE created_at < ?').bind(now - 600).run();
  const active = await env.MODERATION_DB.prepare('SELECT COUNT(*) AS n FROM oauth_states WHERE created_at >= ?').bind(now - 600).first();
  if ((active?.n || 0) >= 400) throw new Error('too many active OAuth states');
  const state = randomToken(32);
  await env.MODERATION_DB.prepare('INSERT INTO oauth_states (state, purpose, created_at) VALUES (?, ?, ?)').bind(state, purpose, now).run();
  return state;
}
async function consumeState(state, purpose, env) {
  if (!state || state.length > 100) return false;
  const row = await env.MODERATION_DB.prepare('DELETE FROM oauth_states WHERE state = ? AND purpose = ? AND created_at >= ? RETURNING created_at').bind(state, purpose, Math.floor(Date.now() / 1000) - 600).first();
  return Boolean(row);
}

function der(tag, bytes) {
  const length = bytes.length;
  let prefix;
  if (length < 128) prefix = [length];
  else {
    const parts = [];
    let n = length;
    while (n > 0) { parts.unshift(n & 255); n >>>= 8; }
    prefix = [0x80 | parts.length, ...parts];
  }
  return new Uint8Array([tag, ...prefix, ...bytes]);
}
function concatBytes(...chunks) {
  const length = chunks.reduce((sum, item) => sum + item.length, 0);
  const out = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.length; }
  return out;
}
function pemBytes(pem) {
  const clean = pem.replace(/-----BEGIN [^-]+-----/g, '').replace(/-----END [^-]+-----/g, '').replace(/\s+/g, '');
  return fromB64(clean);
}
function pkcs1ToPkcs8(pkcs1) {
  const oid = der(0x06, new Uint8Array([0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01]));
  const algorithm = der(0x30, concatBytes(oid, der(0x05, new Uint8Array([]))));
  return der(0x30, concatBytes(der(0x02, new Uint8Array([0])), algorithm, der(0x04, pkcs1)));
}
async function appJwt(config) {
  const pem = config.pem;
  const derKey = pem.includes('BEGIN RSA PRIVATE KEY') ? pkcs1ToPkcs8(pemBytes(pem)) : pemBytes(pem);
  const key = await crypto.subtle.importKey('pkcs8', derKey, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(TEXT.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const payload = b64url(TEXT.encode(JSON.stringify({ iat: now - 60, exp: now + 540, iss: config.id })));
  const unsigned = `${header}.${payload}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, TEXT.encode(unsigned));
  return `${unsigned}.${b64url(new Uint8Array(signature))}`;
}
async function githubFetch(path, token, method = 'GET', body = undefined) {
  const response = await fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      'Accept': 'application/vnd.github+json',
      'Authorization': `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'Beshnas-Moderation-Worker',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' })
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const text = await response.text();
  let data;
  try { data = text ? JSON.parse(text) : {}; } catch { data = { message: text }; }
  return { response, data };
}
async function repoInfo() {
  const response = await fetch(`https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}`, {
    headers: { 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'Beshnas-Moderation-Worker' }
  });
  if (!response.ok) throw new Error('مخزن عمومی بشناس در GitHub قابل بررسی نیست.');
  return response.json();
}
async function createInstallationToken(config) {
  if (!config.installation_id || !config.repository_id) throw new Error('برنامه هنوز به مخزن مجاز متصل نشده است.');
  const jwt = await appJwt(config);
  const { response, data } = await githubFetch(`/app/installations/${config.installation_id}/access_tokens`, jwt, 'POST', {
    repository_ids: [config.repository_id],
    permissions: { contents: 'write' }
  });
  if (!response.ok || !data.token) throw new Error(`ساخت توکن محدود GitHub ناموفق بود (${response.status}).`);
  return data.token;
}
async function verifyInstallation(config, installationId) {
  const jwt = await appJwt(config);
  const { response: installationResponse, data: installation } = await githubFetch(`/app/installations/${installationId}`, jwt);
  if (!installationResponse.ok || installation.account?.login !== GITHUB_OWNER || installation.repository_selection !== 'selected') {
    throw new Error('نصب GitHub App معتبر نیست؛ مالک باید beshnas باشد و دسترسی مخزن‌ها روی Selected تنظیم شود.');
  }
  const scopedConfig = { ...config, installation_id: Number(installationId), repository_id: GITHUB_REPOSITORY_ID };
  const token = await createInstallationToken(scopedConfig);
  const { response: reposResponse, data: repos } = await githubFetch('/installation/repositories', token);
  if (!reposResponse.ok || repos.total_count !== 1 || repos.repositories?.[0]?.full_name?.toLowerCase() !== `${GITHUB_OWNER}/${GITHUB_REPO}`.toLowerCase()) {
    throw new Error('برای امنیت، نصب باید فقط به مخزن beshnas/beshnas.github.io دسترسی داشته باشد. لطفاً نصب را لغو و فقط همین مخزن را انتخاب کن.');
  }
  return scopedConfig;
}

async function reportHandler(request, env) {
  const origin = request.headers.get('Origin') || '';
  if (origin !== SITE_ORIGIN) return json({ error: 'origin_not_allowed' }, 403);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: reportCors(SITE_ORIGIN) });
  const headers = reportCors(SITE_ORIGIN);
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, headers);
  try {
    await masterBytes(env);
    const raw = await request.text();
    if (raw.length > 12000) return json({ error: 'گزارش بیش از اندازه بزرگ است.' }, 413, headers);
    const input = JSON.parse(raw);
    const slug = input.slug;
    const reason = input.reason;
    const details = typeof input.details === 'string' ? input.details.trim() : '';
    if (!safeSlug(slug) || !REPORT_REASONS.has(reason) || details.length > 1000) return json({ error: 'اطلاعات گزارش معتبر نیست.' }, 400, headers);
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const ipHash = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', TEXT.encode(`${env.MASTER_KEY}\n${ip}`))));
    const now = Math.floor(Date.now() / 1000);
    await env.MODERATION_DB.prepare('DELETE FROM report_rate_limits WHERE window_start < ?').bind(now - 86400).run();
    const rate = await env.MODERATION_DB.prepare('INSERT INTO report_rate_limits (ip_hash, window_start, count) VALUES (?, ?, 1) ON CONFLICT(ip_hash) DO UPDATE SET window_start = CASE WHEN report_rate_limits.window_start <= ? THEN excluded.window_start ELSE report_rate_limits.window_start END, count = CASE WHEN report_rate_limits.window_start <= ? THEN 1 ELSE report_rate_limits.count + 1 END RETURNING count').bind(ipHash, now, now - 86400, now - 86400).first();
    if ((rate?.count || 0) > 5) return json({ error: 'از این شبکه حداکثر ۵ گزارش در هر بازهٔ ۲۴ ساعته پذیرفته می‌شود.' }, 429, headers);
    const pageResponse = await fetch(`https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/main/_businesses/${slug}.md`, { cf: { cacheTtl: 120, cacheEverything: true } });
    if (pageResponse.status === 404) return json({ error: 'صفحهٔ کسب‌وکار در حال حاضر پیدا نشد.' }, 404, headers);
    if (!pageResponse.ok) return json({ error: 'بررسی صفحه موقتاً ممکن نیست؛ کمی بعد دوباره تلاش کن.' }, 503, headers);
    const source = await pageResponse.text();
    const titleMatch = source.match(/^title:\s*(.+?)\s*$/m);
    const title = (titleMatch?.[1] || slug).replace(/^['"]|['"]$/g, '').slice(0, 200);
    const id = crypto.randomUUID();
    const url = `${SITE_ORIGIN}/business/${slug}/`;
    await env.MODERATION_DB.prepare('INSERT INTO reports (id, slug, title, page_url, reason, details, status, created_at, ip_hash) VALUES (?, ?, ?, ?, ?, ?, \'pending\', ?, ?)').bind(id, slug, title, url, reason, details, now, ipHash).run();
    return json({ ok: true, message: 'گزارش ثبت شد و برای بررسی مدیر فرستاده شد.' }, 201, headers);
  } catch (error) {
    return json({ error: error.message === 'MASTER_KEY secret is not configured' ? 'سامانه هنوز آماده نیست.' : 'ثبت گزارش موقتاً ممکن نشد.' }, 503, headers);
  }
}

function setupHtml(config, nonce) {
  if (config?.installation_id) {
    return page(`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>راه‌اندازی پنل بشناس</title><style>body{font:16px Tahoma,sans-serif;background:#f7f8f5;color:#10233f;margin:0;padding:32px;line-height:2}.card{max-width:720px;margin:8vh auto;background:#fff;border:1px solid #ddd;border-radius:20px;padding:28px}a,button{display:inline-block;background:#10233f;color:#d8f36a;padding:12px 18px;border-radius:10px;text-decoration:none;border:0;font-weight:bold}</style><section class="card"><h1>پنل گزارش‌های بشناس آماده است</h1><p>برنامه به مخزن مجاز متصل شده است. برای ورود مدیر، از حساب GitHub <b>${MANAGER_LOGIN}</b> استفاده کن.</p><a href="/admin">رفتن به پنل خصوصی</a></section></html>`, 200, nonce);
  }
  if (config?.slug) {
    const installUrl = `https://github.com/apps/${encodeURIComponent(config.slug)}/installations/new`;
    return page(`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>نصب پنل بشناس</title><style>body{font:16px Tahoma,sans-serif;background:#f7f8f5;color:#10233f;margin:0;padding:32px;line-height:2}.card{max-width:720px;margin:8vh auto;background:#fff;border:1px solid #ddd;border-radius:20px;padding:28px}a{display:inline-block;background:#10233f;color:#d8f36a;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold}.note{background:#e7f2e9;border-radius:12px;padding:14px}</style><section class="card"><h1>یک مرحله تا تکمیل پنل</h1><p>اکنون برنامهٔ خصوصی GitHub ساخته شده است. نصب را با مالک <b>${GITHUB_OWNER}</b> انجام بده و در مرحلهٔ انتخاب مخزن، فقط <code>${GITHUB_OWNER}/${GITHUB_REPO}</code> را انتخاب کن.</p><p class="note">پنل هنگام بازگشت نصب را بررسی می‌کند و اگر بیش از یک مخزن انتخاب شده باشد، اتصال را نمی‌پذیرد.</p><a href="${installUrl}">نصب روی مخزن مجاز</a></section></html>`, 200, nonce);
  }
  const state = config?.state || '';
  const manifest = {
    name: 'Beshnas Moderation',
    url: SITE_ORIGIN,
    description: 'Private moderation panel for reported Beshnas business pages.',
    redirect_url: `${WORKER_ORIGIN}/setup/app-callback`,
    callback_urls: [`${WORKER_ORIGIN}/auth/github/callback`],
    setup_url: `${WORKER_ORIGIN}/setup/install-complete`,
    public: false,
    default_permissions: { contents: 'write' },
    default_events: [],
    request_oauth_on_install: false
  };
  return page(`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>راه‌اندازی پنل بشناس</title><style>body{font:16px Tahoma,sans-serif;background:#f7f8f5;color:#10233f;margin:0;padding:32px;line-height:2}.card{max-width:720px;margin:8vh auto;background:#fff;border:1px solid #ddd;border-radius:20px;padding:28px}button{background:#10233f;color:#d8f36a;padding:14px 20px;border-radius:11px;border:0;font:inherit;font-weight:bold;cursor:pointer}.note{background:#e7f2e9;border-radius:12px;padding:14px}</style><section class="card"><h1>ساخت برنامهٔ خصوصی پنل</h1><p>این مرحله باید با حساب مالک <b>${GITHUB_OWNER}</b> در GitHub انجام شود. برنامه خصوصی است؛ مجوز آن فقط <b>Contents: write</b> خواهد بود و برای حذف فایل صفحه‌های کسب‌وکار گزارش‌شده به کار می‌رود.</p><p class="note">در مرحلهٔ نصب، فقط مخزن <code>${GITHUB_OWNER}/${GITHUB_REPO}</code> را انتخاب کن. پنل این محدودیت را دوباره بررسی می‌کند.</p><form method="post" action="https://github.com/settings/apps/new?state=${encodeURIComponent(state)}"><input type="hidden" name="manifest" value="${escapeHtml(JSON.stringify(manifest))}"><button type="submit">ادامه در GitHub و ساخت برنامهٔ خصوصی</button></form></section></html>`, 200, nonce);
}

async function adminHtml(login, env) {
  const nonce = randomToken(18);
  let initialReports = [];
  try {
    const result = await env.MODERATION_DB.prepare('SELECT id, slug, title, reason, details, status, created_at FROM reports WHERE status = ? ORDER BY created_at DESC LIMIT 200').bind('pending').all();
    initialReports = result.results || [];
  } catch {}
  const initialCards = initialReports.map(item => {
    const href = `https://beshnas.github.io/business/${encodeURIComponent(item.slug)}/`;
    const created = new Date(Number(item.created_at) * 1000).toLocaleString('fa-IR');
    return `<article class="report"><h2>${escapeHtml(item.title)}</h2><div class="meta"><span>${escapeHtml(item.reason)}</span><span>${escapeHtml(created)}</span><span>${escapeHtml(item.slug)}</span></div><a class="page-link" href="${escapeHtml(href)}" target="_blank" rel="noopener">بازکردن صفحهٔ گزارش‌شده ↗</a>${item.details ? `<p class="details">${escapeHtml(item.details)}</p>` : ''}</article>`;
  }).join('');
  const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>پنل گزارش‌ها | بشناس</title><style>
:root{font-family:Tahoma,sans-serif;color:#10233f;background:#f7f8f5}*{box-sizing:border-box}body{margin:0;padding:24px}.wrap{max-width:960px;margin:auto}.head,.toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.head{margin:18px 0 24px}.head h1{margin:0;font-size:28px}.head p{color:#6b7886}.toolbar{margin:18px 0}.toolbar button,.actions button{border:0;border-radius:9px;padding:10px 14px;font:inherit;font-weight:bold;cursor:pointer;background:#10233f;color:#d8f36a}.toolbar button[aria-pressed=true]{background:#d8f36a;color:#10233f}.logout{background:transparent!important;color:#10233f!important;border:1px solid #ccc!important}.report{background:white;border:1px solid #ddd;border-radius:16px;padding:18px;margin:12px 0}.report h2{font-size:19px;margin:0 0 8px}.meta{display:flex;flex-wrap:wrap;gap:8px;color:#6b7886;font-size:13px}.meta span{background:#f1f3f0;padding:6px 9px;border-radius:9px}.details{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.8}.actions{display:flex;gap:8px;flex-wrap:wrap}.actions .danger{background:#a32d26;color:white}.actions .quiet{background:#e7f2e9;color:#10233f}.empty,.notice{padding:18px;border-radius:12px;background:white;border:1px solid #ddd}.notice{margin:12px 0}.page-link{display:inline-block;margin:8px 0;color:#294d7a;text-decoration:underline}.small{font-size:12px;color:#6b7886}button:focus-visible,a:focus-visible{outline:3px solid #ff8064;outline-offset:2px}@media(max-width:540px){body{padding:14px}.head h1{font-size:23px}}
</style></head><body><main class="wrap"><div class="head"><div><h1>گزارش‌های کسب‌وکار</h1><p>ورود مدیر: <b>${escapeHtml(login)}</b> · هر حذف یک commit جدید در مخزن می‌سازد.</p></div><button id="logout" class="logout" type="button">خروج</button></div><div class="notice" id="notice" role="status" aria-live="polite">در حال دریافت گزارش‌ها…</div><div class="toolbar" role="group" aria-label="فیلتر گزارش‌ها"><button type="button" data-status="pending" aria-pressed="true">در انتظار بررسی</button><button type="button" data-status="deleted" aria-pressed="false">حذف‌شده</button><button type="button" data-status="dismissed" aria-pressed="false">بسته‌شده</button></div><section id="reports" aria-live="polite">${initialCards || '<p class="empty">فعلاً گزارشی برای نمایش در این بخش پیدا نشد.</p>'}</section><p class="small">حذف، فایل صفحه را از شاخهٔ main در مخزن حذف می‌کند و در تاریخچهٔ Git قابل بازیابی است. پیش از هر حذف، پنل از تو می‌خواهد نامک دقیق صفحه را وارد کنی.</p></main><script nonce="${nonce}">
(() => {
 const list=document.querySelector('#reports'), notice=document.querySelector('#notice'); let current='pending';
 const api=async(path,options={})=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);let response;try{response=await fetch(path,{credentials:'same-origin',headers:{'Content-Type':'application/json',...(options.headers||{})},...options,signal:controller.signal});}finally{clearTimeout(timer);}let data={};try{data=await response.json()}catch{}if(!response.ok)throw new Error(data.error||'درخواست انجام نشد.');return data};
 const setMessage=(text)=>{notice.textContent=text};
 const render=items=>{list.replaceChildren();if(!items.length){const p=document.createElement('p');p.className='empty';p.textContent='گزارشی در این بخش وجود ندارد.';list.append(p);return;}
  for(const item of items){const card=document.createElement('article');card.className='report';const h=document.createElement('h2');h.textContent=item.title;card.append(h);const meta=document.createElement('div');meta.className='meta';for(const value of [item.reason,new Date(item.created_at*1000).toLocaleString('fa-IR'),item.slug]){const span=document.createElement('span');span.textContent=value;meta.append(span);}card.append(meta);const link=document.createElement('a');link.className='page-link';link.href='https://beshnas.github.io/business/'+encodeURIComponent(item.slug)+'/';link.target='_blank';link.rel='noopener';link.textContent='بازکردن صفحهٔ گزارش‌شده ↗';card.append(link);if(item.details){const p=document.createElement('p');p.className='details';p.textContent=item.details;card.append(p);}if(current==='pending'){const actions=document.createElement('div');actions.className='actions';const del=document.createElement('button');del.type='button';del.className='danger';del.textContent='حذف صفحه';del.addEventListener('click',async()=>{const typed=prompt('برای تأیید حذف دائمی فایل صفحه، نامک دقیق زیر را وارد کن:\n'+item.slug);if(typed!==item.slug){if(typed!==null)setMessage('نامک واردشده با صفحه مطابقت نداشت؛ حذف انجام نشد.');return;}if(!confirm('صفحهٔ «'+item.title+'» از مخزن beshnas/beshnas.github.io حذف و یک commit ثبت شود؟'))return;del.disabled=true;try{const result=await api('/api/admin/reports/'+encodeURIComponent(item.id)+'/delete',{method:'POST',body:JSON.stringify({confirm_slug:typed})});setMessage(result.message||'صفحه حذف شد.');await load();}catch(e){setMessage(e.message);del.disabled=false;}});const dismiss=document.createElement('button');dismiss.type='button';dismiss.className='quiet';dismiss.textContent='بستن گزارش';dismiss.addEventListener('click',async()=>{dismiss.disabled=true;try{const result=await api('/api/admin/reports/'+encodeURIComponent(item.id)+'/dismiss',{method:'POST',body:'{}'});setMessage(result.message||'گزارش بسته شد.');await load();}catch(e){setMessage(e.message);dismiss.disabled=false;}});actions.append(del,dismiss);card.append(actions);}list.append(card);}
 };
 async function load(){setMessage('در حال دریافت گزارش‌ها…');try{const data=await api('/api/admin/reports?status='+encodeURIComponent(current));render(data.reports||[]);setMessage('');}catch(e){setMessage(e.name==='AbortError'?'دریافت گزارش بیش از ۱۵ ثانیه طول کشید؛ فهرست اولیه همچنان نمایش داده می‌شود. صفحه را تازه کنید.':e.message);}}
 document.querySelectorAll('[data-status]').forEach(button=>button.addEventListener('click',()=>{current=button.dataset.status;document.querySelectorAll('[data-status]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));load();}));
 document.querySelector('#logout').addEventListener('click',async()=>{try{await api('/auth/logout',{method:'POST',body:'{}'});}finally{location.href='/admin';}});load();
})();
</script></body></html>`;
  return page(html, 200, nonce);
}

async function handleInstallComplete(request, env) {
  const url = new URL(request.url);
  const id = url.searchParams.get('installation_id');
  if (!id || !/^\d+$/.test(id)) return new Response('شناسهٔ نصب GitHub نامعتبر است.', { status: 400 });
  const config = await appConfig(env);
  if (!config) return new Response('برنامهٔ GitHub هنوز ثبت نشده است.', { status: 409 });
  try {
    const verified = await verifyInstallation(config, id);
    await storeAppConfig(verified, env);
    return Response.redirect(`${WORKER_ORIGIN}/setup`, 302);
  } catch (error) {
    return new Response(`اتصال انجام نشد: ${escapeHtml(error.message)}. نصب را لغو کن، فقط مخزن مجاز را انتخاب کن و دوباره تلاش کن.`, { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
}

async function handleRequest(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === '/health') return json({ ok: true, service: 'beshnas-moderation' });
  if (path === '/api/admin/session') {
    const origin = request.headers.get('Origin') || '';
    if (origin !== SITE_ORIGIN) return json({ authenticated: false }, 403);
    const headers = adminSessionCors(origin);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'GET') return json({ error: 'روش درخواست پشتیبانی نمی‌شود.' }, 405, headers);
    const login = await requireAdmin(request, env);
    if (login !== MANAGER_LOGIN) return json({ authenticated: false }, 401, headers);
    return json({ authenticated: true, login }, 200, headers);
  }
  if (path === '/api/reports') return reportHandler(request, env);
  if (path === '/setup' && request.method === 'GET') {
    try {
      await masterBytes(env);
      let config = await appConfig(env);
      if (!config) config = { state: await createState('github_app_manifest', env) };
      const nonce = randomToken(18);
      return setupHtml(config, nonce);
    } catch { return new Response('سامانهٔ راه‌اندازی هنوز آماده نشده است.', { status: 503 }); }
  }
  if (path === '/setup/app-callback' && request.method === 'GET') {
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    if (!await consumeState(state, 'github_app_manifest', env)) return new Response('درخواست راه‌اندازی منقضی یا نامعتبر است.', { status: 400 });
    if (!code) return new Response('کد ثبت برنامه دریافت نشد.', { status: 400 });
    try {
      const response = await fetch(`https://api.github.com/app-manifests/${encodeURIComponent(code)}/conversions`, { method: 'POST', headers: { 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'Beshnas-Moderation-Worker' } });
      const app = await response.json();
      const permissions = app.permissions || {};
      const onlyExpected = Object.entries(permissions).every(([key, value]) => (key === 'contents' && value === 'write') || (key === 'metadata' && value === 'read'));
      if (!response.ok || app.owner?.login !== GITHUB_OWNER || permissions.contents !== 'write' || !onlyExpected || !app.pem || !app.client_secret) {
        return new Response('برنامه ساخته نشد یا مالک/مجوزهای آن با تنظیمات امن مورد انتظار مطابقت ندارد. هیچ دسترسی ذخیره نشد.', { status: 400 });
      }
      await storeAppConfig({ id: app.id, slug: app.slug, client_id: app.client_id, client_secret: app.client_secret, pem: app.pem, owner: app.owner.login }, env);
      return Response.redirect(`${WORKER_ORIGIN}/setup`, 302);
    } catch { return new Response('ثبت امن اطلاعات برنامه انجام نشد. دوباره از صفحهٔ راه‌اندازی شروع کن.', { status: 503 }); }
  }
  if (path === '/setup/install-complete' && request.method === 'GET') return handleInstallComplete(request, env);
  if (path === '/auth/github/start' && request.method === 'GET') {
    const config = await appConfig(env);
    if (!config) return Response.redirect(`${WORKER_ORIGIN}/setup`, 302);
    const state = await createState('github_login', env);
    const authorize = new URL('https://github.com/login/oauth/authorize');
    authorize.searchParams.set('client_id', config.client_id);
    authorize.searchParams.set('redirect_uri', `${WORKER_ORIGIN}/auth/github/callback`);
    authorize.searchParams.set('state', state);
    authorize.searchParams.set('allow_signup', 'false');
    return Response.redirect(authorize.toString(), 302);
  }
  if (path === '/auth/github/callback' && request.method === 'GET') {
    const state = url.searchParams.get('state');
    const code = url.searchParams.get('code');
    if (!await consumeState(state, 'github_login', env)) return new Response('ورود نامعتبر یا منقضی است.', { status: 400 });
    if (!code) return Response.redirect(`${WORKER_ORIGIN}/admin?login=failed`, 302);
    const config = await appConfig(env);
    if (!config) return Response.redirect(`${WORKER_ORIGIN}/setup`, 302);
    try {
      const tokenResponse = await fetch('https://github.com/login/oauth/access_token', { method: 'POST', headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ client_id: config.client_id, client_secret: config.client_secret, code, redirect_uri: `${WORKER_ORIGIN}/auth/github/callback`, state }) });
      const tokenData = await tokenResponse.json();
      if (!tokenResponse.ok || !tokenData.access_token) return new Response('ورود GitHub ناموفق بود.', { status: 401 });
      const userResponse = await fetch('https://api.github.com/user', { headers: { 'Authorization': `Bearer ${tokenData.access_token}`, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'Beshnas-Moderation-Worker' } });
      const user = await userResponse.json();
      if (!userResponse.ok || user.login !== MANAGER_LOGIN) return new Response(`این پنل فقط برای حساب ${MANAGER_LOGIN} است.`, { status: 403 });
      const signed = await signSession(user.login, env);
      return new Response(null, { status: 302, headers: { 'Location': `${WORKER_ORIGIN}/admin`, 'Set-Cookie': cookieHeader(signed, 8 * 60 * 60), 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
    } catch { return new Response('ورود GitHub موقتاً ممکن نشد.', { status: 503 }); }
  }
  if (path === '/auth/logout' && request.method === 'POST') {
    if (!isSameOriginPost(request)) return json({ error: 'درخواست نامعتبر است.' }, 403);
    return json({ ok: true }, 200, { 'Set-Cookie': clearCookieHeader() });
  }
  if (path === '/admin' && request.method === 'GET') {
    const login = await requireAdmin(request, env);
    if (login) return adminHtml(login, env);
    const config = await appConfig(env);
    if (!config?.installation_id) return Response.redirect(`${WORKER_ORIGIN}/setup`, 302);
    return new Response(`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>ورود مدیر</title><style>body{font:16px Tahoma,sans-serif;background:#f7f8f5;color:#10233f;padding:24px}.card{max-width:600px;margin:10vh auto;background:white;padding:28px;border-radius:18px;line-height:2}a{display:inline-block;padding:12px 18px;background:#10233f;color:#d8f36a;border-radius:10px;text-decoration:none;font-weight:bold}</style><section class="card"><h1>پنل خصوصی گزارش‌ها</h1><p>برای ورود، با حساب GitHub <b>${MANAGER_LOGIN}</b> احراز هویت شو. حساب‌های دیگر اجازهٔ ورود ندارند.</p><a href="/auth/github/start">ورود با GitHub</a></section>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" } });
  }
  if (path === '/api/admin/reports' && request.method === 'GET') {
    if (!await requireAdmin(request, env)) return json({ error: 'برای مشاهدهٔ گزارش‌ها باید وارد شوی.' }, 401);
    const status = url.searchParams.get('status') || 'pending';
    if (!['pending', 'dismissed', 'deleted'].includes(status)) return json({ error: 'فیلتر نامعتبر است.' }, 400);
    const result = await env.MODERATION_DB.prepare('SELECT id, slug, title, reason, details, status, created_at FROM reports WHERE status = ? ORDER BY created_at DESC LIMIT 200').bind(status).all();
    return json({ reports: result.results || [] });
  }
  const actionMatch = path.match(/^\/api\/admin\/reports\/([0-9a-f-]{36})\/(delete|dismiss)$/i);
  if (actionMatch && request.method === 'POST') {
    const login = await requireAdmin(request, env);
    if (login !== MANAGER_LOGIN) return json({ error: 'دسترسی مدیر لازم است.' }, 401);
    if (!isSameOriginPost(request)) return json({ error: 'درخواست نامعتبر است.' }, 403);
    const [, reportId, action] = actionMatch;
    const report = await env.MODERATION_DB.prepare('SELECT id, slug, title, status FROM reports WHERE id = ?').bind(reportId).first();
    if (!report) return json({ error: 'گزارش پیدا نشد.' }, 404);
    if (report.status !== 'pending') return json({ error: 'این گزارش قبلاً بررسی شده است.' }, 409);
    if (action === 'dismiss') {
      const now = Math.floor(Date.now() / 1000);
      await env.MODERATION_DB.batch([
        env.MODERATION_DB.prepare('UPDATE reports SET status = \'dismissed\' WHERE id = ? AND status = \'pending\'').bind(reportId),
        env.MODERATION_DB.prepare('INSERT INTO moderation_audit (id, report_id, action, admin_login, created_at, commit_sha) VALUES (?, ?, \'dismissed\', ?, ?, NULL)').bind(crypto.randomUUID(), reportId, login, now)
      ]);
      return json({ ok: true, message: 'گزارش بسته شد؛ صفحه حذف نشد.' });
    }
    let input;
    try { input = await request.json(); } catch { return json({ error: 'درخواست JSON نامعتبر است.' }, 400); }
    if (!safeSlug(report.slug) || input.confirm_slug !== report.slug) return json({ error: 'نامک واردشده با صفحه مطابقت ندارد؛ حذف متوقف شد.' }, 400);
    const config = await appConfig(env);
    if (!config?.installation_id) return json({ error: 'GitHub App هنوز به مخزن مجاز متصل نشده است.' }, 503);
    let fileDeleted = false;
    try {
      const token = await createInstallationToken(config);
      const repoPath = `/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/_businesses/${report.slug}.md`;
      const { response: fileResponse, data: fileData } = await githubFetch(`${repoPath}?ref=main`, token);
      let commitSha = 'already-absent';
      if (fileResponse.status !== 404) {
        if (!fileResponse.ok || !fileData.sha) return json({ error: `خواندن فایل مخزن ناموفق بود (${fileResponse.status}).` }, 502);
        const deletion = await githubFetch(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/_businesses/${report.slug}.md`, token, 'DELETE', {
          message: `حذف صفحهٔ کسب‌وکار گزارش‌شده: ${report.slug} (گزارش ${reportId})`,
          sha: fileData.sha,
          branch: 'main'
        });
        if (!deletion.response.ok) return json({ error: `GitHub فایل را حذف نکرد (${deletion.response.status}).` }, 502);
        commitSha = deletion.data.commit?.sha || 'commit-created';
        fileDeleted = true;
      }
      const now = Math.floor(Date.now() / 1000);
      await env.MODERATION_DB.batch([
        env.MODERATION_DB.prepare('UPDATE reports SET status = \'deleted\' WHERE id = ? AND status = \'pending\'').bind(reportId),
        env.MODERATION_DB.prepare('INSERT INTO moderation_audit (id, report_id, action, admin_login, created_at, commit_sha) VALUES (?, ?, \'deleted\', ?, ?, ?)').bind(crypto.randomUUID(), reportId, login, now, commitSha)
      ]);
      return json({ ok: true, message: commitSha === 'already-absent' ? 'فایل صفحه از قبل در مخزن وجود نداشت؛ گزارش به‌عنوان حذف‌شده ثبت شد.' : 'صفحه از مخزن حذف شد و commit ثبت شد. انتشار GitHub Pages ممکن است چند دقیقه زمان ببرد.', commit_sha: commitSha });
    } catch (error) {
      return json({ error: fileDeleted ? 'صفحه در GitHub حذف شده، اما ثبت وضعیت گزارش کامل نشد. با تلاش دوباره، سامانه وجود نداشتن فایل را تشخیص می‌دهد و وضعیت را همگام می‌کند.' : (error.message || 'حذف از مخزن ناموفق بود.') }, 502);
    }
  }
  return json({ error: 'مسیر پیدا نشد.' }, 404);
}

export default {
  async fetch(request, env) {
    try { return await handleRequest(request, env); }
    catch (error) {
      return json({ error: 'خطای داخلی سرویس moderation.' }, 500);
    }
  }
};
