// Pega-Ladrão — telas, laço do jogo, controles (teclado e toque), som e envio dos resultados para a conta.
// Copyright (C) 2026 Anderson Höfelmann — GPL-3.0-or-later
import { Game } from './game.js';
import { Renderer, VW, VH } from './render.js';
import { Sound } from './audio.js';

const $ = (id) => document.getElementById(id);
const PL = window.PL || { user: null, offline: true, api: async () => ({ error: 'sem servidor' }), result: async () => null, logout: async () => location.reload() };
const KEY_AJ = 'pegaladrao.ajustes.v1', KEY_REC = 'pegaladrao.recorde.v1';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Number(n).toLocaleString('pt-BR');

// ── ajustes ──
let aj = { musica: true, efeitos: true, volMusica: 60, volEfeitos: 80 };
try { aj = { ...aj, ...(JSON.parse(localStorage.getItem(KEY_AJ) || '{}') || {}) }; } catch {}
const saveAj = () => localStorage.setItem(KEY_AJ, JSON.stringify(aj));
const sound = new Sound();
function applySound() { sound.music = aj.musica; sound.fx = aj.efeitos; sound.volMusic = aj.volMusica / 100; sound.volFx = aj.volEfeitos / 100; sound.applyVolumes(); }
applySound();

// ── tela ──
const cv = $('tela'), ctx = cv.getContext('2d');
const ren = new Renderer(ctx);
function fit() {
    const w = innerWidth, h = innerHeight;
    let s = Math.min(w / VW, h / VH);
    if (s >= 2) s = Math.floor(s * 2) / 2;   // escala "redonda" quando cabe, para os pixels ficarem iguais
    cv.style.width = Math.floor(VW * s) + 'px'; cv.style.height = Math.floor(VH * s) + 'px';
}
addEventListener('resize', fit); fit();

// ── controles ──
const keys = { left: false, right: false, up: false, down: false, upHit: false, downHit: false };
const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', Space: 'up', ArrowDown: 'down', KeyS: 'down' };
function press(k, on) {
    if (!k) return;
    if (on && !keys[k]) { if (k === 'up') keys.upHit = true; if (k === 'down') keys.downHit = true; }
    keys[k] = on;
}
addEventListener('keydown', (e) => {
    sound.unlock();
    if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(true); else if (mode === 'pause') pause(false); e.preventDefault(); return; }
    const k = MAP[e.code]; if (!k) return;
    if (mode === 'play') e.preventDefault();
    if (!e.repeat) press(k, true);
});
addEventListener('keyup', (e) => press(MAP[e.code], false));
addEventListener('blur', () => { for (const k of ['left', 'right', 'up', 'down']) keys[k] = false; if (mode === 'play') pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(true); });
// toque: cada botão acompanha o próprio dedo
const touchy = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
for (const b of document.querySelectorAll('#toque button')) {
    const k = b.dataset.k;
    const on = (e) => { e.preventDefault(); sound.unlock(); if (k === 'pause') { if (mode === 'play') pause(true); return; } b.classList.add('on'); press(k, true); };
    const off = (e) => { e.preventDefault(); b.classList.remove('on'); if (k !== 'pause') press(k, false); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
}

// ── telas ──
let mode = 'menu', game = null, demo = new Game(12345), back = 'menu';
const SCREENS = ['menu', 'ajuda', 'ranking', 'perfil', 'som', 'pausa', 'fim'];
function show(id) { $('carregando').classList.add('escondido'); $('conta').classList.add('escondido'); for (const s of SCREENS) $(s).classList.toggle('escondido', s !== id); $('toque').classList.toggle('escondido', !(touchy && id === null)); }
function toMenu() {
    mode = 'menu'; game = null; demo = new Game(Date.now()); sound.stopMusic(); show('menu');
    $('menuUsuario').textContent = PL.user ? 'Olá, ' + PL.user.name.split(/\s+/)[0] : 'Jogando sem conta (teste local)';
    $('menuSair').classList.toggle('escondido', !PL.user);
}
function startGame() {
    sound.unlock(); applySound();
    game = new Game(Date.now()); mode = 'play'; show(null);
    for (const k in keys) keys[k] = false;
    if (aj.musica) sound.startMusic();
}
function pause(on) {
    if (on) { mode = 'pause'; show('pausa'); sound.stopMusic(); for (const k of ['left', 'right', 'up', 'down']) keys[k] = false; }
    else { mode = 'play'; show(null); if (aj.musica) sound.startMusic(game && game.time < 15); }
}
document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-acao], [data-voltar]'); if (!b) return;
    sound.unlock(); sound.play('click');
    if (b.hasAttribute('data-voltar')) { show(back === 'menu' ? 'menu' : back); return; }
    const a = b.dataset.acao;
    if (a === 'jogar') startGame();
    else if (a === 'menu' || a === 'sair') toMenu();
    else if (a === 'continuar') pause(false);
    else if (a === 'ajuda') { back = 'menu'; show('ajuda'); }
    else if (a === 'ranking') { back = 'menu'; show('ranking'); loadRanking(); }
    else if (a === 'perfil') { back = 'menu'; show('perfil'); renderProfile(); }
    else if (a === 'som') { back = 'menu'; show('som'); }
});
$('menuSair').onclick = () => PL.logout();

