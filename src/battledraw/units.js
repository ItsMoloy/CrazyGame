// Football star unit definitions, chibi sprites, and combat behaviour.

export const TYPES = {
    messi: {
        name: 'Messi', role: 'Playmaker',
        hp: 130, speed: 88, r: 10,
        jersey: '#5aa9ff', trim: '#ffffff',
        hair: '#232323', skin: '#f2c9a0', range: 55, reach: 95,
    },
    ronaldo: {
        name: 'Ronaldo', role: 'Striker',
        hp: 130, speed: 66, r: 11,
        jersey: '#f4f4f4', trim: '#e03131',
        hair: '#7a4a21', skin: '#d9a066', range: 60, reach: 100,
    },
    neyman: {
        name: 'Neymar', role: 'Trickster',
        hp: 130, speed: 92, r: 10,
        jersey: '#ffd43b', trim: '#2b8a3e',
        hair: '#f5d76e', skin: '#c98d5e', range: 30, reach: 30,
    },
    mbappe: {
        name: 'Mbappé', role: 'Speedster',
        hp: 130, speed: 104, r: 10,
        jersey: '#1971c2', trim: '#d0ebff',
        hair: '#101418', skin: '#8d5524', range: 60, reach: 95,
    },
    lewandowski: {
        name: 'Lewandowski', role: 'Target Man',
        hp: 130, speed: 62, r: 11,
        jersey: '#e03131', trim: '#ffd43b',
        hair: '#c9a06a', skin: '#f0c8a0', range: 60, reach: 100,
    },
    suarez: {
        name: 'Suárez', role: 'Poacher',
        hp: 130, speed: 90, r: 10,
        jersey: '#1098ad', trim: '#e3fafc',
        hair: '#3b2f2f', skin: '#c98d5e', range: 28, reach: 30,
    },
    yamal: {
        name: 'Yamal', role: 'Winger',
        hp: 130, speed: 100, r: 10,
        jersey: '#004d98', trim: '#a50044',
        hair: '#2b2118', skin: '#e0aa7e', range: 30, reach: 30,
    },
    ramos: {
        name: 'Ramos', role: 'Wall',
        hp: 130, speed: 76, r: 11,
        jersey: '#f1f3f5', trim: '#c92a2a',
        hair: '#3b2f2f', skin: '#e8b98a', range: 55, reach: 70,
    },
    bellingham: {
        name: 'Bellingham', role: 'Engine',
        hp: 130, speed: 84, r: 11,
        jersey: '#f8f9fa', trim: '#f4c20d',
        hair: '#4a3524', skin: '#f0c8a0', range: 55, reach: 95,
    },
    modric: {
        name: 'Modrić', role: 'Maestro',
        hp: 130, speed: 80, r: 10,
        jersey: '#c92a2a', trim: '#f8f9fa',
        hair: '#e8c96a', skin: '#f0c8a0', range: 30, reach: 30,
    },
    haaland: {
        name: 'Haaland', role: 'Target Man',
        hp: 130, speed: 74, r: 12,
        jersey: '#c92a2a', trim: '#1971c2',
        hair: '#d9b45c', skin: '#f0c8a0', range: 60, reach: 100,
    },
    debruyne: {
        name: 'De Bruyne', role: 'Playmaker',
        hp: 130, speed: 82, r: 10,
        jersey: '#c92a2a', trim: '#ffd43b',
        hair: '#2b2118', skin: '#e8b98a', range: 30, reach: 30,
    },
    kane: {
        name: 'Kane', role: 'Striker',
        hp: 130, speed: 70, r: 11,
        jersey: '#f8f9fa', trim: '#1c7ed6',
        hair: '#e8c96a', skin: '#f0c8a0', range: 60, reach: 100,
    },
    gk: {
        name: 'Keeper', role: 'Guardian',
        hp: 170, speed: 70, r: 12,
        jersey: '#ff922b', trim: '#1c7ed6',
        hair: '#22252a', skin: '#e8b98a', range: 36, reach: 60,
    },
};

// sideline coaches — ride in on bikes, red-card whole teams
export const COACHES = {
    mourinho: {
        name: 'Mourinho', role: 'The Special One',
        jersey: '#343a40', trim: '#ffd43b',
    },
    pep: {
        name: 'Guardiola', role: 'The Professor',
        jersey: '#274b8f', trim: '#ffffff',
    },
};

