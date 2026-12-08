/* Модель кубика — ТОЛЬКО на сервере. Клиент получает готовые цвета и ничего не вычисляет. */
'use strict';

const FACE_KEYS = ['U', 'D', 'F', 'B', 'L', 'R'];
const key = (...fs) => fs.slice().sort().join('');

function mulberry32(a){
  return function(){
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rng){
  for (let i = arr.length - 1; i > 0; i--){
    const j = Math.floor(rng() * (i + 1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

const SLOT_NAME = {};
['FLU','FUR','FRD','FDL','BUL','BRU','BDR','BLD',
 'FU','FR','FD','FL','BU','BR','BD','BL','UR','UL','DR','DL']
  .forEach(n => { SLOT_NAME[key(...n.split(''))] = n; });

const CORNER_CYCLE = {
  FLU: ['F','L','U'], FRU: ['F','U','R'], DFR: ['F','R','D'], DFL: ['F','D','L'],
  BLU: ['B','U','L'], BRU: ['B','R','U'], BDR: ['B','D','R'], BDL: ['B','L','D']
};
const EDGE_DEFS = [
  ['F','U'], ['F','R'], ['F','D'], ['F','L'],
  ['B','U'], ['B','R'], ['B','D'], ['B','L'],
  ['U','L'], ['U','R'], ['D','L'], ['D','R']
];
const CORNER_DEFS = [
  ['F','L','U'], ['F','U','R'], ['F','R','D'], ['F','D','L'],
  ['B','U','L'], ['B','R','U'], ['B','D','R'], ['B','L','D']
];
const EDGE_SLOTS   = EDGE_DEFS.map(d => key(...d));
const CORNER_SLOTS = CORNER_DEFS.map(d => key(...d));

function facesAtPoint(p){
  const out = [];
  const lo = ['L','D','F'], hi = ['R','U','B'];
  for (let k = 0; k < 3; k++){
    if (p[k] === 0) out.push(lo[k]);
    else if (p[k] === 2) out.push(hi[k]);
  }
  return out.sort().join('');
}
function cube3d(face, i, j){
  switch (face){
    case 'F': return [2 - i, j, 0];
    case 'R': return [2, 2 - i, 2 - j];
    case 'U': return [i, 2, 2 - j];
    case 'D': return [2 - j, 0, i];
    case 'B': return [2 - j, i, 2];
    case 'L': return [0, 2 - j, 2 - i];
  }
  throw new Error('face ' + face);
}
function net3d(face, col, row, topCol, botCol){
  switch (face){
    case 'L': return [0, 2 - row, 2 - col];
    case 'F': return [col, 2 - row, 0];
    case 'R': return [2, 2 - row, col];
    case 'B': return [2 - col, 2 - row, 2];
    case 'U': return [
      [2 - row, 2, 2 - col], [col, 2, 2 - row], [row, 2, col], [2 - col, 2, row]
    ][topCol];
    case 'D': return [
      [row, 0, 2 - col], [col, 0, row], [2 - row, 0, col], [2 - col, 0, 2 - row]
    ][botCol];
  }
  throw new Error('face ' + face);
}
function slotCycle(slot){
  return slot.length === 2 ? SLOT_NAME[slot].split('') : CORNER_CYCLE[slot];
}
function colorOf(slot, face, placement){
  if (slot.length === 1) return face;
  const p = placement[slot];
  const cyc = slotCycle(slot);
  const idx = cyc.indexOf(face);
  return p.elem[(idx + p.orient) % cyc.length];
}
function generatePlacement(rng){
  const edges = shuffle(EDGE_DEFS.map(d => d.slice()), rng);
  const corners = shuffle(CORNER_DEFS.map(d => d.slice()), rng);
  const placement = {};
  EDGE_SLOTS.forEach((s, k) => { placement[s] = {elem: edges[k], orient: Math.floor(rng() * 2)}; });
  CORNER_SLOTS.forEach((s, k) => { placement[s] = {elem: corners[k], orient: Math.floor(rng() * 3)}; });
  return placement;
}
function solvedPlacement(){
  const placement = {};
  EDGE_SLOTS.forEach((s, k) => { placement[s] = {elem: EDGE_DEFS[k].slice(), orient: 0}; });
  CORNER_SLOTS.forEach((s, k) => { placement[s] = {elem: CORNER_DEFS[k].slice(), orient: 0}; });
  return placement;
}
const VALID_PAIRS = [[1,1],[0,0],[2,2],[3,3],[0,1],[1,0],[2,3],[3,2],[0,3],[3,0]];

/* Задание целиком по seed и уровню. Детерминировано: из токена всегда восстанавливается то же самое. */
function buildTask(seed, level){
  const rng = mulberry32(seed);
  const easy = level === '2';
  const placement = easy ? solvedPlacement() : generatePlacement(rng);
  const rndPair = VALID_PAIRS[Math.floor(rng() * VALID_PAIRS.length)];
  const pair = easy ? [1, 1] : rndPair;
  const topCol = pair[0], botCol = pair[1];

  const answer = {};
  for (const face of FACE_KEYS){
    const grid = [];
    for (let j = 0; j < 3; j++){
      const row = [];
      for (let i = 0; i < 3; i++){
        row.push(colorOf(facesAtPoint(net3d(face, i, j, topCol, botCol)), face, placement));
      }
      grid.push(row);
    }
    answer[face] = grid;
  }

  const faces = FACE_KEYS.slice();
  shuffle(faces, rng);
  const locked = faces.slice(0, Number(level));

  /* цвета всех 54 стикеров 3D-кубика: ключ «слот|грань» */
  const cube = {};
  for (const face of FACE_KEYS)
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++){
      const slot = facesAtPoint(cube3d(face, i, j));
      cube[slot + '|' + face] = colorOf(slot, face, placement);
    }
  return {answer, topCol, botCol, locked, cube};
}

module.exports = {FACE_KEYS, buildTask, mulberry32, shuffle};
