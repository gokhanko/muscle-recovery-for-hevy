/**
 * Hevy OAuth — jeton alışverişi (planci.app/rest "Kas Toparlanma")
 *
 * Neden Edge Function: Hevy'nin /api/token uç noktası client_secret ister; bu
 * sır tarayıcıya inemez (Developer Terms §3). Fonksiyon durum tutmaz: hiçbir
 * jetonu ya da Hevy verisini saklamaz, yalnızca kodu/yenileme jetonunu Hevy'ye
 * iletip yanıtı istemciye döndürür. Jetonlar kullanıcının tarayıcısında kalır,
 * API çağrıları tarayıcıdan doğrudan api.hevyapp.com'a gider.
 *
 * İstekler (POST, JSON):
 *   { action: 'config' }                      → { client_id }
 *   { action: 'exchange', code }              → { access_token, refresh_token, expires_in, user_id, username }
 *   { action: 'refresh', refresh_token }      → { access_token, refresh_token, expires_in }
 *
 * Ortam: HEVY_CLIENT_ID, HEVY_CLIENT_SECRET (bkz. deploy/hevy-oauth-sunucu.sh)
 */

const TOKEN_URL = 'https://hevy.com/api/token';
const CLIENT_ID = Deno.env.get('HEVY_CLIENT_ID') ?? '';
const CLIENT_SECRET = Deno.env.get('HEVY_CLIENT_SECRET') ?? '';

/** Yalnız bu kökenlerden gelen tarayıcı istekleri kabul edilir. */
const ALLOWED = [/^https:\/\/planci\.app$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];

function corsFor(origin: string | null): Record<string, string> {
    const ok = !!origin && ALLOWED.some((r) => r.test(origin));
    return {
        'Access-Control-Allow-Origin': ok ? origin! : 'https://planci.app',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        Vary: 'Origin'
    };
}

const json = (cors: Record<string, string>, body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
        status,
        headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
    });

async function token(params: Record<string, string>) {
    const res = await fetch(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: new URLSearchParams({ ...params, client_id: CLIENT_ID, client_secret: CLIENT_SECRET })
    });
    const text = await res.text();
    let data: Record<string, unknown> = {};
    try { data = text ? JSON.parse(text) : {}; } catch { /* düz metin hata */ }
    return { status: res.status, ok: res.ok, data, text };
}

Deno.serve(async (req) => {
    const origin = req.headers.get('Origin');
    const cors = corsFor(origin);
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    if (req.method !== 'POST') return json(cors, { error: 'method_not_allowed' }, 405);
    // Tarayıcı dışı (Origin'siz) isteklere de izin var, ama yabancı bir siteden gelen tarayıcı isteğine yok.
    if (origin && !ALLOWED.some((r) => r.test(origin))) return json(cors, { error: 'forbidden_origin' }, 403);
    if (!CLIENT_ID || !CLIENT_SECRET) return json(cors, { error: 'not_configured' }, 503);

    let body: Record<string, unknown> = {};
    try { body = await req.json(); } catch { return json(cors, { error: 'bad_json' }, 400); }
    const action = String(body.action ?? '');

    if (action === 'config') return json(cors, { client_id: CLIENT_ID });

    if (action === 'exchange') {
        const code = String(body.code ?? '');
        if (!code || code.length > 512) return json(cors, { error: 'bad_code' }, 400);
        const r = await token({ grant_type: 'authorization_code', code });
        if (!r.ok) {
            console.warn('hevy-oauth exchange', r.status, r.text.slice(0, 200));
            return json(cors, { error: 'exchange_failed', status: r.status }, 400);
        }
        const d = r.data;
        return json(cors, {
            access_token: d.access_token, refresh_token: d.refresh_token, expires_in: d.expires_in,
            user_id: d.user_id, username: d.username ?? null
        });
    }

    if (action === 'refresh') {
        const rt = String(body.refresh_token ?? '');
        if (!rt || rt.length > 2048) return json(cors, { error: 'bad_refresh_token' }, 400);
        const r = await token({ grant_type: 'refresh_token', refresh_token: rt });
        if (!r.ok) {
            console.warn('hevy-oauth refresh', r.status, r.text.slice(0, 200));
            // 400/401: yenileme jetonu geçersiz/iptal → istemci yeniden bağlanmalı
            return json(cors, { error: 'refresh_failed', status: r.status }, r.status >= 500 ? 502 : 401);
        }
        const d = r.data;
        return json(cors, { access_token: d.access_token, refresh_token: d.refresh_token, expires_in: d.expires_in });
    }

    return json(cors, { error: 'unknown_action' }, 400);
});
