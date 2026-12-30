// Pega-Ladrão — regras do jogo, sem desenho nem som (assim dá para testar no Node).
// A loja tem três andares e o telhado. O segurança precisa alcançar o fugitivo antes que ele
// chegue ao helicóptero no telhado ou que o relógio zere.
// Copyright (C) 2026 Anderson Höfelmann — GPL-3.0-or-later

export const WORLD_W = 960;                 // largura da loja em pixels
export const SURF = [165, 120, 75, 30];     // altura do piso de cada andar na tela: térreo, 2º, 3º, telhado
export const FLOOR_NAMES = ['TERREO', '2o ANDAR', '3o ANDAR', 'TELHADO'];
// escadas rolantes: sobem do andar "lower" (pé) para o de cima (topo)
export const ESC = [
    { lower: 0, foot: 870, top: 915 },
    { lower: 1, foot: 90, top: 45 },
    { lower: 2, foot: 870, top: 915 },
];
export const ELEV_X = 484;                  // porta do elevador (térreo ao 3º andar)
export const EXIT_X = 520;                  // heliponto no telhado: se o fugitivo chegar ao helicóptero do comparsa, ele foge
export const TURN_TIME = 60;                // segundos por turno
export const GUARD_SPEED = 76;
export const ESC_TIME = 1.1;                // tempo para subir ou descer uma escada rolante
export const ELEV_FLOOR_TIME = 1.0;         // tempo do elevador por andar
export const GRAVITY = 560, JUMP_V = 165;
export const EXTRA_LIFE_EVERY = 10000;
const STAND_H = 15, DUCK_H = 8, NEAR = 8;

