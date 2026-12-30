// Pega-Ladrão — sons de fliperama feitos na hora (onda quadrada, triângulo e ruído) e a música de perseguição.
// A música é original, composta para o jogo. Nada de arquivos de áudio.
// Copyright (C) 2026 Anderson Höfelmann — GPL-3.0-or-later

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
// melodia (número MIDI ou 0 = pausa), uma nota por colcheia, 4 compassos que se repetem com variação
const LEAD = [
    69, 0, 72, 69, 76, 0, 74, 72, 71, 0, 72, 74, 76, 0, 0, 0,
    69, 0, 72, 69, 77, 0, 76, 74, 72, 0, 71, 69, 71, 0, 0, 0,
    74, 0, 77, 74, 81, 0, 79, 77, 76, 0, 77, 79, 81, 0, 79, 77,
    76, 74, 72, 71, 69, 0, 71, 72, 68, 0, 71, 0, 69, 0, 0, 0,
];
const BASS = [45, 45, 57, 45, 45, 45, 57, 45, 41, 41, 53, 41, 43, 43, 55, 43, 45, 45, 57, 45, 45, 45, 57, 45, 41, 41, 53, 41, 40, 40, 52, 40,
    50, 50, 62, 50, 50, 50, 62, 50, 45, 45, 57, 45, 45, 45, 57, 45, 41, 41, 53, 41, 43, 43, 55, 43, 40, 40, 52, 40, 45, 45, 57, 45];

export class Sound {
    constructor() { this.ctx = null; this.music = true; this.fx = true; this.volMusic = 0.6; this.volFx = 0.8; this.playing = false; this.step = 0; this.nextT = 0; this.tempo = 150; }
    unlock() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
            this.ctx = new AC();
            this.master = this.ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ctx.destination);
            this.mus = this.ctx.createGain(); this.mus.connect(this.master);
            this.sfx = this.ctx.createGain(); this.sfx.connect(this.master);
            const len = this.ctx.sampleRate * 0.5; this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
            const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
            this.applyVolumes();
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
    }
    applyVolumes() { if (!this.ctx) return; this.mus.gain.value = this.music ? this.volMusic * 0.35 : 0; this.sfx.gain.value = this.fx ? this.volFx * 0.6 : 0; }

    tone(type, f0, f1, dur, vol = 0.3, when = 0, dest = this.sfx) {
        const c = this.ctx; if (!c) return;
        const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
        o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
    }
    hiss(dur, vol = 0.25, when = 0, hp = 1000, dest = this.sfx) {
        const c = this.ctx; if (!c) return;
        const t = c.currentTime + when, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
        s.buffer = this.noise; f.type = 'highpass'; f.frequency.value = hp;
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur + 0.02);
    }
    play(name) {
        if (!this.ctx || !this.fx) return;
        switch (name) {
            case 'jump': this.tone('square', 300, 700, 0.14, 0.18); break;
            case 'hit': this.hiss(0.25, 0.4, 0, 400); this.tone('square', 180, 60, 0.3, 0.25); break;
            case 'coin': this.tone('square', 988, 988, 0.06, 0.2); this.tone('square', 1319, 1319, 0.18, 0.2, 0.06); break;
            case 'esc': this.tone('triangle', 220, 330, 0.25, 0.25); break;
            case 'elevator': this.tone('triangle', 330, 330, 0.08, 0.2); this.tone('triangle', 262, 262, 0.1, 0.2, 0.1); break;
            case 'ding': this.tone('sine', 1047, 1047, 0.5, 0.3); this.tone('sine', 784, 784, 0.6, 0.25, 0.18); break;
            case 'drop': this.tone('square', 660, 440, 0.08, 0.1); break;
            case 'taunt': this.tone('square', 523, 523, 0.07, 0.12); this.tone('square', 392, 392, 0.12, 0.12, 0.08); break;
            case 'go': [523, 659, 784, 1047].forEach((f, i) => this.tone('square', f, f, 0.1, 0.18, i * 0.08)); break;
            case 'turn': this.tone('square', 392, 392, 0.12, 0.15); this.tone('square', 392, 392, 0.12, 0.15, 0.25); this.tone('square', 784, 784, 0.25, 0.15, 0.5); break;
            case 'caught': [523, 659, 784, 659, 784, 1047].forEach((f, i) => this.tone('square', f, f, 0.12, 0.2, i * 0.09)); break;
            case 'escaped': [523, 494, 466, 440, 415, 392].forEach((f, i) => this.tone('square', f, f, 0.14, 0.2, i * 0.12)); this.hiss(1.2, 0.2, 0, 2000); break;
            case 'timeout': this.tone('square', 880, 880, 0.15, 0.2); this.tone('square', 880, 880, 0.15, 0.2, 0.25); this.tone('square', 440, 220, 0.5, 0.2, 0.5); break;
            case 'over': [392, 370, 349, 330].forEach((f, i) => this.tone('triangle', f, f, 0.35, 0.3, i * 0.32)); break;
            case 'life': [659, 784, 988, 1319].forEach((f, i) => this.tone('square', f, f, 0.08, 0.18, i * 0.07)); break;
            case 'click': this.tone('square', 880, 880, 0.03, 0.1); break;
        }
    }

    // ── música ──
    startMusic(fast = false) { this.tempo = fast ? 172 : 150; if (this.playing || !this.ctx) return; this.playing = true; this.step = 0; this.nextT = this.ctx.currentTime + 0.05; this.timer = setInterval(() => this.schedule(), 40); }
    stopMusic() { this.playing = false; clearInterval(this.timer); }
    schedule() {
        const c = this.ctx; if (!c) return;
        const eighth = 60 / this.tempo / 2;
        while (this.nextT < c.currentTime + 0.15) {
            const i = this.step % LEAD.length, when = this.nextT - c.currentTime;
            if (LEAD[i]) this.tone('square', NOTE(LEAD[i]), NOTE(LEAD[i]), eighth * 0.9, 0.16, when, this.mus);
            this.tone('triangle', NOTE(BASS[i]), NOTE(BASS[i]), eighth * 0.95, 0.35, when, this.mus);
            if (i % 2 === 1) this.hiss(0.03, 0.08, when, 6000, this.mus);
            if (i % 8 === 4) this.hiss(0.09, 0.14, when, 1500, this.mus);
            this.step++; this.nextT += eighth;
        }
    }
}
