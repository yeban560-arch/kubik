'use strict';
const crypto = require('crypto');
const {mulberry32, shuffle} = require('../lib/model');
const {sign, verify} = require('../lib/token');
const {award, bearer} = require('../lib/award');
const MAPDATA = require('../lib/mapdata');

const FACES = ['L', 'R', 'B', 'U', 'D'];           /* F всегда на месте */
const CROSS = {L:[0,1], F:[1,1], R:[2,1], B:[3,1], U:[1,0], D:[1,2]};
const fail = (res, code, msg) => res.status(code).json({error: msg});

/* Задание по seed: какое окно карты, какой кусок лежит на какой грани, как называются кусочки. */
function buildTask(seed, lvl){
  const rng = mulberry32(seed);
  const key = lvl ? 'hard' : 'easy';
  const list = MAPDATA.win[key], cw = MAPDATA.cw[key];
  const w = list[Math.floor(rng() * list.length)];
  const rect = {};
  ['L','F','R','B','U','D'].forEach(f => { rect[f] = [w[0] + CROSS[f][0] * cw, w[1] + CROSS[f][1] * cw, cw, cw]; });
  /* кусочки называются случайно: по имени нельзя понять, какой куда */
  const names = shuffle(FACES.map((_, k) => 'p' + (k + 1)), rng);
  const idOf = {}, faceOf = {};
  FACES.forEach((f, k) => { idOf[f] = names[k]; faceOf[names[k]] = f; });
  const order = shuffle(FACES.slice(), rng).map(f => idOf[f]);
  return {rect, idOf, faceOf, order};
}
function cleanPlaced(p){
  const out = {};
  for (const f of FACES){
    const v = p && p[f];
    if (v == null){ out[f] = null; continue; }
    if (typeof v.id !== 'string' || !Number.isInteger(v.r)) return null;
    out[f] = {id: v.id, r: ((v.r % 4) + 4) % 4};
  }
  return out;
}
async function finish(req, res, tok, extra){
  const ms = Date.now() - tok.t;
  const a = await award(bearer(req), 'map', tok.l ? '0' : '2', tok.h, ms);
  return res.status(200).json({won: true, ms, hints: tok.h, errors: tok.e || 0, coins: a.coins, awardError: a.error || null,
    token: sign({...tok, d: 1}), ...extra});
}

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return fail(res, 405, 'POST only');
    const b = req.body || {};

    if (b.action === 'new'){
      const lvl = Number(b.level) ? 1 : 0;
      const seed = crypto.randomInt(100000, 1000000);
      const t = buildTask(seed, lvl);
      return res.status(200).json({
        token: sign({g: 'map', s: seed, l: lvl, t: Date.now(), h: 0, e: 0, d: 0}),
        rect: t.rect,                                   /* что нарисовано на 6 гранях кубика */
        pieces: t.order.map(id => ({id, rect: t.rect[t.faceOf[id]]}))  /* кусочки внизу */
      });
    }

    const tok = verify(b.token);
    if (!tok || tok.g !== 'map') return fail(res, 401, 'Задание устарело — нажми «Заново».');

    if (b.action === 'reveal'){            /* «Ответ»: показать правильную раскладку, монеты не начисляются */
      const tk = buildTask(tok.s, tok.l);
      const answer = {};
      FACES.forEach(f => { answer[f] = {id: tk.idOf[f], r: 0}; });
      return res.status(200).json({answer, token: sign({...tok, d: 1})});
    }

    if (tok.d) return fail(res, 409, 'Уже завершено — нажми «Заново».');
    const t = buildTask(tok.s, tok.l);
    const placed = cleanPlaced(b.placed);
    if (!placed) return fail(res, 400, 'bad placed');

    if (b.action === 'check'){
      const bad = {}; let nb = 0, empty = 0, nw = 0, nr = 0;
      for (const f of FACES){
        const p = placed[f];
        if (!p) empty++;
        else if (t.faceOf[p.id] !== f){ bad[f] = 'wrong'; nb++; nw++; }
        else if (p.r !== 0){ bad[f] = 'rot'; nb++; nr++; }
      }
      if (!nb && !empty) return finish(req, res, tok, {});
      const nxt = {...tok, e: (tok.e || 0) + nb};
      return res.status(200).json({won: false, bad, nb, nw, nr, empty, errors: nxt.e, token: sign(nxt)});
    }

    if (b.action === 'hint'){
      const next = {...tok, h: tok.h + 1};
      const sel = typeof b.sel === 'string' ? b.sel : null;
      if (sel && t.faceOf[sel]){          /* выбран кусочек: показать, в какую клетку он идёт */
        return res.status(200).json({mode: 'cell', cell: t.faceOf[sel], hints: next.h, token: sign(next)});
      }
      const pool = FACES.filter(f => !placed[f] || t.faceOf[placed[f].id] !== f || placed[f].r !== 0);
      if (!pool.length) return res.status(200).json({mode: 'none', token: sign(tok)});
      const f = pool[crypto.randomInt(pool.length)];
      return res.status(200).json({mode: 'place', cell: f, id: t.idOf[f], hints: next.h, token: sign(next)});
    }

    return fail(res, 400, 'bad action');
  } catch (e) {
    return fail(res, 500, 'server: ' + (e && e.message || e));
  }
};
