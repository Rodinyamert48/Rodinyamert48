// Topluluk yilan oyunu: her issue bir hamle. Bagimlilik yok (Node 18+).
// Kullanim: node play.js          -> ISSUE_TITLE / ISSUE_USER ortam degiskenlerinden hamle oynar
//           node play.js --init   -> oyunu sifirdan kurar (state.json, board.svg, README blogu)
const fs = require('fs');
const path = require('path');

const REPO = process.env.GITHUB_REPOSITORY || 'Rodinyamert48/Rodinyamert48';
const STATE_PATH = '.github/snake/state.json';
const BOARD_PATH = 'snake/board.svg';
const README_PATH = 'README.md';
const W = 20, H = 14, CELL = 20, HEAD = 34;

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };

function placeFood(s) {
  const occ = new Set(s.snake.map((p) => p.join(',')));
  const free = [];
  for (let x = 0; x < s.w; x++) for (let y = 0; y < s.h; y++) if (!occ.has(x + ',' + y)) free.push([x, y]);
  return free.length ? free[Math.floor(Math.random() * free.length)] : null;
}

function newState(best, last) {
  const s = { w: W, h: H, snake: [[5, 7], [4, 7], [3, 7]], dir: 'right', food: null, score: 0, best: best || 0, moves: 0, last: last || '-' };
  s.food = placeFood(s);
  return s;
}

function play(s, cmd, user) {
  if (cmd === 'restart') {
    return { state: newState(s.best, user), msg: '🔄 Oyun yeniden başlatıldı. Hamle sırası sende!' };
  }
  const dir = OPP[s.dir] === cmd ? s.dir : cmd; // geri donus yok, mevcut yone devam
  const [dx, dy] = DIRS[dir];
  const head = s.snake[0];
  const nh = [(head[0] + dx + s.w) % s.w, (head[1] + dy + s.h) % s.h]; // duvarlardan geciliyor
  const eating = nh[0] === s.food[0] && nh[1] === s.food[1];
  const body = eating ? s.snake : s.snake.slice(0, -1);
  if (body.some((p) => p[0] === nh[0] && p[1] === nh[1])) {
    const n = newState(Math.max(s.best, s.score), user);
    return { state: n, msg: `💀 Yılan kendine çarptı! Skor: **${s.score}**. Yeni oyun başladı, tekrar dene!` };
  }
  const ns = { ...s, snake: [nh, ...(eating ? s.snake : s.snake.slice(0, -1))], dir, moves: s.moves + 1, last: user };
  let msg = `✅ Hamle oynandı: **${dir}**. Skor: **${ns.score}**.`;
  if (eating) {
    ns.score = s.score + 1;
    ns.best = Math.max(ns.best, ns.score);
    ns.food = placeFood(ns);
    msg = `🍎 Yem yendi! Skor: **${ns.score}**.`;
    if (!ns.food) return { state: newState(ns.best, user), msg: `🏆 Tahta doldu, oyun kazanıldı! Skor: **${ns.score}**. Yeni oyun başladı.` };
  }
  return { state: ns, msg };
}

function renderSvg(s) {
  const w = s.w * CELL, h = s.h * CELL + HEAD;
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`);
  out.push(`<rect width="${w}" height="${h}" rx="10" fill="#0D1117"/>`);
  out.push(`<text x="12" y="22" font-family="monospace" font-size="13" fill="#00FF88">Skor: ${s.score}   En iyi: ${s.best}   Son hamle: @${s.last}</text>`);
  out.push(`<defs><pattern id="g" width="${CELL * 2}" height="${CELL * 2}" patternUnits="userSpaceOnUse"><rect width="${CELL * 2}" height="${CELL * 2}" fill="#161B22"/><rect width="${CELL}" height="${CELL}" fill="#1C2128"/><rect x="${CELL}" y="${CELL}" width="${CELL}" height="${CELL}" fill="#1C2128"/></pattern></defs>`);
  out.push(`<rect x="0" y="${HEAD}" width="${w}" height="${s.h * CELL}" fill="url(#g)"/>`);
  const [fx, fy] = s.food;
  out.push(`<circle cx="${fx * CELL + CELL / 2}" cy="${HEAD + fy * CELL + CELL / 2}" r="${CELL / 2 - 3}" fill="#FF4D6D"/>`);
  s.snake.forEach(([x, y], i) => {
    out.push(`<rect x="${x * CELL + 1}" y="${HEAD + y * CELL + 1}" width="${CELL - 2}" height="${CELL - 2}" rx="4" fill="${i === 0 ? '#00FF88' : '#00C46A'}"/>`);
  });
  out.push('</svg>');
  return out.join('\n');
}

function renderBlock(s) {
  const link = (cmd, label) => {
    const body = encodeURIComponent('Sadece "Submit new issue" butonuna bas. Hamle otomatik oynanacak ve bu issue kapanacak.');
    return `<a href="https://github.com/${REPO}/issues/new?title=snake%3A${cmd}&body=${body}"><kbd>&nbsp;${label}&nbsp;</kbd></a>`;
  };
  return [
    '<!--SNAKE:START-->',
    '<div align="center">',
    `<img src="https://raw.githubusercontent.com/${REPO}/main/snake/board.svg?v=${Date.now()}" alt="Yılan oyunu" width="400"/>`,
    '<br>',
    `${link('up', '⬆️ Yukarı')} ${link('left', '⬅️ Sol')} ${link('down', '⬇️ Aşağı')} ${link('right', '➡️ Sağ')} ${link('restart', '🔄 Yeniden başlat')}`,
    '<br><sub>Bir butona tıkla → "Submit new issue" de → yılan bir adım ilerler. Yemi ye, kendine çarpma!</sub>',
    '</div>',
    '<!--SNAKE:END-->',
  ].join('\n');
}

function writeAll(s) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.mkdirSync(path.dirname(BOARD_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(s) + '\n');
  fs.writeFileSync(BOARD_PATH, renderSvg(s) + '\n');
  if (fs.existsSync(README_PATH)) {
    const md = fs.readFileSync(README_PATH, 'utf8');
    const re = /<!--SNAKE:START-->[\s\S]*?<!--SNAKE:END-->/;
    if (re.test(md)) fs.writeFileSync(README_PATH, md.replace(re, () => renderBlock(s)));
  }
}

function main() {
  if (process.argv.includes('--init')) {
    writeAll(newState(0, '-'));
    return;
  }
  const msgFile = path.join(process.env.RUNNER_TEMP || '/tmp', 'snake-msg.txt');
  const title = (process.env.ISSUE_TITLE || '').trim().toLowerCase();
  const m = /^snake:(up|down|left|right|restart)$/.exec(title);
  if (!m) {
    fs.writeFileSync(msgFile, '❌ Geçersiz hamle. Geçerli başlıklar: snake:up, snake:down, snake:left, snake:right, snake:restart');
    return;
  }
  const user = (process.env.ISSUE_USER || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 39) || 'ziyaretci';
  const s = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  const { state, msg } = play(s, m[1], user);
  writeAll(state);
  fs.writeFileSync(msgFile, msg + '\n\nTahtayı profilde gör: https://github.com/' + REPO.split('/')[0]);
}

main();
