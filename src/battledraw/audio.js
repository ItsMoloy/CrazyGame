// Sound engine: random sound-board effects (myinstants.com rips in /assets/sounds)
// decoded via Web Audio, with procedural synth fallback if a file fails to load.

const SOUND_FILES = {
    kick: ['kick1.mp3', 'kick2.mp3', 'kick3.mp3', 'kick4.mp3'],
    whistle: ['whistle1.mp3', 'whistle2.mp3'],
    cheer: ['cheer1.mp3', 'cheer2.mp3', 'cheer3.mp3'],
    aww: ['aww.mp3'],
    boo: ['boo.mp3'],
    boom: ['boom1.mp3', 'boom2.mp3'],
    // clean impact / hit sounds for melee combat
    punch: ['body-impact.mp3', 'body-hit.mp3', 'body-hit-sound-effect.mp3', 'slap1.mp3', 'smack1.mp3', 'cartoon-punch-sound-effect.mp3'],
    ko: ['knock-out-hit-sound.mp3'],
    whoosh: ['whoosh1.mp3', 'whoosh2.mp3'],
    faaa: ['faaa1.mp3', 'faaa2.mp3', 'faaa3.mp3'],
    baap: ['baap.mp3'],
    siu: ['siu1.mp3', 'siu2.mp3', 'siu3.mp3'],
    ambience: ['goal1.mp3', 'goal2.mp3', 'goal3.mp3', 'goal4.mp3'],
    funny: ['haha.mp3', 'romanceeeeeeeeeeeeee.mp3', 'ki.mp3'],
    goal: ['goal1.mp3', 'goal2.mp3', 'goal3.mp3', 'goal4.mp3'],
};

export class AudioSys {
    constructor() {
        this.ctx = null;
        this.master = null;
        this.buffers = {};       // group -> [AudioBuffer]
        this.loading = null;
        this.muted = false;
        this._last = {};
        this._noiseBuf = null;
    }