// ---------- SVG cartoon player sprites ----------
// 3 poses per player: [run1, run2, idle]
const SPRITE_TYPES = ['messi','ronaldo','neyman','mbappe','lewandowski','suarez','yamal','ramos','bellingham','modric','haaland','debruyne','kane','gk','neuer','courtois','mourinho','pep'];
const SPRITE_POSES = ['run1', 'run2', 'idle'];
const bodyFrames = {};   // type -> [HTMLImageElement x3]
const faces = {};        // type -> HTMLImageElement (real face PNG)
const FACE_TYPES = ['messi','ronaldo','neyman','mbappe','lewandowski','suarez','yamal','ramos','bellingham','modric','haaland','debruyne','kane','neuer','courtois','mourinho','pep'];

export function getBodyFrames(type) { return bodyFrames[type] || null; }
export function getBodySprite(type) { const f = bodyFrames[type]; return f ? f[2] : null; }
export function getFace(type) { return faces[type] || null; }
export function getCutout(type) { return null; } // legacy — photos replaced by SVG + real face

export function loadFaces() {
    const jobs = [];
    for (const type of SPRITE_TYPES) {
        bodyFrames[type] = new Array(SPRITE_POSES.length).fill(null);
        SPRITE_POSES.forEach((pose, i) => {
            jobs.push(new Promise(res => {
                const img = new Image();
                img.onload = () => { bodyFrames[type][i] = img; res(); };
                img.onerror = () => res();
                img.src = `/assets/players/svg/${type}_${pose}.svg`;
            }));
        });
    }
    for (const type of FACE_TYPES) {
        jobs.push(new Promise(res => {
            const img = new Image();
            img.onload = () => { faces[type] = img; res(); };
            img.onerror = () => res();
            img.src = `/assets/players/faces/${type}.png`;
        }));
    }
    return Promise.all(jobs);
}