// som
const oM = $('optMusica'), oE = $('optEfeitos'), oVM = $('optVolMusica'), oVE = $('optVolEfeitos');
oM.checked = aj.musica; oE.checked = aj.efeitos; oVM.value = aj.volMusica; oVE.value = aj.volEfeitos;
const onSound = () => { aj.musica = oM.checked; aj.efeitos = oE.checked; aj.volMusica = +oVM.value; aj.volEfeitos = +oVE.value; saveAj(); applySound(); };
for (const el of [oM, oE, oVM, oVE]) el.addEventListener('input', onSound);
let testT = 0;
$('optTestar').onclick = () => { sound.unlock(); applySound(); sound.play('coin'); if (aj.musica) { sound.startMusic(); clearTimeout(testT); testT = setTimeout(() => { if (mode !== 'play') sound.stopMusic(); }, 3500); } };

// ranking
async function loadRanking() {
    const box = $('rankingLista'); box.textContent = 'Carregando…';
    const j = await PL.api('ranking.php');
    if (!j || j.error || !Array.isArray(j.lista)) { box.innerHTML = '<p class="cinza">' + esc(j && j.error ? j.error : 'Não foi possível carregar o ranking agora.') + '</p>'; return; }
    if (!j.lista.length) { box.innerHTML = '<p class="cinza">Ninguém pontuou ainda. Seja o primeiro!</p>'; return; }
    const me = PL.user ? PL.user.name : '';
    box.innerHTML = j.lista.map((r, i) => `<div class="item${me && me.startsWith(r.nome.replace(/ \w\.$/, '')) ? ' eu' : ''}"><span class="pos">${i + 1}º</span><span class="nome">${esc(r.nome)}</span><span class="turno">turno ${r.turno}</span><span class="pts">${fmt(r.pontos)}</span></div>`).join('');
}
// perfil
function renderProfile() {
    const box = $('perfilConteudo');
    const local = +(localStorage.getItem(KEY_REC) || 0);
    if (!PL.user) { box.innerHTML = `<p class="cinza">Você está jogando sem conta, então só o recorde deste aparelho fica guardado.</p><div class="stats"><div class="stat"><small>Recorde</small><b>${fmt(local)}</b></div></div>`; return; }
    const s = PL.user.stats || {};
    const h = Math.floor((s.seconds || 0) / 3600), m = Math.floor(((s.seconds || 0) % 3600) / 60);
    box.innerHTML = `<p><b>${esc(PL.user.name)}</b><br><span class="cinza">${esc(PL.user.email)}</span></p>
      <div class="stats">
        <div class="stat"><small>Recorde</small><b>${fmt(Math.max(s.best_score || 0, local))}</b></div>
        <div class="stat"><small>Melhor turno</small><b>${s.best_turn || 0}</b></div>
        <div class="stat"><small>Partidas</small><b>${s.games || 0}</b></div>
        <div class="stat"><small>Ladrões pegos</small><b>${s.catches || 0}</b></div>
        <div class="stat"><small>Fugas</small><b>${s.escapes || 0}</b></div>
        <div class="stat"><small>Sacolas</small><b>${s.coins || 0}</b></div>
        <div class="stat"><small>Pontos somados</small><b>${fmt(s.total_score || 0)}</b></div>
        <div class="stat"><small>Tempo de jogo</small><b>${h}h${String(m).padStart(2, '0')}</b></div>
      </div>`;
}

