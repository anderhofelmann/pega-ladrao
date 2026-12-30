// Pega-Ladrão — desenha um quadro do jogo na tela de 320 x 180 pixels.
// Copyright (C) 2026 Anderson Höfelmann — GPL-3.0-or-later
import { WORLD_W, SURF, ESC, ELEV_X, EXIT_X, Game } from './game.js';
import { C, SPR, buildSprites, buildWorld, draw, frameOf, text } from './art.js';

export const VW = 320, VH = 180;
const TVS = [['#39c8ff', '#8fd8ff'], ['#39d98a', '#9ef0c4'], ['#ff6a2b', '#ffb38a'], ['#ffd23f', '#fff2a8'], ['#b26bff', '#d9b8ff']];

export class Renderer {
    constructor(ctx) {
        this.ctx = ctx; ctx.imageSmoothingEnabled = false;
        buildSprites();
        this.world = buildWorld();
        this.cam = 0; this.t = 0; this.popups = []; this.shake = 0;
    }
    event(e, g) {
        if (e.type === 'coin') this.popups.push({ txt: '+100', x: e.x, y: SURF[e.f] - 20, t: 0, c: C.yellow });
        if (e.type === 'caught') this.popups.push({ txt: '+' + e.points, x: g.guard.x, y: SURF[g.guard.f] - 24, t: 0, c: C.green2 });
        if (e.type === 'hit') { this.shake = 0.25; this.popups.push({ txt: '-3 S', x: g.guard.x, y: SURF[g.guard.f] - 24, t: 0, c: C.red }); }
        if (e.type === 'life') this.popups.push({ txt: 'VIDA EXTRA!', x: g.guard.x, y: SURF[g.guard.f] - 30, t: 0, c: C.cyan });
    }

    frame(g, dt, focus = null) {
        const x = this.ctx; this.t += dt;
        const gd = g.guard;
        // câmera segue o segurança (no elevador, a cabine)
        const fc = focus || gd;
        const want = Math.max(0, Math.min(WORLD_W - VW, fc.x - VW / 2 + fc.dir * 24));
        this.cam += (want - this.cam) * Math.min(1, dt * 6);
        if (this.shake > 0) this.shake -= dt;
        const cam = Math.round(this.cam) + (this.shake > 0 ? Math.round(Math.sin(this.t * 90) * 1.5) : 0);
        x.fillStyle = C.out; x.fillRect(0, 0, VW, VH);
        x.drawImage(this.world, cam, 10, VW, 158, 0, 10, VW, 158);
        x.save(); x.translate(-cam, 0);
        this.dynamicScenery(g, cam);
        for (const c of g.coins) if (c.t < 11 || Math.floor(c.t * 8) % 2) draw(x, SPR.bag, c.x, SURF[c.f], 1);
        for (const o of g.obstacles) this.obstacle(o);
        // fugitivo e segurança
        const th = g.thief;
        const thiefVisible = !(g.state === 'escaped' && g.stateT < 1.9);
        if (thiefVisible) draw(x, frameOf('thief', th), th.x, Game.feetY(th) + 1, th.dir);
        if (gd.mode !== 'elev') {
            const blink = gd.inv > 0 && gd.stun <= 0 && Math.floor(this.t * 16) % 2;
            if (!blink) draw(x, frameOf('guard', gd), gd.x, Game.feetY(gd) + 1, gd.dir);
            if (gd.stun > 0) for (let k = 0; k < 3; k++) { const a = this.t * 8 + k * 2.1; x.fillStyle = C.yellow; x.fillRect(Math.round(gd.x + Math.cos(a) * 6), Math.round(Game.feetY(gd) - 20 + Math.sin(a) * 2), 1, 1); }
            // lanterna acesa à frente quando corre
            if (gd.moving && gd.mode === 'walk' && !gd.duck && gd.stun <= 0) {
                const fy = Math.round(Game.feetY(gd) - 7), fx = Math.round(gd.x + gd.dir * 6);
                x.fillStyle = 'rgba(255,242,168,0.35)';
                for (let d = 1; d < 16; d++) for (let j = -Math.floor(d / 3); j <= Math.floor(d / 3); j++) if ((d + j) % 2 === 0) x.fillRect(fx + gd.dir * d, fy + j, 1, 1);
            }
        }
        // indicador de onde subir/descer
        this.hints(g);
        for (const p of this.popups) { p.t += dt; text(x, p.txt, p.x, p.y - p.t * 14, p.c, 1, 'center', C.out); }
        this.popups = this.popups.filter((p) => p.t < 1.1);
        x.restore();
        this.hud(g);
        this.minimap(g);
        if (!focus) this.messages(g);
    }

