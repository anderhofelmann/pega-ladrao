// Testes das regras do Pega-Ladrão (rode com: node tests/game_test.mjs)
import { Game, SURF, ESC, ELEV_X, EXIT_X, TURN_TIME, catchPoints, thiefSpeed, makeObstacles, mulberry32 } from '../js/game.js';

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FALHA ') + msg); if (!cond) fails++; };
const DT = 1 / 120;
const run = (g, secs, input = {}) => { for (let t = 0; t < secs; t += DT) { g.update(DT, input); if (input.upHit) input.upHit = false; if (input.downHit) input.downHit = false; } };
const playing = (seed = 1) => { const g = new Game(seed); g.obstacles = []; run(g, 2); return g; };

console.log('Fuga e tempo');
for (const turn of [1, 2, 5, 9]) {
    const g = new Game(100 + turn); g.turn = turn; g.setupTurn(); g.obstacles = [];
    let t = 0; while (g.state === 'intro' || g.state === 'play') { g.update(DT, {}); t += DT; if (t > 90) break; }
    ok(g.state === 'escaped', `turno ${turn}: com o segurança parado, o ladrão foge pelo telhado (${(TURN_TIME - g.time).toFixed(1)} s)`);
}
{
    const g = playing(); g.thief.speed = 0; run(g, TURN_TIME + 1);
    ok(g.state === 'timeout', 'se o relógio zera, o turno acaba por tempo');
    run(g, 3); ok(g.lives === 2 && g.state === 'intro', 'perder o turno tira uma vida e recomeça o mesmo turno');
}

console.log('Pegar o ladrão');
{
    const g = playing(); g.thief.x = g.guard.x + 30; g.thief.speed = 0;
    run(g, 1, { right: true });
    ok(g.state === 'caught', 'encostar no ladrão no mesmo andar pega ele');
    ok(g.score === catchPoints(1, g.time), `pontos: 500 + 20 por segundo + 150 por turno (${g.score})`);
    run(g, 3); ok(g.turn === 2 && g.state === 'intro', 'depois de pegar, começa o próximo turno');
}
{
    const g = playing(); g.thief.f = 1; g.thief.x = g.guard.x + 20; g.thief.speed = 0;
    run(g, 1, { right: true });
    ok(g.state === 'play', 'em andares diferentes não pega');
}

console.log('Escada rolante e elevador');
{
    const g = playing(); g.thief.speed = 0; g.thief.f = 3; g.thief.x = 900;
    const e = ESC[0]; g.guard.x = e.foot;
    const inp = { upHit: true }; run(g, 0.05, inp);
    ok(g.guard.mode === 'esc', 'apertar ↑ no pé da escada começa a subir');
    run(g, 1.3);
    ok(g.guard.f === 1 && g.guard.mode === 'walk', 'chega ao 2º andar');
    g.guard.x = e.top; run(g, 0.05, { downHit: true }); run(g, 1.3);
    ok(g.guard.f === 0, 'apertar ↓ no topo da escada desce');
}
{
    const g = playing(); g.thief.speed = 0; g.thief.f = 3; g.thief.x = 900;
    g.guard.x = ELEV_X; run(g, 0.05, { upHit: true });
    ok(g.guard.mode === 'elev', 'apertar ↑ na porta do elevador entra');
    run(g, 2.5);
    ok(g.guard.f === 1 && g.guard.mode === 'walk', 'o elevador leva ao andar de cima');
    run(g, 0.05, { upHit: true }); run(g, 2.5);
    ok(g.guard.f === 2, 'e ao 3º andar');
    run(g, 0.05, { upHit: true });
    ok(g.guard.mode === 'walk', 'o elevador não vai ao telhado');
}

console.log('Obstáculos');
{
    const g = playing(); g.thief.speed = 0; g.thief.f = 3; g.thief.x = 900;
    g.obstacles = [{ type: 'cart', f: 0, x: g.guard.x + 16, y: 0, vx: 0, w: 12, h: 7, phase: 0 }];
    const t0 = g.time; run(g, 0.5, { right: true });
    ok(g.guard.stun > 0 || g.guard.inv > 0, 'correr contra o carrinho derruba o segurança');
    ok(t0 - g.time > 2.9, 'e custa 3 segundos');
}
{
    const g = playing(); g.thief.speed = 0; g.thief.f = 3; g.thief.x = 900;
    g.obstacles = [{ type: 'cart', f: 0, x: g.guard.x + 24, y: 0, vx: 0, w: 12, h: 7, phase: 0 }];
    const inp = { right: true, upHit: true }; run(g, 0.9, inp);
    ok(g.guard.inv <= 0 && g.guard.x > g.obstacles[0].x + 8, 'pulando, passa por cima do carrinho');
}
{
    const g = playing(); g.thief.speed = 0; g.thief.f = 3; g.thief.x = 900;
    g.obstacles = [{ type: 'drone', f: 0, x: g.guard.x + 4, y: 11, vx: 0, w: 11, h: 5, phase: 0 }];
    run(g, 0.3, { down: true });
    ok(g.guard.inv <= 0, 'abaixado, o drone passa por cima');
    run(g, 0.3, {});
    ok(g.guard.inv > 0, 'em pé, o drone acerta');
}
{
    const rnd = mulberry32(5), a = makeObstacles(1, rnd), b = makeObstacles(6, mulberry32(5));
    ok(b.length > a.length, `turnos mais altos têm mais obstáculos (${a.length} → ${b.length})`);
    const near = b.some((o) => Math.abs(o.x - ELEV_X) < 22 || ESC.some((e) => (e.lower === o.f && Math.abs(o.x - e.foot) < 40)));
    ok(!near, 'nenhum obstáculo nasce no pé da escada ou na porta do elevador');
}

console.log('Ladrão');
{
    const g = playing(); g.thief.f = 1; g.thief.x = 500; g.thief.goal = 'up';
    g.guard.f = 1; g.guard.x = 420; g.guard.mode = 'walk';   // no caminho (ele vai para a escada da esquerda)
    run(g, 0.1);
    ok(g.thief.goal === 'down', 'se o segurança está no caminho, o ladrão dá meia-volta e desce');
}
{
    const g = playing(); let drops = 0; g.guard.x = 12;
    for (let t = 0; t < 30 && g.state === 'play'; t += DT) { g.update(DT, {}); drops += g.events.filter((e) => e.type === 'drop').length; g.events.length = 0; }
    ok(drops >= 2, `o ladrão deixa cair sacolas pelo caminho (${drops})`);
    const c = g.coins[0]; if (c) { g.guard.f = c.f; g.guard.x = c.x; const s0 = g.score; run(g, 0.05); ok(g.score === s0 + 100, 'pegar a sacola vale 100 pontos'); }
}
ok(thiefSpeed(1) < thiefSpeed(5) && thiefSpeed(30) < 76, 'o ladrão fica mais rápido a cada turno, mas nunca mais que o segurança');

console.log('Vidas');
{
    const g = playing(); g.addScore(10000); ok(g.lives === 4, 'a cada 10.000 pontos ganha uma vida');
    const h = playing(); h.lives = 1; h.thief.speed = 0; run(h, TURN_TIME + 4);
    ok(h.state === 'over', 'sem vidas, fim de jogo');
}

console.log(fails ? `\n${fails} TESTE(S) FALHARAM` : '\nTodos os testes passaram.');
process.exit(fails ? 1 : 0);
