// Pega-Ladrão — arte em pixel art: fonte de 3x5, personagens, obstáculos e o cenário da loja.
// Tudo é desenhado aqui mesmo, pixel a pixel, a partir de mapas de letras (sem imagens externas).
// Copyright (C) 2026 Anderson Höfelmann — GPL-3.0-or-later
import { WORLD_W, SURF, ESC, ELEV_X, EXIT_X, mulberry32 } from './game.js';

export const C = {
    out: '#141625', night: '#0f1430', night2: '#1a2147', star: '#d8e0ff', bld: '#232a4d', bld2: '#1b2140', win: '#ffd96a',
    wood: '#c49a5b', wood2: '#9a7340', wood3: '#e2bd80', steel: '#8c95a8', steel2: '#5f6779', steel3: '#c4cbd8', glass: '#8fd8ff', glass2: '#c9efff',
    lamp: '#fff2a8', yellow: '#ffd23f', orange: '#ff6a2b', red: '#ff4b3e', green: '#2fbf6a', green2: '#39d98a', blue: '#2453c9', cyan: '#39c8ff', purple: '#b26bff', white: '#ffffff', gray: '#a8b1c2',
};
// paredes de cada andar: cor, sombra, realce
const WALL = [['#2f5d55', '#284f49', '#3c7268'], ['#4b2f69', '#40285c', '#5c3a80'], ['#2e3c75', '#26326a', '#3b4a8c']];

export function canvas(w, h) {
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}

// ── fonte 3x5 (letras sem acento, como nos fliperamas antigos) ──
const FONT = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100',
    G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
    M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101',
    S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
    Y: '101101010010010', Z: '111001010100111',
    0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110',
    6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110',
    ':': '000010000010000', '.': '000000000000010', '!': '010010010000010', '-': '000000111000000', '/': '001001010100100', '?': '110001010000010',
    "'": '010010000000000', '+': '000010111010000', 'x': '000101010101000', 'o': '000010101010000', ',': '000000000010100', '%': '101001010100101',
    '<': '001010100010001', '>': '100010001010100', '$': '011110010011110', '*': '000101010101000', ' ': '000000000000000',
};
const strip = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function textWidth(s, scale = 1) { return strip(String(s)).length * 4 * scale - scale; }
/** Escreve um texto com a fonte de pixel. align: 'left' | 'center' | 'right'. shadow: cor da sombra (opcional). */
export function text(ctx, s, x, y, color, scale = 1, align = 'left', shadow = null) {
    s = strip(String(s)).toUpperCase().replace(/O(?=\s?ANDAR)/g, 'o');
    const w = textWidth(s, scale);
    let x0 = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
    y = Math.round(y);
    for (const pass of shadow ? [shadow, color] : [color]) {
        const off = pass === shadow && shadow ? scale : 0;
        ctx.fillStyle = pass;
        let cx = x0;
        for (const ch of s) {
            const g = FONT[ch] || FONT[ch.toUpperCase()] || FONT['?'];
            for (let i = 0; i < 15; i++) if (g[i] === '1') ctx.fillRect(cx + (i % 3) * scale + off, y + Math.floor(i / 3) * scale + off, scale, scale);
            cx += 4 * scale;
        }
    }
}

// ── sprites a partir de mapas de letras ──
function sprite(rows, pal) {
    const h = rows.length, w = Math.max(...rows.map((r) => r.length));
    const c = canvas(w, h), x = c.getContext('2d');
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const col = pal[r[i]]; if (col) { x.fillStyle = col; x.fillRect(i, j, 1, 1); } } });
    return { c, w, h, flip: flipOf(c, w, h) };
}
function flipOf(src, w, h) { const c = canvas(w, h), x = c.getContext('2d'); x.translate(w, 0); x.scale(-1, 1); x.drawImage(src, 0, 0); return c; }
/** Desenha um sprite com os pés em (x, yFeet), virado para a direita (dir 1) ou esquerda (-1). */
export function draw(ctx, s, x, yFeet, dir = 1) { ctx.drawImage(dir < 0 ? s.flip : s.c, Math.round(x - s.w / 2), Math.round(yFeet - s.h)); }

const GUARD_TOP = [
    '...OOOO....',
    '..OBBBBO...',
    '.OBBBBBBO..',
    '.OBYBBBOOOO',
    '..OSSSSO...',
    '..OSSSKO...',
    '..OSSSSO...',
    '...OSmO....',
    '.OOBBBBOO..',
    'OBBBBYBBBO.',
    'OSOBBBBOSO.',
    '.O.OBBBO.O.',
    '...ObbbbO..'];