    dynamicScenery(g, cam) {
        const x = this.ctx, t = this.t;
        // TVs piscando
        for (const sx of [170, 320, 600, 740]) for (let i = 0; i < 3; i++) {
            const tx = sx + 2 + i * 15; if (tx + 14 < cam || tx > cam + VW) continue;
            const pal = TVS[(i + sx / 10) % TVS.length], k = Math.floor(t * 3 + i + sx) % 4;
            x.fillStyle = pal[0]; x.fillRect(tx + 2, SURF[1] - 28, 10, 6);
            x.fillStyle = pal[1]; for (let j = 0; j < 6; j++) if ((j + k) % 3 === 0) x.fillRect(tx + 2, SURF[1] - 28 + j, 10, 1);
            x.fillStyle = C.white; x.fillRect(tx + 3, SURF[1] - 27, 1, 1);
        }
        // degraus andando nas escadas rolantes
        for (const e of ESC) {
            const d = Math.sign(e.top - e.foot), y0 = SURF[e.lower], n = Math.abs(e.top - e.foot);
            x.fillStyle = C.yellow;
            for (let s = Math.floor(t * 12) % 4; s <= n; s += 4) x.fillRect(e.foot + d * s, y0 - s - 1, 1, 1);
        }
        // cabine do elevador e números acesos
        const ep = g.elev.pos;
        const cy = SURF[0] + (SURF[2] - SURF[0]) * (ep / 2);
        const fl = Math.round(ep);
        x.fillStyle = C.red; x.fillRect(ELEV_X - 4, SURF[fl] - 29, 8, 2);
        if (g.elev.busy && g.elev.t >= 0) {
            x.fillStyle = C.out; x.fillRect(ELEV_X - 11, Math.round(cy) - 25, 22, 25);
            x.fillStyle = C.steel; x.fillRect(ELEV_X - 10, Math.round(cy) - 24, 20, 24);
            x.fillStyle = C.glass; x.fillRect(ELEV_X - 8, Math.round(cy) - 21, 16, 19);
            draw(x, SPR.guard_stand, ELEV_X, Math.round(cy) - 1, g.guard.dir);
            x.fillStyle = 'rgba(201,239,255,0.35)'; x.fillRect(ELEV_X - 8, Math.round(cy) - 21, 16, 19);
        } else {
            const doorOpen = g.elev.busy && g.elev.t < 0;
            for (let f = 0; f < 3; f++) {
                const s = SURF[f];
                x.fillStyle = C.steel; x.fillRect(ELEV_X - 9, s - 23, 18, 23);
                x.fillStyle = C.steel3; x.fillRect(ELEV_X - 9, s - 23, 18, 1);
                if (doorOpen && f === g.guard.f) { x.fillStyle = '#e6f6ff'; x.fillRect(ELEV_X - 6, s - 22, 12, 22); }
                else { x.fillStyle = C.steel2; x.fillRect(ELEV_X, s - 23, 1, 23); }
            }
        }
        // helicóptero do comparsa no telhado
        const hs = Math.floor(t * 20) % 2 ? SPR.heli1 : SPR.heli2;
        let hy = 29, hx = EXIT_X + 6;
        if (g.state === 'escaped') { const k = Math.max(0, 2.6 - g.stateT - 0.6); hy -= k * k * 12; hx -= k * 18; }
        draw(x, hs, hx, hy, -1);
    }

    obstacle(o) {
        const x = this.ctx, s = SURF[o.f];
        if (o.type === 'cart') { draw(x, SPR.cart, o.x, s + 1, Math.sign(o.vx) || 1); return; }
        if (o.type === 'ball') { x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(Math.round(o.x - 3), s, 6, 1); draw(x, Math.floor(o.phase * 2) % 2 ? SPR.ball1 : SPR.ball2, o.x, s - o.y + 1); return; }
        if (o.type === 'drone') { draw(x, Math.floor(o.phase * 2) % 2 ? SPR.drone1 : SPR.drone2, o.x, s - o.y - 0, Math.sign(o.vx) || 1); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(Math.round(o.x - 3), s, 6, 1); return; }
        if (o.type === 'box') draw(x, SPR.box, o.x, s + 1);
    }

    hints(g) {
        const gd = g.guard; if (gd.mode !== 'walk' || g.state !== 'play') return;
        const x = this.ctx, bob = Math.floor(this.t * 4) % 2;
        const up = ESC.find((e) => e.lower === gd.f && Math.abs(gd.x - e.foot) < 14);
        const dn = ESC.find((e) => e.lower === gd.f - 1 && Math.abs(gd.x - e.top) < 14);
        const el = gd.f <= 2 && Math.abs(gd.x - ELEV_X) < 14;
        const y = SURF[gd.f] - 30 - bob;
        if (up) arrow(x, up.foot, y, -1);
        if (dn) arrow(x, dn.top, y, 1);
        if (el) { if (gd.f < 2) arrow(x, ELEV_X - 4, y - 2, -1); if (gd.f > 0) arrow(x, ELEV_X + 4, y - 2, 1); }
    }