    ensure() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            this.ctx = new AC();
            this.master = this.ctx.createGain();
            this.master.gain.value = 0.5;
            this.master.connect(this.ctx.destination);
            const len = this.ctx.sampleRate;
            this._noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
            const d = this._noiseBuf.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
            this._loadFiles();
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
    }

    async _loadFiles() {
        this.loading = (async () => {
            for (const [group, files] of Object.entries(SOUND_FILES)) {
                this.buffers[group] = [];
                await Promise.all(files.map(async f => {
                    try {
                        const res = await fetch('/assets/sounds/' + f);
                        if (!res.ok) return;
                        const arr = await res.arrayBuffer();
                        const buf = await this.ctx.decodeAudioData(arr);
                        this.buffers[group].push(buf);
                    } catch (e) { /* fallback to synth */ }
                }));
            }
        })();
        return this.loading;
    }

    setMuted(m) {
        this.muted = m;
        if (this.master) this.master.gain.value = m ? 0 : 0.5;
    }

    ok(name, ms) {
        const now = performance.now();
        if (this._last[name] && now - this._last[name] < ms) return false;
        this._last[name] = now;
        return true;
    }

    // play a random buffer from a group
    play(group, { vol = 0.5, rate = 1, throttle = 0 } = {}) {
        if (!this.ctx || this.muted) return false;
        if (throttle && !this.ok(group, throttle)) return false;
        const list = this.buffers[group];
        if (!list || !list.length) return false;
        const buf = list[(Math.random() * list.length) | 0];
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = rate * (0.92 + Math.random() * 0.16);
        const g = this.ctx.createGain();
        g.gain.value = vol;
        src.connect(g).connect(this.master);
        src.start();
        return true;
    }

    // ---------- synth fallback primitives ----------
    tone({ freq = 440, freq2 = null, type = 'sine', dur = 0.15, vol = 0.3, when = 0 }) {
        if (!this.ctx || this.muted) return;
        const t = this.ctx.currentTime + when;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        if (freq2) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), t + dur);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g).connect(this.master);
        o.start(t);
        o.stop(t + dur + 0.02);
    }

    noise({ dur = 0.2, vol = 0.3, type = 'lowpass', freq = 1000, freq2 = null, when = 0 }) {
        if (!this.ctx || this.muted || !this._noiseBuf) return;
        const t = this.ctx.currentTime + when;
        const src = this.ctx.createBufferSource();
        src.buffer = this._noiseBuf;
        src.loop = true;
        const f = this.ctx.createBiquadFilter();
        f.type = type;
        f.frequency.setValueAtTime(freq, t);
        if (freq2) f.frequency.exponentialRampToValueAtTime(Math.max(30, freq2), t + dur);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(f).connect(g).connect(this.master);
        src.start(t);
        src.stop(t + dur + 0.02);
    }

    // ---------- game SFX (random file, synth fallback) ----------
    kick() {
        if (!this.play('kick', { vol: 0.55, throttle: 70 })) {
            this.tone({ freq: 160, freq2: 50, type: 'sine', dur: 0.12, vol: 0.35 });
            this.noise({ dur: 0.04, vol: 0.12, type: 'highpass', freq: 3000 });
        }
    }

    hit() {
        // punch / body-hit on melee connect — occasional "are baap re yaad aya!"
        if (Math.random() < 0.14 && this.play('baap', { vol: 0.65, throttle: 1200 })) return;
        if (!this.play('punch', { vol: 0.6, throttle: 60 })) {
            this.noise({ dur: 0.06, vol: 0.15, type: 'bandpass', freq: 900 });
        }
    }

    swing() {
        // whoosh as a limb/shot comes in
        if (!this.play('whoosh', { vol: 0.4, rate: 1.1, throttle: 70 })) {
            this.noise({ dur: 0.12, vol: 0.15, type: 'bandpass', freq: 600, freq2: 2400 });
        }
    }

    commentary() {
        // match-commentary "GOAL!" style line
        this.play('goal', { vol: 0.55, throttle: 2500 });
    }

    whistle() {
        if (!this.play('whistle', { vol: 0.7, throttle: 350 })) {
            this.tone({ freq: 2350, type: 'square', dur: 0.4, vol: 0.12 });
        }
    }

    cheer(big = false) {
        if (!this.play('cheer', { vol: big ? 0.8 : 0.4, throttle: big ? 600 : 400 })) {
            this.noise({ dur: big ? 1.4 : 0.8, vol: big ? 0.35 : 0.2, type: 'bandpass', freq: 700, freq2: 1400 });
        }
    }

    aww() {
        this.play('aww', { vol: 0.5, throttle: 500 }) ||
            this.noise({ dur: 0.7, vol: 0.18, type: 'bandpass', freq: 500, freq2: 300 });
    }

    boo() {
        this.play('boo', { vol: 0.55, throttle: 500 }) ||
            this.tone({ freq: 220, freq2: 160, type: 'sawtooth', dur: 0.5, vol: 0.15 });
    }

    explosion() {
        if (!this.play('boom', { vol: 0.8, throttle: 90 })) {
            this.noise({ dur: 0.5, vol: 0.5, type: 'lowpass', freq: 900, freq2: 80 });
            this.tone({ freq: 110, freq2: 30, type: 'sine', dur: 0.45, vol: 0.5 });
        }
    }

    card(kind) {
        if (kind === 'red') { this.boo(); return; }
        if (!this.play('whistle', { vol: 0.5, throttle: 300 })) {
            this.tone({ freq: 520, type: 'square', dur: 0.12, vol: 0.14 });
            this.tone({ freq: 392, type: 'square', dur: 0.16, vol: 0.14, when: 0.13 });
        }
    }

    faaa() {
        // one "faaa!" per 5s max — no spam
        this.play('faaa', { vol: 0.7, throttle: 5000 });
    }

    funny() {
        // random comedy clip mixed into the brawl
        this.play('funny', { vol: 0.55, throttle: 9000 });
    }

    siu() {
        // CR7's "Siuuu!" on his hits
        this.play('siu', { vol: 0.65, throttle: 900 });
    }

    ambient() {
        // background match commentary, low in the mix
        this.play('ambience', { vol: 0.3, throttle: 20000 });
    }

    ko() {
        this.play('ko', { vol: 0.8, throttle: 400 });
    }

    win() {
        this.commentary();
        this.cheer(true);
        this.tone({ freq: 523, type: 'triangle', dur: 0.15, vol: 0.2 });
        this.tone({ freq: 659, type: 'triangle', dur: 0.15, vol: 0.2, when: 0.14 });
        this.tone({ freq: 784, type: 'triangle', dur: 0.3, vol: 0.2, when: 0.28 });
    }

    siuu() {
        // Siu commentary removed — leap stays silent
    }

    pop() {
        this.tone({ freq: 380, freq2: 720, type: 'sine', dur: 0.09, vol: 0.15 });
    }

    click() {
        this.tone({ freq: 700, freq2: 900, type: 'triangle', dur: 0.05, vol: 0.12 });
    }
}
