/* Начисление монет делает СЕРВЕР: вызывает твою функцию award в Supabase от имени игрока (по его JWT). */
'use strict';
const SB_URL = process.env.SUPABASE_URL || 'https://dgnuyfivfiywuiuddcku.supabase.co';
const SB_KEY = process.env.SUPABASE_KEY || 'sb_publishable_dxHulWDPPhv9sPN96w1SWw_8oZUCCQ7';

async function award(jwt, game, level, hints, ms){
  if (!jwt) return {coins: 0, skipped: 'no-login'};
  try {
    const r = await fetch(SB_URL + '/rest/v1/rpc/award', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + jwt},
      body: JSON.stringify({p_game: game, p_level: String(level), p_hints: hints, p_ms: ms})
    });
    if (!r.ok) return {coins: 0, error: (await r.text()).slice(0, 200)};
    const n = await r.json();
    return {coins: typeof n === 'number' ? n : 0};
  } catch (e) { return {coins: 0, error: String(e.message || e)}; }
}
const bearer = req => { const h = req.headers.authorization || ''; return h.startsWith('Bearer ') ? h.slice(7) : null; };
module.exports = {award, bearer};