export function mulberry32(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Velocidade do fugitivo no turno: cresce 6% por turno, até perto da do segurança (76). */
export function thiefSpeed(turn) { return Math.min(71, 54 * (1 + 0.06 * (turn - 1))); }
/** Pontos por pegar o fugitivo: 500 + 20 por segundo que sobrou + 150 por turno. */
export function catchPoints(turn, timeLeft) { return 500 + 20 * Math.ceil(Math.max(0, timeLeft)) + 150 * turn; }

export class Game {
    constructor(seed = Date.now()) {
        this.seed = seed >>> 0;
        this.score = 0; this.lives = 3; this.turn = 1;
        this.catches = 0; this.escapes = 0; this.coinsTaken = 0; this.played = 0;
        this.nextLife = EXTRA_LIFE_EVERY;
        this.events = [];          // sons e avisos para quem desenha: {type, ...}
        this.setupTurn();
    }

    setupTurn() {
        const rnd = this.rnd = mulberry32(this.seed + this.turn * 7919 + this.lives * 13);
        this.time = TURN_TIME;
        this.state = 'intro'; this.stateT = 1.8;
        this.guard = { f: 0, x: 40, y: 0, vy: 0, dir: 1, mode: 'walk', duck: false, stun: 0, inv: 0, anim: 0, ride: null };
        this.thief = { f: 0, x: 430 + Math.floor(rnd() * 80), y: 0, vy: 0, dir: 1, mode: 'walk', goal: 'up', fleeT: 0, cd: 0, anim: 0, ride: null, dropT: 5 + rnd() * 3, speed: thiefSpeed(this.turn) };
        this.elev = { pos: 0, from: 0, to: 0, t: 0, dur: 0, busy: false };
        this.coins = [];
        this.obstacles = makeObstacles(this.turn, rnd);
        this.events.push({ type: 'turn', turn: this.turn });
    }

    /** Avança o jogo. input: {left, right, up, down, upHit, downHit} (Hit = acabou de apertar). */
    update(dt, input) {
        const ev = this.events;
        this.guard.anim += dt; this.thief.anim += dt;
        for (const o of this.obstacles) moveObstacle(o, dt);
        if (this.state === 'intro') { this.stateT -= dt; if (this.stateT <= 0) { this.state = 'play'; ev.push({ type: 'go' }); } return; }
        if (this.state === 'over') return;
        if (this.state !== 'play') {
            this.stateT -= dt;
            if (this.stateT <= 0) {
                if (this.state === 'caught') { this.turn++; this.setupTurn(); }
                else { this.lives--; if (this.lives <= 0) { this.state = 'over'; ev.push({ type: 'over' }); } else this.setupTurn(); }
            }
            return;
        }
        this.played += dt;
        this.time -= dt;
        this.updateGuard(dt, input || {});
        this.updateThief(dt);
        this.updateElevator(dt);
        // sacolas de dinheiro que o fugitivo deixa cair
        const g = this.guard;
        for (const c of this.coins) c.t += dt;
        this.coins = this.coins.filter((c) => {
            if (g.mode === 'walk' && c.f === g.f && Math.abs(c.x - g.x) < NEAR && g.y < 10) { this.addScore(100); this.coinsTaken++; ev.push({ type: 'coin', x: c.x, f: c.f }); return false; }
            return c.t < 14;
        });
        // pegou?
        const t = this.thief;
        if (g.stun <= 0 && g.mode === 'walk' && t.mode === 'walk' && g.f === t.f && Math.abs(g.x - t.x) < 10 && Math.abs(g.y - t.y) < 14) {
            const pts = catchPoints(this.turn, this.time);
            this.addScore(pts); this.catches++;
            this.state = 'caught'; this.stateT = 2.6; ev.push({ type: 'caught', points: pts });
            return;
        }
        if (t.f === 3 && t.mode === 'walk' && t.x <= EXIT_X) { this.escapes++; this.state = 'escaped'; this.stateT = 2.6; ev.push({ type: 'escaped' }); return; }
        if (this.time <= 0) { this.time = 0; this.state = 'timeout'; this.stateT = 2.6; ev.push({ type: 'timeout' }); }
    }

    addScore(p) {
        this.score += p;
        while (this.score >= this.nextLife) { this.lives = Math.min(this.lives + 1, 6); this.nextLife += EXTRA_LIFE_EVERY; this.events.push({ type: 'life' }); }
    }

    // ── segurança ──
    updateGuard(dt, inp) {
        const g = this.guard, ev = this.events;
        if (g.stun > 0) g.stun -= dt;
        if (g.inv > 0) g.inv -= dt;
        if (g.mode === 'esc') return rideEsc(g, dt, () => ev.push({ type: 'stepoff' }));
        if (g.mode === 'elev') return;   // o elevador leva
        const onGround = g.y <= 0;
        const ctl = g.stun <= 0;
        // subir/descer: escada rolante ou elevador
        if (ctl && onGround && inp.upHit) {
            const e = ESC.find((s) => s.lower === g.f && Math.abs(g.x - s.foot) < NEAR);
            if (e) { startEsc(g, e, true); ev.push({ type: 'esc' }); return; }
            if (g.f < 2 && Math.abs(g.x - ELEV_X) < NEAR && !this.elev.busy) { this.callElevator(g.f + 1); return; }
        }
        if (ctl && onGround && inp.downHit) {
            const e = ESC.find((s) => s.lower === g.f - 1 && Math.abs(g.x - s.top) < NEAR);
            if (e) { startEsc(g, e, false); ev.push({ type: 'esc' }); return; }
            if (g.f > 0 && g.f <= 2 && Math.abs(g.x - ELEV_X) < NEAR && !this.elev.busy) { this.callElevator(g.f - 1); return; }
        }
        g.duck = ctl && onGround && !!inp.down;
        let mv = 0;
        if (ctl && !g.duck) mv = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        if (mv) g.dir = mv;
        g.moving = mv !== 0;
        g.x = clamp(g.x + mv * GUARD_SPEED * dt, 12, WORLD_W - 12);
        if (ctl && onGround && inp.upHit) { g.vy = JUMP_V; ev.push({ type: 'jump' }); }
        if (g.y > 0 || g.vy > 0) { g.y += g.vy * dt; g.vy -= GRAVITY * dt; if (g.y <= 0) { g.y = 0; g.vy = 0; } }
        // obstáculos
        if (g.inv <= 0 && g.stun <= 0) {
            const top = g.y + (g.duck ? DUCK_H : STAND_H);
            for (const o of this.obstacles) {
                if (o.f !== g.f) continue;
                if (Math.abs(o.x - g.x) < o.w / 2 + 4 && g.y < o.y + o.h && top > o.y) {
                    g.stun = 0.7; g.inv = 1.8; this.time = Math.max(0, this.time - 3);
                    g.x = clamp(g.x - g.dir * 6, 12, WORLD_W - 12); g.vy = 0; g.y = 0; g.duck = false;
                    ev.push({ type: 'hit', what: o.type });
                    break;
                }
            }
        }
    }

    callElevator(to) {
        const g = this.guard, e = this.elev;
        g.mode = 'elev'; g.x = ELEV_X; g.duck = false;
        const wait = Math.abs(e.pos - g.f) * ELEV_FLOOR_TIME * 0.6;   // a cabine vem até o andar
        e.busy = true; e.from = g.f; e.to = to; e.t = -wait - 0.35; e.dur = Math.abs(to - g.f) * ELEV_FLOOR_TIME; e.pos = g.f;
        this.events.push({ type: 'elevator' });
    }
    updateElevator(dt) {
        const e = this.elev, g = this.guard;
        if (!e.busy) return;
        e.t += dt;
        if (e.t < 0) return;
        const k = Math.min(1, e.t / e.dur);
        e.pos = e.from + (e.to - e.from) * k;
        if (k >= 1) { e.busy = false; e.pos = e.to; g.mode = 'walk'; g.f = e.to; g.x = ELEV_X; g.y = 0; this.events.push({ type: 'ding' }); }
    }

    // ── fugitivo ──
    updateThief(dt) {
        const t = this.thief, g = this.guard, ev = this.events;
        if (t.cd > 0) t.cd -= dt;
        // depois de descer fugindo, corre para longe da escada antes de tentar subir de novo
        if (t.mode === 'esc') return rideEsc(t, dt, (r) => { if (!r.up) { t.goal = 'flee'; t.fleeT = 2.5; } });
        // pulinho por cima dos obstáculos (só visual: ele conhece a loja)
        if (t.y > 0 || t.vy > 0) { t.y += t.vy * dt; t.vy -= GRAVITY * dt; if (t.y <= 0) { t.y = 0; t.vy = 0; } }
        else if (this.obstacles.some((o) => o.f === t.f && (o.x - t.x) * t.dir > 0 && Math.abs(o.x - t.x) < 16 && o.y < 8)) t.vy = 120;
        // o segurança está no caminho? volta (no máximo uma vez a cada alguns segundos)
        const target = this.thiefTarget();
        const guardHere = g.mode === 'walk' && g.f === t.f;
        if (guardHere && t.cd <= 0 && t.goal === 'up' && Math.abs(g.x - t.x) < 130 && (g.x - t.x) * Math.sign(target - t.x) > 0) {
            t.cd = 6;
            if (t.f > 0) t.goal = 'down'; else { t.goal = 'flee'; t.fleeT = 2.5; }
            ev.push({ type: 'taunt' });
        }
        if (t.goal === 'flee') { t.fleeT -= dt; if (t.fleeT <= 0) t.goal = 'up'; }
        const dest = this.thiefTarget();
        const dx = dest - t.x;
        if (Math.abs(dx) <= t.speed * dt + 0.5) {
            t.x = dest;
            if (t.goal === 'up' && t.f < 3) { startEsc(t, ESC.find((s) => s.lower === t.f), true); return; }
            if (t.goal === 'down') { startEsc(t, ESC.find((s) => s.lower === t.f - 1), false); t.goal = 'up'; return; }
            if (t.goal === 'flee') { t.goal = 'up'; }
        } else {
            t.dir = Math.sign(dx);
            t.x += t.dir * t.speed * dt;
        }
        t.dropT -= dt;
        if (t.dropT <= 0 && t.y <= 0) { t.dropT = 6 + this.rnd() * 3; this.coins.push({ f: t.f, x: t.x - t.dir * 6, t: 0 }); ev.push({ type: 'drop' }); }
    }
    thiefTarget() {
        const t = this.thief, g = this.guard;
        if (t.goal === 'flee') return g.x > t.x ? 14 : WORLD_W - 14;
        if (t.goal === 'down') return ESC.find((s) => s.lower === t.f - 1).top;
        if (t.f === 3) return EXIT_X;
        return ESC.find((s) => s.lower === t.f).foot;
    }

    /** Altura na tela dos pés de um personagem (para desenhar). */
    static feetY(c) {
        if (c.mode === 'esc') { const r = c.ride; const k = r.k; const y0 = SURF[r.e.lower], y1 = SURF[r.e.lower + 1]; return r.up ? y0 + (y1 - y0) * k : y1 + (y0 - y1) * k; }
        return SURF[c.f] - c.y;
    }
}

function startEsc(c, e, up) { c.mode = 'esc'; c.ride = { e, up, k: 0 }; c.x = up ? e.foot : e.top; c.y = 0; c.vy = 0; c.duck = false; c.dir = Math.sign((up ? e.top : e.foot) - c.x); }
function rideEsc(c, dt, done) {
    const r = c.ride; r.k = Math.min(1, r.k + dt / ESC_TIME);
    const a = r.up ? r.e.foot : r.e.top, b = r.up ? r.e.top : r.e.foot;
    c.x = a + (b - a) * r.k;
    if (r.k >= 1) {
        c.mode = 'walk'; c.f = r.up ? r.e.lower + 1 : r.e.lower; c.ride = null;
        c.x = clamp(b + Math.sign(b - a) * 9, 12, WORLD_W - 12);   // sai da escada
        if (done) done(r);
    }
}

// ── obstáculos ──
const ZONES = [[ELEV_X - 22, ELEV_X + 22]];   // perto do elevador não tem obstáculo
function freeSpot(f, rnd, used) {
    for (let k = 0; k < 60; k++) {
        const x = 130 + rnd() * 700;
        if (ZONES.some(([a, b]) => x > a && x < b)) continue;
        if (ESC.some((e) => (e.lower === f && Math.abs(x - e.foot) < 40) || (e.lower + 1 === f && Math.abs(x - e.top) < 40))) continue;
        if (used.some((u) => u.f === f && Math.abs(u.x - x) < 40)) continue;
        return x;
    }
    return 300;
}
export function makeObstacles(turn, rnd) {
    const list = [];
    const add = (type, f, n, speed) => {
        for (let i = 0; i < n; i++) {
            const x = freeSpot(f, rnd, list);
            const dir = rnd() < 0.5 ? -1 : 1;
            const base = { cart: { w: 12, h: 7 }, ball: { w: 6, h: 6 }, drone: { w: 11, h: 5 }, box: { w: 9, h: 9 } }[type];
            list.push({ type, f, x, y: type === 'drone' ? 11 : 0, vx: type === 'box' ? 0 : dir * speed * (0.85 + rnd() * 0.3), phase: rnd() * 6.28, ...base });
        }
    };
    add('cart', 0, Math.min(3, 1 + Math.floor(turn / 2)), Math.min(90, 40 + 6 * turn));
    add('box', 0, 1, 0);
    add('ball', 1, Math.min(3, 1 + Math.floor(turn / 2)), Math.min(70, 30 + 5 * turn));
    if (turn >= 2) add('box', 1, 1, 0);
    add('drone', 2, Math.min(3, 1 + Math.floor((turn - 1) / 2)), Math.min(75, 35 + 5 * turn));
    if (turn >= 3) add('cart', 2, 1, Math.min(90, 40 + 6 * turn));
    if (turn >= 4) add('drone', 3, 1, Math.min(75, 35 + 5 * turn));
    return list;
}
export function moveObstacle(o, dt) {
    o.phase += dt * (o.type === 'ball' ? 5 : 8);
    if (o.type === 'box') return;
    o.x += o.vx * dt;
    if (o.x < 20) { o.x = 20; o.vx = Math.abs(o.vx); }
    if (o.x > WORLD_W - 20) { o.x = WORLD_W - 20; o.vx = -Math.abs(o.vx); }
    if (o.type === 'ball') o.y = Math.abs(Math.sin(o.phase)) * 20;
    if (o.type === 'drone') o.y = 11 + Math.sin(o.phase * 0.4) * 1.5;
}