// fim de jogo
async function gameOver(g) {
    mode = 'fim'; sound.stopMusic();
    const prev = +(localStorage.getItem(KEY_REC) || 0);
    const best = Math.max(prev, PL.user ? (PL.user.stats || {}).best_score || 0 : 0);
    const novo = g.score > best;
    if (g.score > prev) localStorage.setItem(KEY_REC, String(g.score));
    $('fimConteudo').innerHTML = `<p class="destaque">${fmt(g.score)}</p>${novo && g.score > 0 ? '<p class="novo">NOVO RECORDE!</p>' : ''}
      <div class="stats"><div class="stat"><small>Turno</small><b>${g.turn}</b></div><div class="stat"><small>Ladrões pegos</small><b>${g.catches}</b></div><div class="stat"><small>Sacolas</small><b>${g.coinsTaken}</b></div></div>
      <p id="fimRanking" class="cinza"></p>`;
    show('fim');
    if (PL.user && !PL.offline) {
        await PL.result({ score: g.score, turn: g.turn, catches: g.catches, escapes: g.escapes, coins: g.coinsTaken, seconds: Math.round(g.played) });
        if (g.score > 0) {
            const r = await PL.api('ranking.php', { score: g.score, turn: g.turn, coins: g.coinsTaken });
            const el = $('fimRanking');
            if (el && r && r.ok && r.posicao) el.textContent = r.melhorou ? `Você está em ${r.posicao}º lugar no ranking!` : `Seu melhor resultado está em ${r.posicao}º lugar no ranking.`;
        }
    } else $('fimRanking').textContent = 'Entre numa conta para aparecer no ranking.';
}

// ── laço ──
const STEP = 1 / 120;
let last = performance.now(), acc = 0;
function loop(now) {
    requestAnimationFrame(loop);
    let dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
    if (mode === 'play' && game) {
        acc += dt;
        while (acc >= STEP) {
            game.update(STEP, keys); keys.upHit = false; keys.downHit = false; acc -= STEP;
            for (const e of game.events) {
                ren.event(e, game); sound.play(e.type);
                if (e.type === 'go' && aj.musica) sound.startMusic(false);
                if (e.type === 'caught' || e.type === 'escaped' || e.type === 'timeout') sound.stopMusic();
            }
            game.events.length = 0;
            if (game.state === 'play' && game.time < 15 && sound.tempo !== 172 && aj.musica) { sound.stopMusic(); sound.startMusic(true); }
            if (game.state === 'over') { const g = game; setTimeout(() => gameOver(g), 1400); mode = 'ending'; break; }
        }
        ren.frame(game, dt);
    } else if ((mode === 'ending' || mode === 'pause' || mode === 'fim') && game) {
        ren.frame(game, mode === 'ending' ? dt : 0);
    } else {
        // menu: a loja ao fundo, com o ladrão correndo
        demo.update(dt, {}); demo.events.length = 0;
        if (demo.state !== 'play' && demo.state !== 'intro') demo = new Game(Date.now());
        ren.frame(demo, dt, demo.thief);
    }
}
toMenu();
requestAnimationFrame(loop);
window.__pl = { get game() { return game; }, get mode() { return mode; }, keys, start: startGame, sound };