    hud(g) {
        const x = this.ctx;
        x.fillStyle = '#0b0d14'; x.fillRect(0, 0, VW, 10); x.fillStyle = '#3b4262'; x.fillRect(0, 9, VW, 1);
        text(x, 'PONTOS ' + String(g.score).padStart(6, '0'), 3, 2, C.yellow);
        const s = Math.ceil(g.time), low = s <= 10 && g.state === 'play';
        const col = low && Math.floor(this.t * 4) % 2 ? C.red : C.orange;
        text(x, Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), VW / 2 + 3, 2, col, 1, 'center');
        x.fillStyle = col; x.fillRect(VW / 2 - 12, 3, 3, 3); x.fillStyle = '#0b0d14'; x.fillRect(VW / 2 - 11, 4, 1, 1);
        text(x, 'TURNO ' + g.turn, VW - 3, 2, C.cyan, 1, 'right');
        for (let i = 0; i < Math.min(g.lives, 6); i++) x.drawImage(SPR.cap.c, VW - 70 - i * 8, 2);
    }

    minimap(g) {
        const x = this.ctx, y0 = 168;
        x.fillStyle = '#0b0d14'; x.fillRect(0, y0, VW, 12); x.fillStyle = '#3b4262'; x.fillRect(0, y0, VW, 1);
        text(x, 'MAPA', 4, y0 + 4, C.gray);
        const mx = 26, mw = 240, sc = mw / WORLD_W;
        const rows = ['#1a2147', '#2e3c75', '#4b2f69', '#2f5d55'];
        for (let f = 0; f < 4; f++) { x.fillStyle = rows[f]; x.fillRect(mx, y0 + 2 + f * 2.5, mw, 2); }
        const rowY = (f) => y0 + 2 + (3 - f) * 2.5;
        x.fillStyle = C.steel2; x.fillRect(mx + ELEV_X * sc, y0 + 4, 1, 8);
        x.fillStyle = C.yellow; x.fillRect(mx + EXIT_X * sc - 1, rowY(3), 3, 2);
        const dot = (c, col) => { const f = c.mode === 'esc' ? c.ride.e.lower + (c.ride.up ? c.ride.k : 1 - c.ride.k) : c.mode === 'elev' ? g.elev.pos : c.f; x.fillStyle = col; x.fillRect(Math.round(mx + c.x * sc) - 1, Math.round(rowY(f)), 3, 2); };
        // ponto do fugitivo pisca
        if (Math.floor(this.t * 5) % 2) dot(g.thief, C.green2);
        dot(g.guard, '#6f9bff');
        text(x, g.thief.f === 3 ? 'TELHADO!' : g.thief.f + 1 + 'o ANDAR', VW - 4, y0 + 4, g.thief.f === 3 ? C.red : C.green2, 1, 'right');
    }

    messages(g) {
        const x = this.ctx;
        const big = (s, c, y = 80, sc = 3) => { const w = s.length * 4 * sc + 10; x.fillStyle = 'rgba(11,13,20,0.8)'; x.fillRect(VW / 2 - w / 2, y - 6, w, 5 * sc + 12); text(x, s, VW / 2, y, c, sc, 'center', C.out); };
        if (g.state === 'intro') { big('TURNO ' + g.turn, C.cyan, 70); text(x, 'PEGUE O LADRAO ANTES DO HELICOPTERO!', VW / 2, 96, C.white, 1, 'center', C.out); }
        if (g.state === 'caught') big('PEGOU!', C.green2);
        if (g.state === 'escaped') big('FUGIU!', C.red);
        if (g.state === 'timeout') big('TEMPO!', C.orange);
        if (g.state === 'over') { big('FIM DE JOGO', C.red, 70); }
    }
}

function arrow(x, cx, y, dir) {
    // seta pequena para cima (dir -1) ou para baixo (1)
    const rows = dir < 0 ? ['..O..', '.OYO.', 'OYYYO', '.OYO.', '.OOO.'] : ['.OOO.', '.OYO.', 'OYYYO', '.OYO.', '..O..'];
    rows.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[i] !== '.') { x.fillStyle = r[i] === 'O' ? C.out : C.yellow; x.fillRect(Math.round(cx - 2 + i), Math.round(y + j), 1, 1); } });
}