// ---------- sprite prerender (chibi, front-facing) ----------
const spriteCache = {};
export function getSprite(type) {
    if (spriteCache[type]) return spriteCache[type];
    const t = TYPES[type];
    const S = 64, c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const cx = S / 2;

    // soft shadow
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath(); g.ellipse(cx, S - 14, 17, 6, 0, 0, Math.PI * 2); g.fill();

    // boots (two little feet at bottom)
    g.fillStyle = '#343a40';
    g.beginPath(); g.ellipse(cx - 8, S - 12, 5, 3.4, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx + 8, S - 12, 5, 3.4, 0, 0, Math.PI * 2); g.fill();

    // torso / jersey (rounded)
    g.fillStyle = t.jersey;
    roundRect(g, cx - 16, S - 34, 32, 26, 10); g.fill();
    g.strokeStyle = t.trim; g.lineWidth = 3;
    roundRect(g, cx - 16, S - 34, 32, 26, 10); g.stroke();
    // collar
    g.fillStyle = t.trim;
    g.fillRect(cx - 7, S - 36, 14, 5);
    // arms
    g.fillStyle = t.jersey;
    g.beginPath(); g.arc(cx - 19, S - 26, 5.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(cx + 19, S - 26, 5.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = t.trim; g.lineWidth = 2;
    g.beginPath(); g.arc(cx - 19, S - 26, 5.5, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(cx + 19, S - 26, 5.5, 0, Math.PI * 2); g.stroke();

    // head
    const hy = S - 48;
    g.fillStyle = t.skin;
    g.beginPath(); g.arc(cx, hy, 15, 0, Math.PI * 2); g.fill();
    // ears
    g.beginPath(); g.arc(cx - 14.5, hy + 2, 3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(cx + 14.5, hy + 2, 3, 0, Math.PI * 2); g.fill();

    // hair (per-player styles)
    g.fillStyle = t.hair;
    if (type === 'messi') {
        // short dark crop + beard
        g.beginPath(); g.arc(cx, hy - 3, 15, Math.PI * 1.05, Math.PI * 1.95); g.fill();
        g.beginPath(); g.ellipse(cx, hy + 9, 10, 5.5, 0, 0, Math.PI); g.fill();
    } else if (type === 'ronaldo') {
        // swept brown hair
        g.beginPath(); g.arc(cx, hy - 4, 15, Math.PI * 1.02, Math.PI * 1.98); g.fill();
        g.beginPath(); g.ellipse(cx + 5, hy - 13, 9, 5, -0.4, 0, Math.PI * 2); g.fill();
    } else if (type === 'neyman') {
        // blond mane
        g.beginPath(); g.arc(cx, hy - 2, 16, Math.PI * 0.95, Math.PI * 2.05); g.fill();
        g.beginPath(); g.arc(cx - 13, hy + 4, 5, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(cx + 13, hy + 4, 5, 0, Math.PI * 2); g.fill();
    } else {
        // keeper: headband + short hair
        g.fillStyle = '#f8f9fa';
        g.fillRect(cx - 15, hy - 8, 30, 6);
        g.fillStyle = t.hair;
        g.beginPath(); g.arc(cx, hy - 4, 15, Math.PI * 1.05, Math.PI * 1.95); g.fill();
    }

    // face: eyes + smile
    g.fillStyle = '#2b2b2b';
    g.beginPath(); g.arc(cx - 5.5, hy + 1, 1.8, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(cx + 5.5, hy + 1, 1.8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#2b2b2b'; g.lineWidth = 1.6;
    g.beginPath(); g.arc(cx, hy + 5, 5, 0.25, Math.PI - 0.25); g.stroke();

    spriteCache[type] = c;
    return c;
}

function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
}

// ---------- unit ----------
let nextId = 1;

export class Unit {
    constructor(type, x, y, team) {
        const t = TYPES[type];
        this.id = nextId++;
        this.type = type;
        this.x = x; this.y = y;
        this.vx = 0; this.vy = 0;
        this.angle = Math.random() * Math.PI * 2;
        this.hp = t.hp; this.maxHp = t.hp;
        this.r = t.r;
        this.team = team || null;
        this.stun = 0;
        this.confuse = 0;
        this.confuseT = 0;      // wander direction timer
        this.wanderA = 0;
        this.spawnT = 0;
        this.hitFlash = 0;
        this.cdShoot = 0;
        this.cdMelee = 0;
        this.cdAbility = 0;
        this.cdConfuse = 2 + Math.random() * 3;
        this.siuu = null;       // {t, tx, ty} leap state for Ronaldo
        this.siuuAir = 0;
        this.trapCd = { yellow: 0, red: 0 };
        this.kickAnim = 0;
        this.fightAnim = null;  // {kind, t, dur} — signature move visual
        this.speedBoost = 0;
        this.anchor = null;     // goalkeepers leash to their end
        this.leashR = 0;
        this.look = null;       // sprite override (neuer/courtois keepers)
    }

    get alive() { return this.hp > 0; }
    get confused() { return this.confuse > 0; }
    get stunned() { return this.stun > 0; }

    update(dt, w) {
        const t = TYPES[this.type];
        this.spawnT += dt;
        this.hitFlash = Math.max(0, this.hitFlash - dt * 5);
        this.kickAnim = Math.max(0, this.kickAnim - dt * 6);
        if (this.fightAnim) { this.fightAnim.t -= dt; if (this.fightAnim.t <= 0) this.fightAnim = null; }
        this.speedBoost = Math.max(0, this.speedBoost - dt);
        this.cdShoot -= dt; this.cdMelee -= dt; this.cdAbility -= dt;
        this.cdConfuse -= dt;
        this.trapCd.yellow -= dt; this.trapCd.red -= dt;
        if (this.stun > 0) this.stun -= dt;
        if (this.confuse > 0) {
            this.confuse -= dt;
            this.confuseT -= dt;
            if (this.confuseT <= 0) { this.confuseT = 0.4 + Math.random() * 0.4; this.wanderA = Math.random() * Math.PI * 2; }
        }

        // Ronaldo "Siuuu" leap
        if (this.siuu) {
            this.siuu.t -= dt;
            const s = this.siuu;
            const dx = s.tx - this.x, dy = s.ty - this.y;
            const d = Math.hypot(dx, dy) || 1;
            const leapSpeed = 520;
            this.vx = (dx / d) * leapSpeed; this.vy = (dy / d) * leapSpeed;
            this.angle = Math.atan2(dy, dx);
            this.x += this.vx * dt; this.y += this.vy * dt;
            this.siuuAir = Math.min(1, this.siuuAir + dt * 4);
            if (this.siuu.t <= 0) {
                // SHOCKWAVE — small and rare now
                w.shockwave(this.x, this.y, 95, 12, 200, this, true);
                this.siuu = null; this.siuuAir = 0;
                this.cdAbility = 10;
            }
            w.terrain.resolveUnit(this, dt);
            return;
        }

        if (this.stunned || this.spawnT < 0.15) {
            // still slide to a stop
            this.vx *= Math.pow(0.001, dt); this.vy *= Math.pow(0.001, dt);
            this.x += this.vx * dt; this.y += this.vy * dt;
            w.terrain.resolveUnit(this, dt);
            return;
        }

        // ---- pick target: nearest hostile ----
        let target = null, best = Infinity;
        if (w.battleStarted || !w.teamMode) {
            for (const u of w.units) {
                if (u === this || !u.alive) continue;
                if (!w.hostile(this, u)) continue;
                const dx = u.x - this.x, dy = u.y - this.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < best) { best = d2; target = u; }
            }
        }
        let dist = target ? Math.sqrt(best) : Infinity;

        // a brawling coach pulls a crowd — every player charges him at speed
        const brawler = w.coaches.find(c => c.phase === 'brawl');
        if (brawler && this.type !== 'gk') {
            target = brawler;
            dist = Math.hypot(brawler.x - this.x, brawler.y - this.y);
        }

        // ---- behaviour ----
        let moveX = 0, moveY = 0, wantSpeed = t.speed * (this.speedBoost > 0 ? 1.22 : 1);
        if (target && target.isCoach) wantSpeed *= 1.7; // full sprint to catch the coach
        const adx = this.anchor ? this.anchor.x - this.x : 0;
        const ady = this.anchor ? this.anchor.y - this.y : 0;
        const ad = Math.hypot(adx, ady);
        const leashed = this.anchor && ad > this.leashR;

        if (this.confused) {
            moveX = Math.cos(this.wanderA); moveY = Math.sin(this.wanderA);
            wantSpeed = t.speed * 0.5;
        } else if (leashed) {
            // dragged back toward goal
            moveX = adx / (ad || 1); moveY = ady / (ad || 1);
        } else if (target) {
            const dx = (target.x - this.x) / (dist || 1);
            const dy = (target.y - this.y) / (dist || 1);
            this.angle = Math.atan2(dy, dx);

            const engage = t.range || 60;
            const tooClose = dist < engage * 0.7;

            if (tooClose) {
                // back off slightly while attacking
                moveX = -dx * 0.4; moveY = -dy * 0.4;
            } else if (dist > engage) {
                moveX = dx; moveY = dy;
            }
            // strafe a little for melee types
            if ((this.type === 'neyman' || this.type === 'suarez' || this.type === 'modric' || this.type === 'debruyne') && dist < 90) {
                moveX += -dy * 0.6; moveY += dx * 0.6;
            }

            if (!this.confused) this.tryAttack(target, dist, w);
        } else {
            // idle drift
            this.angle += dt * 0.5;
        }

        // ---- special abilities ----
        this.trySpecial(target, dist, w);

        // ---- separation from neighbours ----
        let sepX = 0, sepY = 0;
        for (const u of w.nearby(this.x, this.y, this.r * 3)) {
            if (u === this || !u.alive) continue;
            const dx = this.x - u.x, dy = this.y - u.y;
            const d = Math.hypot(dx, dy) || 0.01;
            const min = this.r + u.r;
            if (d < min) {
                const push = (min - d) / min;
                sepX += (dx / d) * push * 60;
                sepY += (dy / d) * push * 60;
            }
        }
        moveX += sepX / 60; moveY += sepY / 60;

        // ---- integrate ----
        const ml = Math.hypot(moveX, moveY);
        if (ml > 0.01) {
            moveX /= ml; moveY /= ml;
            const ice = w.terrain.isIce(this.x, this.y);
            const accel = ice ? 260 : 1400;      // slippery turf = low grip
            const targetVx = moveX * wantSpeed, targetVy = moveY * wantSpeed;
            const k = ice ? Math.min(1, accel * dt / Math.max(wantSpeed, 1)) : Math.min(1, (ice ? 3 : 10) * dt);
            this.vx += (targetVx - this.vx) * k;
            this.vy += (targetVy - this.vy) * k;
        } else {
            const fr = iceFactor(w, this);
            this.vx *= Math.pow(fr, dt * 60 / 60);
            this.vy *= Math.pow(fr, dt);
        }
        // cap speed
        const sp = Math.hypot(this.vx, this.vy);
        const maxSp = t.speed * (this.speedBoost > 0 ? 1.5 : 1);
        if (sp > maxSp) { this.vx = this.vx / sp * maxSp; this.vy = this.vy / sp * maxSp; }

        this.x += this.vx * dt;
        this.y += this.vy * dt;
        if (!target && ml < 0.01) this.angle += dt * 0.3;

        w.terrain.resolveUnit(this, dt);
        w.terrain.checkTrap(this, w);
    }

    tryAttack(target, dist, w) {
        // keepers don't fight — they just guard the line
        if (this.type === 'gk') return;
        // everyone piles onto a brawling coach
        if (target.isCoach) {
            if (dist > 38 || this.cdMelee > 0) return;
            this.cdMelee = 0.6;
            this.kickAnim = 1;
            this.fightAnim = { kind: 'strike', t: 0.35, dur: 0.35 };
            w.coachHit(this, target, 6, 170);
            w.audio.swing();
            return;
        }
        const reach = { neyman: 30, suarez: 30, lewandowski: 36, yamal: 30, ramos: 34, mbappe: 26, modric: 30, debruyne: 30, haaland: 36, kane: 34, bellingham: 30 }[this.type] || 26;
        if (dist > reach || this.cdMelee > 0) return;

        if (this.type === 'neyman') {
            // skill moves — tricks leave the defender confused
            this.cdMelee = 0.4;
            w.meleeHit(this, target, 6, 110);
            if (target.alive && Math.random() < 0.35) target.confuse = Math.max(target.confuse, 1);
            this.speedBoost = Math.max(this.speedBoost, 0.3);
            this.kickAnim = 1;
            this.fightAnim = { kind: 'feint', t: 0.4, dur: 0.4 };
            w.audio.swing();
        } else if (this.type === 'suarez') {
            // poacher — nasty close finishes, mind-games
            this.cdMelee = 0.45;
            w.meleeHit(this, target, 6, 130);
            if (target.alive && Math.random() < 0.3) target.confuse = Math.max(target.confuse, 1);
            this.speedBoost = Math.max(this.speedBoost, 0.35);
            this.kickAnim = 1;
            this.fightAnim = { kind: 'poke', t: 0.32, dur: 0.32 };
            w.audio.swing();
        } else if (this.type === 'lewandowski') {
            // aerial threat — headers splash onto nearby defenders
            this.cdMelee = 0.75;
            w.meleeHit(this, target, 6, 220);
            for (const v of w.units) {
                if (v === target || v === this || !v.alive || !w.hostile(this, v)) continue;
                if (Math.hypot(v.x - target.x, v.y - target.y) < 28) w.meleeHit(this, v, 3, 90);
            }
            this.kickAnim = 1;
            this.fightAnim = { kind: 'header', t: 0.5, dur: 0.5 };
            w.audio.swing();
            w.audio.hit();
        } else if (this.type === 'yamal') {
            // elastic dribble — quick feint flurry, rubbery stretch
            this.cdMelee = 0.4;
            w.meleeHit(this, target, 6, 120);
            this.speedBoost = Math.max(this.speedBoost, 0.4);
            this.kickAnim = 1;
            this.fightAnim = { kind: 'elastic', t: 0.4, dur: 0.4 };
            w.audio.swing();
        } else if (this.type === 'ramos') {
            // last-man slide tackle — drops the victim, reads shots
            this.cdMelee = 0.7;
            w.meleeHit(this, target, 6, 240);
            if (target.alive) target.stun = Math.max(target.stun, 0.45);
            this.kickAnim = 1;
            this.fightAnim = { kind: 'slide', t: 0.55, dur: 0.55 };
            w.puff(this.x, this.y, '#d8c9a3', 10);
            w.audio.swing();
            w.audio.hit();
        } else if (this.type === 'ronaldo') {
            // CR7 thunderous strike — huge wind-up lunge
            this.cdMelee = 0.85;
            w.meleeHit(this, target, 6, 200);
            this.kickAnim = 1;
            this.fightAnim = { kind: 'strike', t: 0.42, dur: 0.42 };
            if (target.alive) target.stun = Math.max(target.stun, 0.3); // CR7 power
            w.puff(target.x, target.y, '#ffd43b', 8);
            w.audio.swing();
            w.audio.hit();
            w.audio.siu();
        } else if (this.type === 'mbappe') {
            // slalom burst — cuts through, clips whoever is beside the carrier
            this.cdMelee = 0.5;
            w.meleeHit(this, target, 6, 150);
            for (const v of w.units) {
                if (v === target || v === this || !v.alive || !w.hostile(this, v)) continue;
                if (Math.hypot(v.x - target.x, v.y - target.y) < 24) w.meleeHit(this, v, 3, 80);
            }
            this.speedBoost = Math.max(this.speedBoost, 0.45);
            this.kickAnim = 1;
            this.fightAnim = { kind: 'dash', t: 0.32, dur: 0.32 };
            w.audio.swing();
        } else if (this.type === 'bellingham') {
            // box-to-box engine — shoulder-to-shoulder power runs
            this.cdMelee = 0.65;
            w.meleeHit(this, target, 6, 280);
            this.kickAnim = 1;
            this.fightAnim = { kind: 'strike', t: 0.4, dur: 0.4 };
            w.puff(target.x, target.y, '#f4c20d', 6);
            w.audio.swing();
            w.audio.hit();
        } else if (this.type === 'modric') {
            // no-look outside foot — keeps defenders guessing
            this.cdMelee = 0.5;
            w.meleeHit(this, target, 6, 120);
            if (target.alive && Math.random() < 0.3) target.confuse = Math.max(target.confuse, 1);
            this.kickAnim = 1;
            this.fightAnim = { kind: 'feint', t: 0.4, dur: 0.4 };
            w.audio.swing();
        } else if (this.type === 'haaland') {
            // target man — towering header smashes the whole defence
            this.cdMelee = 0.85;
            w.meleeHit(this, target, 6, 260);
            for (const v of w.units) {
                if (v === target || v === this || !v.alive || !w.hostile(this, v)) continue;
                if (Math.hypot(v.x - target.x, v.y - target.y) < 30) w.meleeHit(this, v, 3, 100);
            }
            this.kickAnim = 1;
            this.fightAnim = { kind: 'header', t: 0.5, dur: 0.5 };
            w.audio.swing();
            w.audio.hit();
        } else if (this.type === 'debruyne') {
            // assist king — his runs spring the whole attack line
            this.cdMelee = 0.6;
            w.meleeHit(this, target, 6, 130);
            for (const v of w.units) {
                if (v === this || !v.alive || w.hostile(this, v)) continue;
                if (Math.hypot(v.x - this.x, v.y - this.y) < 75) v.speedBoost = Math.max(v.speedBoost, 0.5);
            }
            this.kickAnim = 1;
            this.fightAnim = { kind: 'tap', t: 0.3, dur: 0.3 };
            w.audio.swing();
        } else if (this.type === 'kane') {
            // clinical finisher — cold, accurate, drops the defender
            this.cdMelee = 0.55;
            w.meleeHit(this, target, 6, 160);
            if (target.alive && Math.random() < 0.3) target.stun = Math.max(target.stun, 0.35);
            this.kickAnim = 1;
            this.fightAnim = { kind: 'strike', t: 0.4, dur: 0.4 };
            w.audio.swing();
        } else if (this.type === 'gk') {
            // keeper's punch — guards don't mess around
            this.cdMelee = 0.7;
            w.meleeHit(this, target, 6, 320);
            this.kickAnim = 1;
            this.fightAnim = { kind: 'strike', t: 0.4, dur: 0.4 };
            w.audio.swing();
            w.audio.hit();
        } else {
            // messi — close control, then a quick dribble-dash past the marker
            this.cdMelee = 0.55;
            w.meleeHit(this, target, 6, 100);
            if (Math.random() < 0.3) {
                this.speedBoost = Math.max(this.speedBoost, 0.5);
                this.fightAnim = { kind: 'dash', t: 0.3, dur: 0.3 };
            }
            this.kickAnim = 1;
            this.fightAnim = this.fightAnim || { kind: 'tap', t: 0.3, dur: 0.3 };
            w.audio.swing();
        }
    }

    trySpecial(target, dist, w) {
        if (this.confused || this.stunned || this.siuu || !target || target.isCoach) return;

        if (this.type === 'messi' && this.cdShoot <= 0 && dist > 30 && dist < 105) {
            this.cdShoot = 1.9;
            w.spawnProjectile({
                kind: 'magic', x: this.x, y: this.y,
                tx: 0, ty: 0, target,
                speed: 300, dmg: 9, kb: 240, r: 6,
                owner: this, life: 2.8, turn: 6,
            });
            this.kickAnim = 1;
            w.audio.kick();
        } else if (this.type === 'ronaldo' && dist > 30 && dist < 100 && this.cdShoot <= 0) {
            this.cdShoot = 3.0;
            const a = Math.atan2(this.vy, this.vx) || this.angle;
            w.spawnProjectile({
                kind: 'knuckle', x: this.x, y: this.y,
                vx: Math.cos(this.angle) * 520, vy: Math.sin(this.angle) * 520,
                speed: 520, dmg: 9, kb: 240, r: 8,
                owner: this, life: 2.2, wobble: Math.random() * 6,
            });
            this.kickAnim = 1;
            w.audio.kick();
            w.audio.siu();
        } else if (this.type === 'mbappe' && this.cdShoot <= 0 && dist > 30 && dist < 100) {
            // speedster rocket
            this.cdShoot = 1.5;
            w.spawnProjectile({
                kind: 'rocket', x: this.x, y: this.y,
                vx: Math.cos(this.angle) * 680, vy: Math.sin(this.angle) * 680,
                speed: 680, dmg: 9, kb: 160, r: 5,
                owner: this, life: 1.6,
            });
            this.kickAnim = 1;
            w.audio.kick();
        } else if (this.type === 'lewandowski' && this.cdShoot <= 0 && dist > 40 && dist < 100) {
            // thunderous header
            this.cdShoot = 3.2;
            w.spawnProjectile({
                kind: 'header', x: this.x, y: this.y,
                vx: Math.cos(this.angle) * 420, vy: Math.sin(this.angle) * 420,
                speed: 420, dmg: 9, kb: 250, r: 9,
                owner: this, life: 2.0,
            });
            this.kickAnim = 1;
            w.audio.kick();
        } else if (this.type === 'suarez' && this.cdShoot <= 0 && dist > 20 && dist < 75) {
            // poacher's snap shot
            this.cdShoot = 1.1;
            w.spawnProjectile({
                kind: 'poach', x: this.x, y: this.y,
                vx: Math.cos(this.angle) * 500, vy: Math.sin(this.angle) * 500,
                speed: 500, dmg: 9, kb: 140, r: 5,
                owner: this, life: 1.4,
            });
            this.kickAnim = 1;
            w.audio.kick();
        } else if (this.type === 'ramos' && this.cdShoot <= 0 && dist > 40 && dist < 100) {
            // towering headed shot
            this.cdShoot = 2.8;
            w.spawnProjectile({
                kind: 'header', x: this.x, y: this.y,
                vx: Math.cos(this.angle) * 430, vy: Math.sin(this.angle) * 430,
                speed: 430, dmg: 9, kb: 240, r: 8,
                owner: this, life: 1.9,
            });
            this.kickAnim = 1;
            w.audio.kick();
        } else if (this.type === 'yamal' && this.cdShoot <= 0 && dist > 30 && dist < 100) {
            // signature curl — bends around defenders to the far corner
            this.cdShoot = 1.8;
            w.spawnProjectile({
                kind: 'magic', x: this.x, y: this.y,
                tx: 0, ty: 0, target,
                speed: 470, dmg: 9, kb: 210, r: 5,
                owner: this, life: 2.4, turn: 4.5,
            });
            this.kickAnim = 1;
            w.audio.kick();
        } else if (this.type === 'neyman' && this.cdConfuse <= 0) {
            // confuse aura
            let any = false;
            for (const u of w.units) {
                if (u === this || !u.alive || !w.hostile(this, u)) continue;
                const d = Math.hypot(u.x - this.x, u.y - this.y);
                if (d < 90) { u.confuse = 1.8; any = true; }
            }
            if (any) {
                this.cdConfuse = 5;
                w.puff(this.x, this.y, '#b197fc', 8);
                w.audio.pop();
            } else {
                this.cdConfuse = 0.8;
            }
        } else if (this.type === 'ronaldo' && this.cdAbility <= 0) {
            // Siuuu — only when surrounded, long cooldown
            let near = 0, cx = 0, cy = 0;
            for (const u of w.units) {
                if (u === this || !u.alive || !w.hostile(this, u)) continue;
                const d = Math.hypot(u.x - this.x, u.y - this.y);
                if (d < 120) { near++; cx += u.x; cy += u.y; }
            }
            if (near >= 3) {
                this.siuu = { t: 0.65, tx: cx / near, ty: cy / near };
                this.siuuAir = 0;
                this.cdAbility = 10;
            }
        } else if (this.type === 'bellingham' && this.cdShoot <= 0 && dist > 30 && dist < 100) {
            // driven run — strikes it with power
            this.cdShoot = 2.0;
            w.spawnProjectile({
                kind: 'rocket', x: this.x, y: this.y,
                vx: Math.cos(this.angle) * 560, vy: Math.sin(this.angle) * 560,
                speed: 560, dmg: 9, kb: 240, r: 6,
                owner: this, life: 1.8,
            });
            this.kickAnim = 1;
            w.audio.kick();
        } else if (this.type === 'modric' && this.cdShoot <= 0 && dist > 30 && dist < 110) {
            // no-look through ball — bends around the whole defence
            this.cdShoot = 2.2;
            w.spawnProjectile({
                kind: 'magic', x: this.x, y: this.y,
                tx: 0, ty: 0, target,
                speed: 400, dmg: 9, kb: 220, r: 5,
                owner: this, life: 2.6, turn: 7,
            });
            this.kickAnim = 1;
            w.audio.kick();
        } else if (this.type === 'haaland' && this.cdShoot <= 0 && dist > 40 && dist < 100) {
            // giant header — the easiest chance in football
            this.cdShoot = 3.0;
            w.spawnProjectile({
                kind: 'header', x: this.x, y: this.y,
                vx: Math.cos(this.angle) * 450, vy: Math.sin(this.angle) * 450,
                speed: 450, dmg: 9, kb: 260, r: 10,
                owner: this, life: 2.0,
            });
            this.kickAnim = 1;
            w.audio.kick();
        } else if (this.type === 'debruyne' && this.cdShoot <= 0 && dist > 30 && dist < 110) {
            // pinpoint assist — thread it through traffic
            this.cdShoot = 2.0;
            w.spawnProjectile({
                kind: 'magic', x: this.x, y: this.y,
                tx: 0, ty: 0, target,
                speed: 440, dmg: 9, kb: 180, r: 5,
                owner: this, life: 2.6, turn: 8,
            });
            this.kickAnim = 1;
            w.audio.kick();
        } else if (this.type === 'kane' && this.cdShoot <= 0 && dist > 30 && dist < 100) {
            // dipping volley — dips under the keeper's reach
            this.cdShoot = 1.8;
            w.spawnProjectile({
                kind: 'rocket', x: this.x, y: this.y,
                vx: Math.cos(this.angle) * 620, vy: Math.sin(this.angle) * 620,
                speed: 620, dmg: 9, kb: 210, r: 6,
                owner: this, life: 1.5,
            });
            this.kickAnim = 1;
            w.audio.kick();
        }
    }

    // called when a projectile is near — Neymar dodge chance
    tryDodge(proj, w) {
        if (this.type !== 'neyman' || this.stunned) return false;
        if (this.cdAbility > 0) return false;
        const d = Math.hypot(proj.x - this.x, proj.y - this.y);
        if (d < this.r + proj.r + 14 && Math.random() < 0.5) {
            this.cdAbility = 0.9;
            w.puff(this.x, this.y, '#ffd43b', 6);
            return true;
        }
        return false;
    }

    // shot blocking — keeper always, Ramos reads it 30% of the time
    tryBlock(proj, w) {
        if (this.type !== 'gk' && this.type !== 'ramos') return false;
        if (this.type === 'ramos') {
            if (this.cdAbility > 0 || Math.random() > 0.3) return false;
        }
        const d = Math.hypot(proj.x - this.x, proj.y - this.y);
        if (d < this.r + proj.r + 8) {
            const toP = Math.atan2(proj.y - this.y, proj.x - this.x);
            let diff = Math.abs(toP - this.angle);
            while (diff > Math.PI) diff = Math.abs(diff - Math.PI * 2);
            if (diff < Math.PI * 0.75) {
                if (this.type === 'ramos') this.cdAbility = 0.9;
                w.puff(this.x, this.y, '#ffffff', 8);
                w.audio.hit();
                return true;
            }
        }
        return false;
    }
}

function iceFactor(w, u) {
    return w.terrain.isIce(u.x, u.y) ? 0.02 : 0.0001;
}