const LEGS = {
    stand: ['...OdddO...', '...OdOdO...', '...OdOdO...', '...OdOdO...', '...OOOOOO..'],
    run1: ['...OdddO...', '..OddOddO..', '.OddO.OdO..', '.OdO...OdO.', '.OO....OOO.'],
    run2: ['...OdddO...', '...OddO....', '...OdddO...', '...OdOO....', '...OOOO....'],
    run3: ['...OdddO...', '...OdOdO...', '..OdO.OdO..', '..OdO..OdO.', '..OO...OOO.'],
    jump: ['...OdddO...', '..OddOddO..', '..OdO.OdO..', '..OOO..OOO.'],
};
const GUARD_PAL = { O: C.out, B: C.blue, Y: C.yellow, S: '#e0a878', K: C.out, m: '#7a4a2a', b: '#1c2238', d: '#1c2a55', W: '#fff6a0' };
const THIEF_TOP = [
    '.....OOOO...',
    '....OGGGGO..',
    '...OGGGGGGO.',
    '...OGkkkkGO.',
    '....OkEkEO..',
    '....OSSSSO..',
    '.OOOOGGGGO..',
    'OsssOGGGGGO.',
    'Os$sOGGGGGO.',
    'OsssOGGGGO..',
    '.OOO.OGGGO..',
    '.....OpppO..'];
const THIEF_PAL = { O: C.out, G: C.green, k: '#1c2238', E: C.white, S: '#e0a878', s: '#d9b57a', $: '#7a5a20', p: '#3a3f52', d: '#3a3f52' };
const sh = (rows, n) => rows.map((r) => '.'.repeat(n) + r);

export const SPR = {};
export function buildSprites() {
    for (const [k, legs] of Object.entries(LEGS)) {
        SPR['guard_' + k] = sprite([...GUARD_TOP, ...legs], GUARD_PAL);
        SPR['thief_' + k] = sprite([...THIEF_TOP, ...sh(legs, 1)], THIEF_PAL);
    }
    SPR.guard_duck = sprite([...GUARD_TOP.slice(0, 7), '.OOBBBBOO..', 'OBBBBYBBBO.', 'OSddddddSO.', '.OdO..OdO..', '.OOO..OOO..'], GUARD_PAL);
    SPR.guard_stun = sprite([...GUARD_TOP.slice(0, 4), '..OSSSSO...', '..OxSxSO...', '..OSSSSO...', '...OSoO....', ...GUARD_TOP.slice(8), ...LEGS.stand], { ...GUARD_PAL, x: C.out, o: C.out });
    SPR.guard_ride = sprite([...GUARD_TOP, ...LEGS.stand], GUARD_PAL);
    SPR.cart = sprite(['W..........', '.W.........', '.WWWWWWWWWW', '.WsWsWsWsW.', '.WWWWWWWWW.', '..W.....W..', '.OOO...OOO.'], { W: '#d7dbe4', s: '#6b7590', O: C.out });
    SPR.ball1 = sprite(['.OOOO.', 'OrrwwO', 'OrrwwO', 'OwwrrO', 'OwwrrO', '.OOOO.'], { O: C.out, r: C.red, w: C.white });
    SPR.ball2 = sprite(['.OOOO.', 'OwrrwO', 'OrwwrO', 'OrwwrO', 'OwrrwO', '.OOOO.'], { O: C.out, r: C.red, w: C.white });
    SPR.drone1 = sprite(['WWW.....WWW', '..O.....O..', '..OOOOOOO..', '..OoooooO..', '...OOrOO...'], { W: C.white, O: '#d7dbe4', o: C.orange, r: C.red });
    SPR.drone2 = sprite(['.W.......W.', '..O.....O..', '..OOOOOOO..', '..OoooooO..', '...OOOOO...'], { W: C.white, O: '#d7dbe4', o: C.orange });
    SPR.box = sprite(['OOOOOOOOO', 'OppppppPO', 'OpLLLLLpO', 'OpLpppLpO', 'OpLLLLLpO', 'OppppppPO', 'OpppppppO', 'OppppppPO', 'OOOOOOOOO'], { O: C.out, p: '#8b5cf6', P: '#6d45d6', L: '#c4a7ff' });
    SPR.bag = sprite(['.OOO.', '..O..', '.OsO.', 'Os$sO', 'OsssO', '.OOO.'], { O: C.out, s: '#d9b57a', $: '#7a5a20' });
    SPR.cap = sprite(['.OOOO.', 'OBBBBO', 'OBYBOOO', '.OOOO..'], { O: C.out, B: C.blue, Y: C.yellow });
    SPR.heli1 = sprite([
        'WWWWWWWWWWWWWWWWWWWWWWW......',
        '...........OO...............',
        '.......OOOOOOOOOOO..........',
        '.....OOgggggggggggOOOOOOOOOO',
        '....OgGGGGOgggggggggggggggggO',
        '....OgGGGGOgggggggggOOOOOOOO.',
        '....OgggggggggggggggO...OOO..',
        '.....OOOOOOOOOOOOOOO....OWO..',
        '.......O.......O........OOO..',
        '....OOOOOOOOOOOOOOOO.........'], { W: '#d7dbe4', O: C.out, g: '#3a3f52', G: C.glass });
    SPR.heli2 = sprite([
        '......WWWWWWWWWWWWW..........',
        '...........OO...............',
        '.......OOOOOOOOOOO..........',
        '.....OOgggggggggggOOOOOOOOOO',
        '....OgGGGGOgggggggggggggggggO',
        '....OgGGGGOgggggggggOOOOOOOO.',
        '....OgggggggggggggggO...OWO..',
        '.....OOOOOOOOOOOOOOO....OOO..',
        '.......O.......O.............',
        '....OOOOOOOOOOOOOOOO.........'], { W: '#d7dbe4', O: C.out, g: '#3a3f52', G: C.glass });
}

