'use strict';
const crypto = require('crypto');
const {FACE_KEYS, buildTask} = require('../lib/model');
const {sign, verify} = require('../lib/token');
const {award, bearer} = require('../lib/award');

const LEVELS = ['2', '1', '0'];
const isColor = c => c === null || FACE_KEYS.includes(c);

function cleanPaint(p){
  if (!p || typeof p !== 'object') return null;
  const out = {};
  for (const f of FACE_KEYS){
    const g = p[f];
    if (!Array.isArray(g) || g.length !== 3) return null;
    out[f] = g.map(r => {
      if (!Array.isArray(r) || r.length !== 3 || !r.every(isColor)) return null;
      return r.slice();
    });
    if (out[f].some(r => r === null)) return null;
  }
  return out;
}
const fail = (res, code, msg) => res.status(code).json({error: msg});

async function finish(req, res, tok, task, extra){
  const ms = Date.now() - tok.t;
  const next = {...tok, d: 1};
  const a = await award(bearer(req), 'plain', tok.l, tok.h, ms);
  return res.status(200).json({
    won: true, ms, hints: tok.h, errors: tok.e, coins: a.coins, awardError: a.error || null,
    token: sign(next), ...extra
  });
}

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return fail(res, 405, 'POST only');
    const b = req.body || {};

    if (b.action === 'new'){
      const level = String(b.level);
      if (!LEVELS.includes(level)) return fail(res, 400, 'bad level');
      const seed = crypto.randomInt(100000, 1000000);
      const task = buildTask(seed, level);
      const lockedPaint = {};
      task.locked.forEach(f => { lockedPaint[f] = task.answer[f]; });
      const token = sign({g: 'plain', s: seed, l: level, t: Date.now(), h: 0, e: 0, d: 0});
      return res.status(200).json({
        token, level, topCol: task.topCol, botCol: task.botCol,
        locked: task.locked, lockedPaint, cube: task.cube
      });
    }

    const tok = verify(b.token);
    if (!tok || tok.g !== 'plain') return fail(res, 401, 'Задание устарело — нажми «Новое задание».');
    const task = buildTask(tok.s, tok.l);
    const locked = new Set(task.locked);

    if (b.action === 'reveal'){
      const answer = {};
      FACE_KEYS.forEach(f => { if (!locked.has(f)) answer[f] = task.answer[f]; });
      return res.status(200).json({answer, token: sign({...tok, d: 1})});
    }

    if (tok.d) return fail(res, 409, 'Задание уже завершено — нажми «Новое задание».');
    const paint = cleanPaint(b.paint);
    if (!paint) return fail(res, 400, 'bad paint');

    if (b.action === 'check'){
      const wrong = []; let empty = 0;
      for (const f of FACE_KEYS){
        if (locked.has(f)) continue;
        for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++){
          const cur = paint[f][j][i];
          if (!cur) empty++;
          else if (cur !== task.answer[f][j][i]) wrong.push([f, i, j]);
        }
      }
      if (!wrong.length && !empty) return finish(req, res, tok, task, {});
      const next = {...tok, e: tok.e + wrong.length};
      return res.status(200).json({won: false, wrong, empty, errors: next.e, token: sign(next)});
    }

    if (b.action === 'hint'){
      const pool = [];
      for (const f of FACE_KEYS){
        if (locked.has(f)) continue;
        for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++)
          if (paint[f][j][i] !== task.answer[f][j][i]) pool.push([f, i, j]);
      }
      if (!pool.length) return res.status(200).json({none: true, token: sign(tok)});
      const [f, i, j] = pool[crypto.randomInt(pool.length)];
      paint[f][j][i] = task.answer[f][j][i];
      const next = {...tok, h: tok.h + 1};
      const cell = {cell: [f, i, j], color: task.answer[f][j][i], hints: next.h};
      const stillWrong = pool.length - 1;
      if (!stillWrong) return finish(req, res, next, task, cell);
      return res.status(200).json({won: false, ...cell, token: sign(next)});
    }

    return fail(res, 400, 'bad action');
  } catch (e) {
    return fail(res, 500, 'server: ' + (e && e.message || e));
  }
};