/** Quadro do personagem conforme o que ele está fazendo. */
export function frameOf(kind, c) {
    const p = kind + '_';
    if (kind === 'guard') {
        if (c.stun > 0) return SPR.guard_stun;
        if (c.mode === 'esc') return SPR.guard_ride;
        if (c.duck) return SPR.guard_duck;
        if (c.y > 0) return SPR.guard_jump;
        if (!c.moving) return SPR.guard_stand;
    } else {
        if (c.mode === 'esc') return SPR.thief_stand;
        if (c.y > 0) return SPR.thief_jump;
    }
    const f = ((Math.floor(c.anim * 10) % 4) + 4) % 4;
    return SPR[p + ['run1', 'run2', 'run3', 'run2'][f]];
}

// ── cenário fixo da loja (desenhado uma vez) ──
export function buildWorld() {
    const W = WORLD_W, H = 180;
    const cv = canvas(W, H), x = cv.getContext('2d');
    const rnd = mulberry32(7);
    const rect = (a, b, w, h, c) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
    const px = (a, b, c) => rect(a, b, 1, 1, c);
    const dither = (a, b, w, h, c, ph = 0) => { x.fillStyle = c; for (let j = b; j < b + h; j++) for (let i = a; i < a + w; i++) if ((i + j + ph) % 2 === 0) x.fillRect(i, j, 1, 1); };

    // ── telhado (10..32) ──
    rect(0, 10, W, 20, C.night); rect(0, 22, W, 8, C.night2);
    for (let i = 0; i < 70; i++) px(Math.floor(rnd() * W), 11 + Math.floor(rnd() * 9), C.star);
    for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) if ((i - 3) ** 2 + (j - 3) ** 2 <= 9) px(760 + i, 12 + j, '#f3efd2');
    px(762, 14, '#d9d2a8'); px(764, 16, '#d9d2a8');
    for (let bx = 0; bx < W;) {
        const w = 10 + Math.floor(rnd() * 14), h = 5 + Math.floor(rnd() * 9);
        rect(bx, 30 - h, w, h, (bx >> 3) % 2 ? C.bld : C.bld2);
        for (let wy = 30 - h + 1; wy < 29; wy += 2) for (let wx = bx + 2; wx < bx + w - 1; wx += 3) if (rnd() < 0.35) px(wx, wy, C.win);
        bx += w + Math.floor(rnd() * 3);
    }
    // parapeito, caixa d'água, ar-condicionado e antena
    rect(0, 28, W, 2, '#3b4262'); rect(0, 30, W, 2, C.steel2); rect(0, 30, W, 1, C.steel3);
    rect(180, 17, 16, 11, C.out); rect(181, 18, 14, 9, '#4a5163'); rect(181, 18, 14, 2, '#6b7590'); rect(184, 26, 2, 2, C.out); rect(190, 26, 2, 2, C.out);
    for (const ax of [300, 330, 680]) { rect(ax, 22, 18, 7, C.out); rect(ax + 1, 23, 16, 5, '#7d8596'); for (let k = 0; k < 4; k++) rect(ax + 3 + k * 4, 24, 2, 3, '#4a5163'); }
    rect(820, 12, 1, 17, C.steel3); px(820, 12, C.red); rect(817, 16, 7, 1, C.steel3);
    // heliponto
    const hx = EXIT_X - 30;
    rect(hx, 28, 60, 2, '#2b2f3d'); rect(hx + 2, 28, 56, 1, C.yellow);
    rect(hx + 26, 28, 2, 1, C.white); rect(hx + 31, 28, 2, 1, C.white);
    // ── andares ──
    const top = [122, 77, 32];
    for (let f = 0; f < 3; f++) {
        const y = top[f], [c1, c2, c3] = WALL[f], s = SURF[f];
        const h = s - y;
        rect(0, y, W, h, c1);
        rect(0, y, W, 2, '#1b2038'); dither(0, y + 2, W, 2, c2);
        rect(0, s - 11, W, 11, c2); rect(0, s - 11, W, 1, c3);
        for (let p = 20; p < W; p += 64) { rect(p, y + 2, 5, h - 2, c3); rect(p + 4, y + 2, 1, h - 2, c2); px(p + 1, y + 3, C.white); }
        for (let lx = 50; lx < W; lx += 64) {
            rect(lx - 1, y + 1, 7, 1, '#3a3f52'); rect(lx, y + 2, 5, 1, C.lamp);
            for (let d = 1; d < 9; d++) for (let i = lx - d; i < lx + 5 + d; i++) if ((i + d) % 2 === 0) px(i, y + 2 + d, d > 4 ? c3 : ['#7fb8a8', '#9b7fc4', '#8a93c8'][f]);
        }
        // piso de madeira (laje)
        rect(0, s, W, 3, C.wood); rect(0, s, W, 1, C.wood3); rect(0, s + 2, W, 1, C.wood2);
        for (let t = 0; t < W; t += 8) px(t, s + 1, C.wood2);
    }
    // ── placas, prateleiras e vitrines ──
    const sign = (sx, sy, w, label, col) => { rect(sx - 1, sy - 1, w + 2, 9, C.out); rect(sx, sy, w, 7, col); rect(sx, sy, w, 1, C.white); text(x, label, sx + w / 2, sy + 1, C.out, 1, 'center'); };
    const shelf = (sx, sy, w) => { rect(sx - 1, sy - 1, w + 2, 22, C.out); rect(sx, sy, w, 20, '#6b4f33'); rect(sx + 1, sy + 1, w - 2, 18, '#3d2c1c'); rect(sx, sy + 9, w, 2, C.wood); rect(sx, sy + 19, w, 1, C.wood); };
    const toys = ['#ff4b3e', '#ffd23f', '#39c8ff', '#39d98a', '#ff6a2b', '#b26bff'];
    // 3º andar: brinquedos
    const s3 = SURF[2];
    for (const sx of [150, 330, 620, 760]) {
        sign(sx + 2, s3 - 40, 44, 'BRINQUEDOS', C.orange);
        shelf(sx, s3 - 31, 48);
        for (let i = 0; i < 5; i++) {   // ursinhos ou bolas
            const bx = sx + 2 + i * 9, by = s3 - 30;
            if ((sx / 10) % 2) { rect(bx, by + 1, 7, 7, C.out); rect(bx + 1, by + 2, 5, 5, '#b9773e'); px(bx + 2, by + 3, C.out); px(bx + 4, by + 3, C.out); px(bx + 3, by + 5, '#5a3a20'); px(bx, by, C.out); px(bx + 6, by, C.out); }
            else { const c = toys[i % 6]; rect(bx + 1, by + 2, 5, 5, c); rect(bx + 2, by + 1, 3, 7, c); px(bx + 2, by + 2, C.white); }
        }
        for (let i = 0; i < 8; i++) { rect(sx + 3 + i * 5, s3 - 21, 4, 8, C.out); rect(sx + 4 + i * 5, s3 - 20, 2, 6, toys[(i + 2) % 6]); px(sx + 4 + i * 5, s3 - 20, C.white); }
    }
    // 2º andar: eletrônicos (TVs ficam acesas; o brilho muda no desenho por quadro)
    const s2 = SURF[1];
    for (const sx of [170, 320, 600, 740]) {
        sign(sx + 2, s2 - 40, 44, 'ELETRONICOS', C.cyan);
        shelf(sx, s2 - 31, 48);
        for (let i = 0; i < 3; i++) { const tx = sx + 2 + i * 15; rect(tx, s2 - 30, 14, 10, C.out); rect(tx + 1, s2 - 29, 12, 8, '#2b2f3d'); rect(tx + 5, s2 - 20, 4, 1, C.out); }
        for (let i = 0; i < 6; i++) { rect(sx + 3 + i * 7, s2 - 18, 6, 5, C.out); rect(sx + 4 + i * 7, s2 - 17, 4, 3, i % 2 ? '#c4cbd8' : '#9aa3b5'); px(sx + 5 + i * 7, s2 - 16, C.out); }
    }
    // térreo: roupas (araras e manequins)
    const s1 = SURF[0];
    for (const sx of [140, 600]) {
        sign(sx + 2, s1 - 40, 44, 'ROUPAS', C.green2);
        rect(sx, s1 - 28, 48, 1, C.steel3); rect(sx, s1 - 28, 1, 28, C.steel2); rect(sx + 47, s1 - 28, 1, 28, C.steel2);
        for (let i = 0; i < 8; i++) { const c = [...toys, '#e8e8e8', '#2453c9'][i]; rect(sx + 3 + i * 5 + 1, s1 - 27, 1, 1, C.steel3); rect(sx + 3 + i * 5, s1 - 26, 4, 12, C.out); rect(sx + 4 + i * 5, s1 - 25, 2, 10, c); px(sx + 4 + i * 5, s1 - 25, C.white); }
    }
    for (const [mx, c] of [[300, C.orange], [330, C.cyan], [360, C.red], [700, C.purple], [730, C.yellow], [760, C.green2]]) {
        rect(mx + 2, s1 - 24, 2, 2, '#e6c3a0'); rect(mx + 1, s1 - 22, 4, 7, C.out); rect(mx + 2, s1 - 21, 2, 5, c);
        rect(mx + 2, s1 - 15, 1, 5, '#2b3a5a'); rect(mx + 3, s1 - 15, 1, 5, '#2b3a5a'); rect(mx + 1, s1 - 10, 4, 10, C.steel2); rect(mx, s1 - 1, 6, 1, C.out);
    }
    // caixas e entrada no térreo
    rect(4, s1 - 30, 16, 30, '#1b2038'); rect(5, s1 - 29, 14, 29, C.glass); dither(5, s1 - 29, 14, 29, C.glass2); rect(11, s1 - 29, 2, 29, C.steel2);
    text(x, 'ENTRADA', 12, s1 - 37, C.white, 1, 'center');
    // ── elevador ──
    rect(ELEV_X - 14, 32, 28, s1 - 32, '#151a2b'); rect(ELEV_X - 14, 32, 2, s1 - 32, C.steel2); rect(ELEV_X + 12, 32, 2, s1 - 32, C.steel2);
    for (let f = 0; f < 3; f++) {
        const s = SURF[f];
        rect(ELEV_X - 10, s - 24, 20, 24, C.out); rect(ELEV_X - 9, s - 23, 18, 23, '#3a4155');
        rect(ELEV_X - 5, s - 30, 10, 4, C.out); rect(ELEV_X - 4, s - 29, 8, 2, '#2b0a0a');
        text(x, String(f === 0 ? 'T' : f + 1), ELEV_X + 9, s - 30, C.yellow, 1, 'left');
    }
    // ── escadas rolantes ──
    for (const e of ESC) {
        const d = Math.sign(e.top - e.foot), y0 = SURF[e.lower], n = Math.abs(e.top - e.foot);
        for (let s = 0; s <= n; s++) {
            const ex = e.foot + d * s, ey = y0 - s;
            rect(ex, ey, 1, y0 - ey + 1, s % 2 ? C.steel2 : '#4a5163');   // lateral
            rect(ex, ey - 1, 1, 1, C.steel3);                               // degraus
            if (s > 2 && s < n - 1) { px(ex, ey - 5, (s >> 1) % 2 ? '#5fa9d6' : '#3d6f99'); px(ex, ey - 3, '#3d6f99'); }
            px(ex, ey - 7, C.out);                                          // corrimão
        }
        rect(Math.min(e.foot, e.top) - 2, y0, n + 5, 1, C.out);
    }
    return cv;
}
