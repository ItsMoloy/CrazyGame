// Battle Draw — Football Stars. Sandbox auto-battler.
import { AudioSys } from './audio.js';
import { Unit, TYPES, COACHES, getSprite, getBodyFrames, getBodySprite, getFace, loadFaces } from './units.js';
import { Terrain } from './terrain.js';
import { createUI } from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = new AudioSys();

let W = 0, H = 0, DPR = 1;
function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// ---------- world ----------
const state = {
    units: [], projectiles: [], particles: [], ghosts: [], coaches: [],
    terrain: new Terrain(),
    teamMode: false,
    battleStarted: true,   // FFA: always live
    battleOver: false,
    battleTime: 0,
    flash: null,
    paused: false,
    muted: false,
    brushType: 'messi',
    brushSize: 34,
    tab: 'players',
    terrainTool: 'wall',
    shake: 0,
    time: 0,
    totalSpawned: 0,
    kills: 0,
    callouts: [],
    partyGirls: [],
    mouse: { x: -100, y: -100, down: false, erase: false, inside: false },
    MAX_UNITS: 450,
};

// spatial grid for neighbour queries
const CELL = 64;
const grid = new Map();
function gkey(x, y) { return Math.floor(x / CELL) + ',' + Math.floor(y / CELL); }
function rebuildGrid() {
    grid.clear();
    for (const u of state.units) {
        if (!u.alive) continue;
        const k = gkey(u.x, u.y);
        let a = grid.get(k);
        if (!a) { a = []; grid.set(k, a); }
        a.push(u);
    }
}
function nearby(x, y, r) {
    const out = [];
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL);
    const y0 = Math.floor((y - r) / CELL), y1 = Math.floor((y + r) / CELL);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
        const a = grid.get(cx + ',' + cy);
        if (a) out.push(...a);
    }
    return out;
}

// ---------- combat helpers (world API used by Unit) ----------
const DMG_SCALE = 0.5;
const world = {
    get units() { return state.units; },
    get coaches() { return state.coaches; },
    get terrain() { return state.terrain; },
    get teamMode() { return state.teamMode; },
    get battleStarted() { return state.battleStarted; },
    audio,
    nearby,
    hostile(a, b) {
        // same player type never fights its own kind (Messi vs Messi = friends)
        if (a.type === b.type) return false;
        // team mode: only opposite teams fight (and never same type)
        if (state.teamMode && a.team && b.team) return a.team !== b.team;
        return true; // FFA: every different type fights
    },
    spawnProjectile(p) { state.projectiles.push(p); },
    addShake(n) { state.shake = Math.min(24, state.shake + n); },
    puff(x, y, color, n = 8) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, s = 40 + Math.random() * 120;
            state.particles.push({
                x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30,
                life: 0.5 + Math.random() * 0.4, maxLife: 0.9,
                color, size: 2 + Math.random() * 3, grav: 200,
            });
        }
    },
    coachHit(attacker, coach, dmg, kb) {
        // goalkeepers wailing on a brawling coach — knock him off the pitch
        if (!coach || coach.phase !== 'brawl') return;
        coach.hp = (coach.hp ?? 100) - dmg * DMG_SCALE;
        coach.hitFlash = 1;
        const a = Math.atan2(coach.y - attacker.y, coach.x - attacker.x);
        coach.vx += Math.cos(a) * kb * 0.4; coach.vy += Math.sin(a) * kb * 0.4;
        audio.hit();
        if (coach.hp <= 0) {
            coach.phase = 'out';
            const ex = coachExitTarget(coach);
            coach.tx = ex.x; coach.ty = ex.y;
            addCallout(`${COACHES[coach.type].name.toUpperCase()} IS SENT OFF!`, coach.x, coach.y - 42, '#ff6b6b', 18);
            audio.ko();
        }
    },
    meleeHit(attacker, target, dmg, kb) {
        if (!target.alive) return;
        target.hp -= dmg * DMG_SCALE;
        target.hitFlash = 1;
        const a = Math.atan2(target.y - attacker.y, target.x - attacker.x);
        target.vx += Math.cos(a) * kb; target.vy += Math.sin(a) * kb;
        state.particles.push({
            x: target.x, y: target.y, vx: 0, vy: -40,
            life: 0.3, maxLife: 0.3, color: '#ffe066', size: 3, grav: 0,
        });
        audio.hit();
        if (target.hp <= 0) killUnit(target);
    },
};
// Ronaldo "Siuuu" shockwave — damages everything hostile to the leaper (owner passed by Unit).
world.shockwave = function (x, y, radius, dmg, kb, owner, quiet = false) {
    for (const u of state.units) {
        if (!u.alive || u === owner) continue;
        if (owner && !world.hostile(owner, u)) continue;
        const d = Math.hypot(u.x - x, u.y - y);
        if (d < radius + u.r) {
            u.hp -= dmg * DMG_SCALE;
            u.hitFlash = 1;
            const a = Math.atan2(u.y - y, u.x - x) || Math.random() * 6.28;
            u.vx += Math.cos(a) * kb; u.vy += Math.sin(a) * kb;
            u.stun = Math.max(u.stun, 0.5);
            if (u.hp <= 0) killUnit(u);
        }
    }
    // ring particles
    for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        state.particles.push({
            x: x + Math.cos(a) * radius * 0.5, y: y + Math.sin(a) * radius * 0.5,
            vx: Math.cos(a) * 300, vy: Math.sin(a) * 300,
            life: 0.4, maxLife: 0.4, color: '#ffd43b', size: 4, grav: 0,
        });
    }
    if (quiet) audio.hit(); else { audio.explosion(); world.addShake(14); }
    addCallout('SIUU!', x, y - 30, '#ffd43b', 30);
};

function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
}

function fmtTime(s) {
    s = Math.max(0, Math.floor(s));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function addCallout(text, x, y, color = '#fff', size = 20) {
    if (state.callouts.length > 10) state.callouts.shift();
    state.callouts.push({ text, x, y, color, size, t: 0 });
}

function killUnit(u) {
    u.hp = 0;
    state.kills++;
    // player-name commentary on kills
    if (Math.random() < 0.4) {
        const name = TYPES[u.type].name.toUpperCase();
        const lines = [`${name} SCORES!`, `${name} IS ON FIRE!`, `WHAT A STRIKE!`, `${name} FOR THE WIN!`];
        addCallout(lines[(Math.random() * lines.length) | 0], u.x, u.y - 26, TYPES[u.type].jersey, 19);
    }
    // floating jersey ghost rises like Battle Draw angels
    state.ghosts.push({
        x: u.x, y: u.y, t: 0,
        color: TYPES[u.type].jersey, trim: TYPES[u.type].trim,
        type: u.type,
    });
    world.puff(u.x, u.y, TYPES[u.type].jersey, 12);
    const roll = Math.random();
    if (roll < 0.3) audio.ko();
    else if (roll < 0.55) audio.cheer(false);
    else if (roll < 0.7) audio.aww();
    else if (roll < 0.85) audio.commentary();
}

// ---------- projectiles ----------
function updateProjectiles(dt) {
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
        const p = state.projectiles[i];
        p.life -= dt;
        if (p.life <= 0) { state.projectiles.splice(i, 1); continue; }

        if (p.kind === 'magic' && p.target && p.target.alive) {
            // homing curved ball
            const dx = p.target.x - p.x, dy = p.target.y - p.y;
            const d = Math.hypot(dx, dy) || 1;
            const want = Math.atan2(dy, dx);
            const cur = Math.atan2(p.vy || 0, p.vx || 0);
            if (!p.vx && !p.vy) { p.vx = Math.cos(want) * p.speed; p.vy = Math.sin(want) * p.speed; }
            let diff = want - cur;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const turn = Math.max(-p.turn * dt, Math.min(p.turn * dt, diff));
            const na = cur + turn;
            p.vx = Math.cos(na) * p.speed; p.vy = Math.sin(na) * p.speed;
            // slight curve trail offset for visual flair
            p.curve = (p.curve || 0) + dt * 8;
        } else if (p.kind === 'knuckle') {
            p.wobble += dt * 20;
            const w = Math.sin(p.wobble) * 30;
            const px = -p.vy / (Math.hypot(p.vx, p.vy) || 1), py = p.vx / (Math.hypot(p.vx, p.vy) || 1);
            p.x += (p.vx + px * w * 0.1) * dt;
            p.y += (p.vy + py * w * 0.1) * dt;
        } else {
            p.x += (p.vx || 0) * dt;
            p.y += (p.vy || 0) * dt;
        }
        if (p.kind === 'magic') { p.x += p.vx * dt; p.y += p.vy * dt; }

        // walls block projectiles
        if (state.terrain.hitsWall(p.x, p.y, p.r)) {
            world.puff(p.x, p.y, '#dee2e6', 6);
            audio.hit();
            state.projectiles.splice(i, 1);
            continue;
        }
        // barrels explode when hit
        let hitBarrel = false;
        for (const b of state.terrain.barrels) {
            if (b.dead) continue;
            if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + p.r) {
                explodeBarrel(b);
                hitBarrel = true;
                break;
            }
        }
        if (hitBarrel) { state.projectiles.splice(i, 1); continue; }

        // unit collision
        let consumed = false;
        for (const u of nearby(p.x, p.y, p.r + 40)) {
            if (!u.alive || u === p.owner) continue;
            if (p.owner && !world.hostile(p.owner, u)) continue; // no friendly fire
            const d = Math.hypot(p.x - u.x, p.y - u.y);
            if (d > u.r + p.r) continue;

            // GK block
            if (u.tryBlock && u.tryBlock(p, world)) { consumed = true; break; }
            // Neymar dodge
            if (u.tryDodge && u.tryDodge(p, world)) { consumed = true; break; }

            // HIT
            const dmg = p.dmg * DMG_SCALE;
            u.hp -= dmg;
            u.hitFlash = 1;
            const a = Math.atan2(u.y - p.y, u.x - p.x);
            u.vx += Math.cos(a) * (p.kb || 150);
            u.vy += Math.sin(a) * (p.kb || 150);
            world.puff(p.x, p.y, '#ffffff', 5);
            audio.hit();

            if (p.splash) {
                // knuckleball splash damage
                for (const v of nearby(p.x, p.y, p.splash)) {
                    if (!v.alive || v === u || v === p.owner) continue;
                    if (p.owner && !world.hostile(p.owner, v)) continue;
                    const dd = Math.hypot(v.x - p.x, v.y - p.y);
                    if (dd < p.splash) {
                        v.hp -= dmg * 0.5;
                        v.hitFlash = 1;
                        const aa = Math.atan2(v.y - p.y, v.x - p.x);
                        v.vx += Math.cos(aa) * p.kb * 0.6;
                        v.vy += Math.sin(aa) * p.kb * 0.6;
                        if (v.hp <= 0) killUnit(v);
                    }
                }
                world.puff(p.x, p.y, '#ffd43b', 14);
                audio.kick();
            }

            if (u.hp <= 0) killUnit(u);
            consumed = true;
            break;
        }
        if (consumed) state.projectiles.splice(i, 1);
    }
}

function explodeBarrel(b) {
    if (b.dead) return;
    b.dead = true;
    const R = 85, DMG = 42, KB = 420;
    audio.explosion();
    world.addShake(12);
    world.puff(b.x, b.y, '#ffa94d', 26);
    world.puff(b.x, b.y, '#ff6b6b', 16);
    for (const u of nearby(b.x, b.y, R + 30)) {
        if (!u.alive) continue;
        const d = Math.hypot(u.x - b.x, u.y - b.y);
        if (d < R + u.r) {
            u.hp -= DMG;
            u.hitFlash = 1;
            const a = Math.atan2(u.y - b.y, u.x - b.x);
            u.vx += Math.cos(a) * KB * (1 - d / (R * 2));
            u.vy += Math.sin(a) * KB * (1 - d / (R * 2));
            u.stun = Math.max(u.stun, 0.6);
            if (u.hp <= 0) killUnit(u);
        }
    }
    // chain other barrels
    for (const o of state.terrain.barrels) {
        if (!o.dead && Math.hypot(o.x - b.x, o.y - b.y) < R) {
            setTimeout(() => explodeBarrel(o), 80 + Math.random() * 120);
        }
    }
}

// barrel proximity triggers (units walking into them)
function updateBarrels() {
    for (const b of state.terrain.barrels) {
        if (b.dead) continue;
        for (const u of nearby(b.x, b.y, 60)) {
            if (u.alive && Math.hypot(u.x - b.x, u.y - b.y) < b.r + u.r + 4) {
                explodeBarrel(b);
                break;
            }
        }
    }
}

// ---------- particles / ghosts ----------
function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.life -= dt;
        if (p.life <= 0) { state.particles.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vy += (p.grav || 0) * dt;
    }
    for (let i = state.ghosts.length - 1; i >= 0; i--) {
        const g = state.ghosts[i];
        g.t += dt;
        if (g.t > 2.2) state.ghosts.splice(i, 1);
    }
    for (let i = state.callouts.length - 1; i >= 0; i--) {
        const c = state.callouts[i];
        c.t += dt;
        if (c.t > 1.5) state.callouts.splice(i, 1);
    }
}

// ---------- painting / input ----------
function spawnCluster(type, x, y) {
    if (!state.teamMode) {
        if (state.battleOver) state.battleTime = 0; // fresh blood, fresh fight
        state.battleOver = false;
    }
    const size = state.brushSize;
    const radius = size * 0.55;
    const n = 1; // one click = one player
    state.totalSpawned += n;
    for (let i = 0; i < n; i++) {
        if (state.units.length >= state.MAX_UNITS) return;
        const a = Math.random() * Math.PI * 2;
        const rr = Math.sqrt(Math.random()) * radius;
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.7;
        // keep inside field
        if (px < 20 || px > W - 20 || py < 20 || py > H - 20) continue;
        let team = null;
        if (state.teamMode) {
            team = px < W / 2 ? 'red' : 'blue';
            // during setup, clamp spawn to own half
            if (!state.battleStarted) {
                if (team === 'red' && px > W / 2 - 10) continue;
                if (team === 'blue' && px < W / 2 + 10) continue;
            }
        }
        const u = new Unit(type, px, py, team);
        u.spawnT = 0.15; // pop-in
        state.units.push(u);
    }
}

function paintAt(x, y, lx, ly) {
    if (state.tab === 'players') {
        const dist = Math.hypot(x - lx, y - ly);
        const step = Math.max(10, state.brushSize * 0.8);
        const n = Math.max(1, Math.ceil(dist / step));
        for (let i = 0; i <= n; i++) {
            const t = i / n;
            spawnCluster(state.brushType, lx + (x - lx) * t, ly + (y - ly) * t);
        }
    } else {
        const dist = Math.hypot(x - lx, y - ly);
        const step = Math.max(8, state.brushSize * 0.4);
        const n = Math.max(1, Math.ceil(dist / step));
        for (let i = 0; i <= n; i++) {
            const t = i / n;
            state.terrain.paint(state.terrainTool, lx + (x - lx) * t, ly + (y - ly) * t, state.brushSize, W, H);
        }
    }
}

function eraseAt(x, y) {
    if (state.tab === 'players') {
        const r = state.brushSize * 0.7, r2 = r * r;
        for (let i = state.units.length - 1; i >= 0; i--) {
            const u = state.units[i];
            if ((u.x - x) ** 2 + (u.y - y) ** 2 < r2) {
                state.units.splice(i, 1);
                world.puff(u.x, u.y, '#ced4da', 4);
            }
        }
    } else {
        state.terrain.eraseAt(x, y, state.brushSize * 0.7);
    }
}

// pointer events
let lastPaint = { x: 0, y: 0 };
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
    audio.ensure();
    // second finger = erase mode (mobile has no right-click)
    if (!e.isPrimary) {
        state.erasePointers = (state.erasePointers || 0) + 1;
        state.mouse.erase = true;
        return;
    }
    canvas.setPointerCapture(e.pointerId);
    const x = e.clientX, y = e.clientY;
    state.mouse.x = x; state.mouse.y = y; state.mouse.inside = true;
    if (e.button === 2 || e.button === 1) {
        state.mouse.erase = true;
    } else if (e.button === 0) {
        state.mouse.down = true;
        lastPaint = { x, y };
        paintAt(x, y, x, y);
    }
});
canvas.addEventListener('pointermove', e => {
    const x = e.clientX, y = e.clientY;
    state.mouse.x = x; state.mouse.y = y; state.mouse.inside = true;
    if (state.mouse.down || state.mouse.erase) {
        if (state.mouse.erase) {
            const dist = Math.hypot(x - lastPaint.x, y - lastPaint.y);
            const step = Math.max(8, state.brushSize * 0.4);
            const n = Math.max(1, Math.ceil(dist / step));
            for (let i = 1; i <= n; i++) {
                const t = i / n;
                eraseAt(lastPaint.x + (x - lastPaint.x) * t, lastPaint.y + (y - lastPaint.y) * t);
            }
        } else {
            paintAt(x, y, lastPaint.x, lastPaint.y);
        }
        lastPaint = { x, y };
    }
});
const endPaint = (e) => {
    if (e && !e.isPrimary) {
        state.erasePointers = Math.max(0, (state.erasePointers || 1) - 1);
        if (!state.erasePointers) state.mouse.erase = false;
        return;
    }
    state.mouse.down = false; state.mouse.erase = false; state.erasePointers = 0;
};
canvas.addEventListener('pointerup', endPaint);
canvas.addEventListener('pointercancel', endPaint);
canvas.addEventListener('pointerleave', () => { state.mouse.inside = false; });
canvas.addEventListener('wheel', e => {
    e.preventDefault();
    state.brushSize = Math.max(10, Math.min(90, state.brushSize + (e.deltaY < 0 ? 4 : -4)));
    const slider = document.getElementById('brush-size');
    if (slider) { slider.value = state.brushSize; document.getElementById('brush-val').textContent = state.brushSize; }
}, { passive: false });

// ---------- team / battle flow ----------
function setTeamMode(on) {
    state.teamMode = on;
    if (on) {
        state.battleStarted = false;
        state.battleOver = false;
        // assign existing units by side
        for (const u of state.units) u.team = u.x < W / 2 ? 'red' : 'blue';
        ui.showSetupBanner();
        ui.setStartVisible(true);
        ui.setHint('TEAM MODE — paint your half, then START BATTLE. Right half = Blue, Left = Red.', true);
    } else {
        state.battleStarted = true;
        state.battleOver = false;
        for (const u of state.units) u.team = null;
        ui.hideBanner();
        ui.setStartVisible(false);
        ui.setHint('Drag to paint players · Scroll = brush size · Right-drag = erase', true);
    }
}

function startBattle() {
    if (!state.teamMode) return;
    state.battleStarted = true;
    state.battleOver = false;
    ui.hideBanner();
    ui.setStartVisible(false);
    audio.whistle(0.5);
    audio.cheer(true);
    ui.showBanner('⚽ KICK OFF!', '', false);
    addCallout('KICK OFF!', W / 2, H * 0.3, '#ffd43b', 34);
}

function clearField() {
    state.units = [];
    state.projectiles = [];
    state.particles = [];
    state.ghosts = [];
    state.coaches = [];
    state.partyGirls = [];
    state._coachT = state.time;
    state.battleOver = false;
    state.kills = 0;
    if (state.teamMode) {
        state.battleStarted = false;
        ui.setStartVisible(true);
        ui.showSetupBanner();
    }
}

// one goalkeeper guards each end of the pitch
function ensureGoalkeepers() {
    if (state.units.length >= state.MAX_UNITS) return;
    const defs = [
        { x: 78, y: H / 2, team: state.teamMode ? 'red' : null },
        { x: W - 78, y: H / 2, team: state.teamMode ? 'blue' : null },
    ];
    const looks = ['neuer', 'courtois'];
    let li = 0;
    for (const d of defs) {
        const sideAlive = state.units.some(u => u.alive && u.type === 'gk' && Math.sign(u.x - W / 2) === Math.sign(d.x - W / 2));
        if (!sideAlive) {
            const u = new Unit('gk', d.x + (Math.random() - 0.5) * 16, d.y + (Math.random() - 0.5) * 40, d.team);
            u.look = looks[li++ % looks.length];
            u.anchor = { x: d.x, y: d.y };
            u.leashR = 120;
            u.spawnT = 0.3;
            state.units.push(u);
        }
    }
}

// ---------- win checks ----------
function confettiBurst(x, y, n = 60) {
    for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = 100 + Math.random() * 300;
        state.particles.push({
            x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 150,
            life: 1.4, maxLife: 1.4,
            color: ['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c'][i % 4],
            size: 3 + Math.random() * 3, grav: 320,
        });
    }
}

// FFA / sandbox: last player TYPE standing wins (same types never fight)
function checkFFAWin() {
    if (state.teamMode || state.battleOver || state.kills <= 0) return;
    const typesAlive = new Set();
    let lastUnit = null;
    for (const u of state.units) {
        if (u.alive) { typesAlive.add(u.type); lastUnit = u; }
    }
    if (typesAlive.size === 1 && lastUnit) {
        state.battleOver = true;
        const name = TYPES[lastUnit.type].name.toUpperCase();
        ui.showBanner(`🏆 ${name} WINS!<span class="sub">LAST TEAM STANDING</span>`, '', true);
        state.flash = { type: lastUnit.type, title: `${name} WINS!`, sub: `LAST TYPE STANDING · ${fmtTime(state.battleTime)}`, t: 0 };
        audio.win();
        confettiBurst(lastUnit.x, lastUnit.y, 70);
    } else if (typesAlive.size === 0 && state.units.length === 0) {
        state.battleOver = true;
        ui.showBanner("🤝 IT'S A DRAW!", '', true);
        audio.cheer(true);
    }
}

// "faaa!" when a type is down to its last surviving player
function checkLastTypeFaaa() {
    if (state.teamMode || state.battleOver) return;
    if (state.time - (state._faaaT || 0) < 0.4) return;
    state._faaaT = state.time;
    const counts = {};
    for (const u of state.units) if (u.alive) counts[u.type] = (counts[u.type] || 0) + 1;
    for (const [type, n] of Object.entries(counts)) {
        const was = (state._typeCounts || {})[type] || 0;
        if (n === 1 && was > 1) {
            addCallout('LAST ONE STANDING!', W / 2, H * 0.24, '#ffd43b', 22);
        }
    }
    state._typeCounts = counts;
}

// ---------- sideline coaches: ride in on bikes, red-card a whole type ----------
function spawnCoach() {
    const keys = Object.keys(COACHES);
    const type = keys[(Math.random() * keys.length) | 0];
    // ride to a random open spot on the pitch — they scout before judging
    const tx = W * 0.25 + Math.random() * W * 0.5;
    const ty = H * 0.25 + Math.random() * H * 0.5;
    // enter from a random edge, ride to the victim
    const edge = (Math.random() * 4) | 0;
    let x, y;
    if (edge === 0) { x = -40; y = Math.random() * H; }
    else if (edge === 1) { x = W + 40; y = Math.random() * H; }
    else if (edge === 2) { x = Math.random() * W; y = -40; }
    else { x = Math.random() * W; y = H + 40; }
    state.coaches.push({
        type, x, y, phase: 'in',
        tx, ty,
        vx: 0, vy: 0, hp: 240, hitFlash: 0, faceA: 0, kick: 0, isCoach: true,
    });
    addCallout(`${COACHES[type].name.toUpperCase()} IS COMING!`, W / 2, H * 0.18, COACHES[type].jersey, 20);
}

function coachRedCard(c) {
    const alive = state.units.filter(u => u.alive);
    if (!alive.length) return;
    const types = [...new Set(alive.map(u => u.type))];
    const vt = types[(Math.random() * types.length) | 0];
    const victims = state.units.filter(u => u.alive && u.type === vt);
    const v = victims[(Math.random() * victims.length) | 0];
    const coachName = COACHES[c.type].name.toUpperCase();
    audio.whistle();
    setTimeout(() => audio.boo(), 350);
    setTimeout(() => audio.faaa(), 700);
    setTimeout(() => audio.faaa(), 5800); // second shout lands past the 5s lockout
    addCallout('🔴 RED CARD!', v.x, v.y - 34, '#ff6b6b', 24);
    addCallout(`ALL ${TYPES[vt].name.toUpperCase()} SENT OFF!`, W / 2, H * 0.24, '#ffd43b', 20);
    addCallout(`${coachName} IS FURIOUS!`, v.x, v.y - 58, COACHES[c.type].jersey, 16);
    for (const u of victims) killUnit(u);
}

function coachExitTarget(c) {
    // ride off through the nearest edge
    const dl = c.x, dr = W - c.x, dt = c.y, db = H - c.y;
    const m = Math.min(dl, dr, dt, db);
    if (m === dl) return { x: -50, y: c.y };
    if (m === dr) return { x: W + 50, y: c.y };
    if (m === dt) return { x: c.x, y: -50 };
    return { x: c.x, y: H + 50 };
}

function moveCoach(c, dt, spd, arrive) {
    const dx = c.tx - c.x, dy = c.ty - c.y;
    const d = Math.hypot(dx, dy);
    if (d < arrive) { c.vx = 0; c.vy = 0; return true; }
    c.vx = dx / d * spd; c.vy = dy / d * spd;
    c.x += c.vx * dt; c.y += c.vy * dt;
    c.faceA = Math.atan2(c.vy, c.vx);
    return false;
}

function checkCoaches(dt) {
    const fighting = state.units.filter(u => u.alive).length > 2 && (!state.teamMode || state.battleStarted);
    if (!state.battleOver && fighting && state.coaches.length === 0 && state.time - (state._coachT || 0) >= 20) {
        state._coachT = state.time;
        spawnCoach();
    }
    for (let i = state.coaches.length - 1; i >= 0; i--) {
        const c = state.coaches[i];
        c.kick = Math.max(0, (c.kick || 0) - dt * 5);
        c.hitFlash = Math.max(0, (c.hitFlash || 0) - dt * 4);
        if (c.phase === 'in') {
            // slow ride onto the pitch
            if (moveCoach(c, dt, 90, 18)) {
                c.phase = 'observe'; c.observeT = 0;
                addCallout('HMMMM...', c.x, c.y - 44, '#adb5bd', 15);
            }
        } else if (c.phase === 'observe') {
            // scout the chaos for a moment
            c.observeT += dt;
            c.vx = c.vy = 0;
            if (c.observeT > 2.4) {
                coachRedCard(c);
                c.phase = 'brawl'; c.brawlT = 0; c.atkCd = 0;
            }
        } else if (c.phase === 'brawl') {
            // get off the bike and join the scrap
            c.brawlT += dt;
            c.atkCd -= dt;
            let tgt = null, bs = Infinity, bd = Infinity;
            for (const u of state.units) {
                if (!u.alive) continue;
                const d = Math.hypot(u.x - c.x, u.y - c.y);
                // keepers are public enemy number one — go after them first
                const score = d * (u.type === 'gk' ? 0.35 : 1);
                if (score < bs) { bs = score; bd = d; tgt = u; }
            }
            if (tgt) {
                const dx = (tgt.x - c.x) / (bd || 1), dy = (tgt.y - c.y) / (bd || 1);
                c.vx = dx * 95; c.vy = dy * 95;
                c.x += c.vx * dt; c.y += c.vy * dt;
                c.faceA = Math.atan2(dy, dx);
                if (bd < 34 && c.atkCd <= 0) {
                    c.atkCd = 0.85; c.kick = 1;
                    world.meleeHit(c, tgt, 8, 170);
                    addCallout('POW!', tgt.x, tgt.y - 24, '#ffe066', 14);
                }
            } else { c.vx = c.vy = 0; }
            if (c.brawlT > 7) {
                const ex = coachExitTarget(c);
                c.phase = 'out'; c.tx = ex.x; c.ty = ex.y;
            }
        } else if (c.phase === 'out') {
            // ride back off the pitch
            if (moveCoach(c, dt, 160, 24)) state.coaches.splice(i, 1);
        }
    }
}

function checkBattleEnd() {
    if (!state.teamMode || !state.battleStarted || state.battleOver) return;
    // stalemate guard: once a second, check any hostile pair exists
    if (state.time - (state._staleT || 0) > 1) {
        state._staleT = state.time;
        const alive = state.units.filter(u => u.alive);
        let anyPair = false;
        outer: for (let i = 0; i < alive.length && !anyPair; i++) {
            for (let j = i + 1; j < alive.length; j++) {
                if (world.hostile(alive[i], alive[j])) { anyPair = true; break outer; }
            }
        }
        if (!anyPair && alive.length > 1) {
            state.battleOver = true;
            ui.showBanner("🤝 NO ENEMIES — DRAW!", '', true);
            return;
        }
    }
    let red = 0, blue = 0;
    for (const u of state.units) {
        if (!u.alive) continue;
        if (u.team === 'red') red++; else if (u.team === 'blue') blue++;
    }
    if (red === 0 && blue === 0) {
        // mutual destruction — only call it a draw if someone actually died
        if (state.kills > 0) {
            state.battleOver = true;
            ui.showBanner('🤝 IT\'S A DRAW!', '', true);
            audio.cheer(true);
        }
        return;
    }
    if (red === 0 || blue === 0) {
        state.battleOver = true;
        const winner = red > 0 ? 'red' : 'blue';
        const label = winner === 'red' ? '🔴 RED TEAM WINS!' : '🔵 BLUE TEAM WINS!';
        ui.showBanner(label, winner, true);
        // flashcard: dominant surviving type on the winning team
        const tally = {};
        for (const u of state.units) {
            if (u.alive && u.team === winner) tally[u.type] = (tally[u.type] || 0) + 1;
        }
        const topType = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
        if (topType) {
            const tn = TYPES[topType[0]].name.toUpperCase();
            state.flash = { type: topType[0], title: `${tn} — ${label.replace(/[^A-Z ]/g, '').trim()}`, sub: `CHAMPIONS · ${fmtTime(state.battleTime)}`, t: 0 };
        }
        audio.win();
        audio.whistle();
        // celebration confetti
        for (let i = 0; i < 60; i++) {
            const a = Math.random() * Math.PI * 2, s = 100 + Math.random() * 300;
            state.particles.push({
                x: W / 2, y: H / 2, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 150,
                life: 1.4, maxLife: 1.4,
                color: ['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c'][i % 4],
                size: 3 + Math.random() * 3, grav: 320,
            });
        }
    }
}

// ---------- UI wiring ----------
const ui = createUI(state, {
    audio,
    setTeamMode,
    startBattle,
    clearField,
});
ui.setHint('Drag to paint players · Scroll = brush size · Right-drag = erase', true);

// preload real player faces, then refresh card icons
loadFaces().then(() => ui.refreshCards());

// ---------- update ----------
function update(dt) {
    state.time += dt;
    const fighting = !state.battleOver && state.units.some(u => u.alive) && (!state.teamMode || state.battleStarted);
    if (fighting) {
        state.battleTime += dt;
        // background match commentary every ~22s
        if (state.time - (state._ambT || 0) > 22) {
            state._ambT = state.time;
            audio.ambient();
        }
        // random comedy clip mixed into the fight every ~9-16s
        if (state.time - (state._funT || 0) > 9 + (state._funGap || 0)) {
            state._funT = state.time;
            state._funGap = Math.random() * 7;
            audio.funny();
        }
        // goal-side party girls appear once the brawl is on
        if (!state.partyGirls.length) spawnPartyGirls();
        updatePartyGirls(dt);
    }
    if (state.battleOver && state.partyGirls.length) state.partyGirls = [];
    if (state.flash) {
        state.flash.t += dt;
        if (state.flash.t > 5.5) state.flash = null;
    }
    rebuildGrid();

    // arena bounds — keep the brawl on screen, away from edges/UI
    const M = 80;
    for (const u of state.units) {
        if (!u.alive) continue;
        u.update(dt, world);
        const nx = Math.max(M + u.r, Math.min(W - M - u.r, u.x));
        const ny = Math.max(M + u.r, Math.min(H - M - u.r * 0.6, u.y));
        if (nx !== u.x) u.vx *= -0.25;
        if (ny !== u.y) u.vy *= -0.25;
        u.x = nx; u.y = ny;
    }
    // cull dead
    for (let i = state.units.length - 1; i >= 0; i--) {
        if (!state.units[i].alive) state.units.splice(i, 1);
    }

    updateProjectiles(dt);
    updateBarrels();
    updateParticles(dt);
    checkLastTypeFaaa();
    checkCoaches(dt);
    if (state.time - (state._gkT || 0) > 1) { state._gkT = state.time; ensureGoalkeepers(); }
    state.shake = Math.max(0, state.shake - dt * 30);
    checkBattleEnd();
    checkFFAWin();
}

// ---------- render ----------
function drawPitch() {
    // mow stripes
    const stripeW = 90;
    for (let x = 0; x < W; x += stripeW) {
        ctx.fillStyle = (Math.floor(x / stripeW) % 2 === 0) ? '#2e9e4f' : '#2a9449';
        ctx.fillRect(x, 0, stripeW, H);
    }
    // subtle vignette
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    // halfway line
    ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
    // center circle
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 70, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 4, 0, Math.PI * 2); ctx.fill();
    // penalty boxes
    ctx.strokeRect(0, H / 2 - 110, 90, 220);
    ctx.strokeRect(W - 90, H / 2 - 110, 90, 220);
    ctx.strokeRect(0, H / 2 - 60, 45, 120);
    ctx.strokeRect(W - 45, H / 2 - 60, 45, 120);
    // goals
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(-6, H / 2 - 70, 6, 140);
    ctx.fillRect(W, H / 2 - 70, 6, 140);

    // team mode divider glow
    if (state.teamMode) {
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(0, 0, W / 2, H);
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(W / 2, 0, W / 2, H);
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.setLineDash([12, 10]);
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
        ctx.setLineDash([]);
        // side labels
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.font = '900 22px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText('RED', W * 0.25, 34);
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.fillText('BLUE', W * 0.75, 34);
    }
}

function drawUnit(u) {
    const t = TYPES[u.type];
    const look = u.look || u.type;
    const spr = getSprite(u.type);
    const size = u.r * 4.4;
    const pop = Math.min(1, u.spawnT / 0.18);
    const scale = (0.4 + 0.6 * pop) * (u.siuuAir > 0 ? 1 + u.siuuAir * 0.35 : 1);
    const frames = getBodyFrames(look);
    const spd = Math.hypot(u.vx, u.vy);
    const run = Math.min(1, spd / 70);               // 0 idle → 1 sprinting
    const bob = Math.sin(state.time * 13 + u.id * 1.7) * 3.2 * run;
    const idleSway = Math.sin(state.time * 2.2 + u.id) * 0.025 * (1 - run);
    // sprite frame: [run1, run2, idle]
    let frameIdx = 2;
    if (u.kickAnim > 0.35 || u.siuuAir > 0) frameIdx = 1;
    else if (spd > 15) frameIdx = Math.floor(state.time * 10 + u.id * 1.3) % 2;

    ctx.save();
    ctx.translate(u.x, u.y);
    ctx.scale(scale, scale);

    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, u.r * 0.75, u.r * 0.95, u.r * 0.42, 0, 0, Math.PI * 2); ctx.fill();

    // team ring
    if (state.teamMode && u.team) {
        ctx.strokeStyle = u.team === 'red' ? '#ff6b6b' : '#4dabf7';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, u.r + 4, 0, Math.PI * 2); ctx.stroke();
    }

    // attack reach ring — shows how far this player can hit
    const reach = t.reach || 40;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 6]);
    ctx.beginPath(); ctx.arc(0, 0, reach, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // status tint under sprite
    if (u.stun > 0) {
        ctx.fillStyle = 'rgba(100,160,255,0.35)';
        ctx.beginPath(); ctx.arc(0, 0, u.r + 3, 0, Math.PI * 2); ctx.fill();
    } else if (u.confused) {
        ctx.fillStyle = 'rgba(177,151,252,0.35)';
        ctx.beginPath(); ctx.arc(0, 0, u.r + 3, 0, Math.PI * 2); ctx.fill();
    }

    // ---- animated character sprite (3D chibi frames, canvas fallback) ----
    const lunge = u.kickAnim * 7;
    let extraRot = Math.sin(u.angle) * 0.14 + idleSway;
    let lx = Math.cos(u.angle) * lunge, ly = Math.sin(u.angle) * lunge * 0.5 + bob;
    let sqX = 1, sqY = 1;
    // Messi's signature: tight close-control dribble wiggle while moving
    if (u.type === 'messi' && run > 0.25) {
        extraRot += Math.sin(state.time * 18 + u.id * 2.1) * 0.16;
        ly += Math.abs(Math.sin(state.time * 18 + u.id * 2.1)) * -2.5;
    }
    // signature fight animations
    if (u.fightAnim) {
        const fa = u.fightAnim;
        const fp = 1 - fa.t / fa.dur;           // 0 → 1
        const arc = Math.sin(fp * Math.PI);      // up-then-down envelope
        switch (fa.kind) {
            case 'strike':   // Ronaldo — huge wind-up strike lunge
                lx += Math.cos(u.angle) * arc * 15;
                ly += Math.sin(u.angle) * arc * 8;
                extraRot += Math.cos(u.angle) * arc * 0.3;
                break;
            case 'feint':    // Neymar — quick side-step feint
                extraRot += Math.sin(fp * Math.PI * 2) * 0.35 * (1 - fp);
                lx += Math.cos(u.angle) * arc * 9;
                ly += Math.sin(u.angle + Math.PI / 2) * arc * 6;
                break;
            case 'dash':     // Mbappé — explosive stretch burst
                lx += Math.cos(u.angle) * arc * 11;
                sqX = 1 + arc * 0.28; sqY = 1 - arc * 0.22;
                break;
            case 'header':   // Lewandowski — leap up and smash down
                ly -= arc * 20;
                if (fp > 0.75) sqY = 1 - (fp - 0.75) * 1.6;
                break;
            case 'poke':     // Suárez — low quick jab, stays crouched
                ly += arc * 4; sqY = 1 - arc * 0.18;
                lx += Math.cos(u.angle) * arc * 7;
                break;
            case 'elastic':  // Yamal — rubbery squash & stretch
                sqX = 1 + Math.sin(fp * Math.PI * 3) * 0.22 * (1 - fp);
                sqY = 1 - Math.sin(fp * Math.PI * 3) * 0.18 * (1 - fp);
                break;
            case 'slide':    // Ramos — full-length slide tackle, low & long
                extraRot += arc * 1.15;
                ly += arc * 7;
                sqX = 1 + arc * 0.35; sqY = 1 - arc * 0.35;
                break;
            case 'tap':      // Messi — quick close-control touch
                lx += Math.cos(u.angle) * arc * 5;
                sqY = 1 - arc * 0.1;
                break;
        }
    }
    ctx.rotate(extraRot);
    ctx.translate(lx, ly);
    if (sqX !== 1 || sqY !== 1) ctx.scale(sqX, sqY);
    if (u.hitFlash > 0) ctx.filter = 'brightness(1.9) saturate(0.5)';
    const img = frames && frames[frameIdx];
    const face = getFace(look);
    if (img) {
        // 120x160 SVG character sprite, anchored bottom-center at the feet — bigger now
        const ws = u.r * 6.1, hs = ws * (160 / 120);
        const topY = -hs + u.r * 0.95;
        ctx.drawImage(img, -ws / 2, topY, ws, hs);
        if (face) {
            // real face cutout (bg removed) on the character's head
            const headY = topY + (36 / 160) * hs;
            const fs = (24 / 120) * ws * 1.22 * 2.4;
            ctx.drawImage(face, -fs / 2, headY - fs * 0.36, fs, fs);
        }
    } else {
        const half = size / 2;
        ctx.drawImage(spr, -half, -half - u.r * 0.3, size, size);
    }
    ctx.filter = 'none';
    // speed lines when sprinting
    if (run > 0.6 && spd > 90) {
        const back = Math.atan2(-u.vy, -u.vx);
        const side = back + Math.PI / 2;
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 2; i++) {
            const off = (i - 0.5) * 12;
            const d0 = u.r + 8 + i * 6, d1 = d0 + 7;
            ctx.beginPath();
            ctx.moveTo(Math.cos(back) * d0 + Math.cos(side) * off, Math.sin(back) * d0 + Math.sin(side) * off);
            ctx.lineTo(Math.cos(back) * d1 + Math.cos(side) * off, Math.sin(back) * d1 + Math.sin(side) * off);
            ctx.stroke();
        }
    }

    // kick anim: punch arm + fist toward the target
    if (u.kickAnim > 0) {
        const ka = u.angle;
        const fx = Math.cos(ka), fy = Math.sin(ka);
        // arm
        ctx.strokeStyle = t.jersey;
        ctx.lineWidth = u.r * 0.42;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(fx * u.r * 0.7, fy * u.r * 0.7 - u.r * 0.35);
        ctx.lineTo(fx * u.r * 1.9, fy * u.r * 1.9 - u.r * 0.35);
        ctx.stroke();
        // fist
        ctx.fillStyle = t.skin;
        ctx.beginPath();
        ctx.arc(fx * u.r * 2.0, fy * u.r * 2.0 - u.r * 0.35, u.r * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // leg flick
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(fx * u.r * 1.4, fy * u.r * 1.4 - u.r * 0.4, 6, ka - 0.6, ka + 0.6);
        ctx.stroke();
        ctx.lineCap = 'butt';
    }

    // feet below the photo sprite
    ctx.fillStyle = '#343a40';
    ctx.beginPath(); ctx.ellipse(-u.r * 0.3, u.r * 1.02, u.r * 0.26, u.r * 0.13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(u.r * 0.3, u.r * 1.02, u.r * 0.26, u.r * 0.13, 0, 0, Math.PI * 2); ctx.fill();

    ctx.restore();

    // facing tick
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(u.x + Math.cos(u.angle) * (u.r + 3), u.y + Math.sin(u.angle) * (u.r + 3));
    ctx.lineTo(u.x + Math.cos(u.angle) * (u.r + 8), u.y + Math.sin(u.angle) * (u.r + 8));
    ctx.stroke();

    // hp bar
    if (u.hp < u.maxHp) {
        const bw = u.r * 2.2;
        const pct = Math.max(0, u.hp / u.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(u.x - bw / 2, u.y - u.r - 12, bw, 4);
        ctx.fillStyle = pct > 0.5 ? '#69db7c' : pct > 0.25 ? '#ffd43b' : '#ff6b6b';
        ctx.fillRect(u.x - bw / 2, u.y - u.r - 12, bw * pct, 4);
    }
}

function drawProjectile(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.kind === 'magic') {
        // glowing curved magic ball with trail
        const tr = 0.5 + Math.sin((p.curve || 0) * 3) * 0.2;
        ctx.shadowColor = '#74c0fc'; ctx.shadowBlur = 14 * tr;
        ctx.fillStyle = '#d0ebff';
        ctx.beginPath(); ctx.arc(0, 0, p.r + 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(-2, -2, p.r * 0.5, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'knuckle') {
        // knuckleball: white ball, red trail streaks
        const sp = Math.hypot(p.vx, p.vy) || 1;
        const nx = p.vx / sp, ny = p.vy / sp;
        ctx.strokeStyle = 'rgba(255,107,107,0.7)';
        ctx.lineWidth = 3;
        for (let i = 1; i <= 3; i++) {
            ctx.beginPath();
            ctx.moveTo(-nx * p.r * (i * 2), -ny * p.r * (i * 2));
            ctx.lineTo(-nx * p.r * (i * 2 + 5), -ny * p.r * (i * 2 + 5));
            ctx.stroke();
        }
        ctx.fillStyle = '#f8f9fa';
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#212529';
        for (let i = 0; i < 5; i++) {
            const a = i * 2.4 + p.wobble;
            ctx.beginPath(); ctx.arc(Math.cos(a) * p.r * 0.5, Math.sin(a) * p.r * 0.5, 1.6, 0, Math.PI * 2); ctx.fill();
        }
    } else {
        // rocket / header / poach — colored tracer ball with streak trail
        const conf = {
            rocket: { c: '#ffd43b', glow: '#fab005', w: 2.5 },
            header: { c: '#e7f5ff', glow: '#74c0fc', w: 4 },
            poach: { c: '#63e6be', glow: '#20c997', w: 2 },
        }[p.kind] || { c: '#fff', glow: '#fff', w: 2 };
        const sp = Math.hypot(p.vx || p.speed || 1, p.vy || 0) || 1;
        const nx = (p.vx || 0) / sp, ny = (p.vy || 0) / sp;
        ctx.strokeStyle = conf.glow;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = conf.w;
        ctx.beginPath();
        ctx.moveTo(-nx * p.r * 3, -ny * p.r * 3);
        ctx.lineTo(-nx * p.r * 9, -ny * p.r * 9);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.shadowColor = conf.glow; ctx.shadowBlur = 10;
        ctx.fillStyle = conf.c;
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.arc(-p.r * 0.25, -p.r * 0.25, p.r * 0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
}

// sideline coach — rides a bike in, observes, cards, then brawls on foot
function drawCoach(c) {
    const onBike = c.phase !== 'brawl';
    const ang = onBike ? Math.atan2(c.vy, c.vx || 0.001) : (c.faceA || 0);
    const frames = getBodyFrames(c.type);
    const img = frames && frames[2];
    const face = getFace(c.type);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(1.2, 1.2); // staff are bigger than the players
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(0, onBike ? 12 : 8, onBike ? 28 : 18, onBike ? 7 : 5, 0, 0, Math.PI * 2); ctx.fill();
    if ((c.hitFlash || 0) > 0) ctx.filter = 'brightness(2) saturate(0.4)';
    if (onBike) {
        // ---- bicycle, aligned to travel direction ----
        ctx.save();
        ctx.rotate(ang);
        ctx.strokeStyle = '#212529';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        for (const wx of [-14, 14]) {
            ctx.beginPath(); ctx.arc(wx, 0, 8, 0, Math.PI * 2); ctx.stroke();
            ctx.lineWidth = 1;
            for (let s = 0; s < 3; s++) {
                const a = state.time * 8 + s * Math.PI / 3;
                ctx.beginPath(); ctx.moveTo(wx, 0);
                ctx.lineTo(wx + Math.cos(a) * 8, Math.sin(a) * 8); ctx.stroke();
            }
            ctx.lineWidth = 3;
        }
        ctx.beginPath();
        ctx.moveTo(-14, 0); ctx.lineTo(-3, -3); ctx.lineTo(6, -11); ctx.lineTo(14, 0);
        ctx.moveTo(-3, -3); ctx.lineTo(3, 7); ctx.lineTo(14, 0);
        ctx.moveTo(6, -11); ctx.lineTo(10, -15);
        ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-9, -13); ctx.lineTo(-1, -13); ctx.stroke();
        ctx.restore();
    }
    // ---- coach character ----
    if (img) {
        const ws = onBike ? 50 : 52, hs = ws * (160 / 120);
        const bob = onBike ? Math.sin(state.time * 12) * 1.6 * 0.4 : Math.sin(state.time * 9 + c.x) * 2;
        ctx.translate(onBike ? -2 : 0, onBike ? -4 + bob : bob);
        if (!onBike) {
            // face the fight + punch lunge
            const ka = c.kick || 0;
            ctx.rotate(Math.sin(ang) * 0.14);
            ctx.translate(Math.cos(ang) * ka * 9, Math.sin(ang) * ka * 4);
        } else {
            ctx.rotate(-ang * 0.15); // lean into the ride
        }
        ctx.drawImage(img, -ws / 2, -hs + (onBike ? 14 : 6), ws, hs);
        if (face) {
            const topY = -hs + (onBike ? 14 : 6);
            const headY = topY + (36 / 160) * hs;
            const fs = (24 / 120) * ws * 1.22 * 2.4;
            ctx.drawImage(face, -fs / 2, headY - fs * 0.36, fs, fs);
        }
        // punch fist while brawling
        if (!onBike && (c.kick || 0) > 0) {
            const fx = Math.cos(ang), fy = Math.sin(ang);
            ctx.strokeStyle = '#f1f3f5';
            ctx.lineWidth = 7;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(fx * 8, -30 + fy * 8);
            ctx.lineTo(fx * (16 + c.kick * 10), -30 + fy * (16 + c.kick * 10));
            ctx.stroke();
            ctx.fillStyle = '#f2c9a0';
            ctx.beginPath();
            ctx.arc(fx * (17 + c.kick * 10), -30 + fy * (17 + c.kick * 10), 5, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.filter = 'none';
    ctx.restore();
}

function drawGhost(g) {
    const t = g.t;
    const yOff = -t * 34;
    const alpha = Math.max(0, 1 - t / 2.2);
    const bob = Math.sin(t * 5) * 4;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(g.x, g.y + yOff + bob);
    // angel wings
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(-10, -4, 9, 4.5, -0.5, 0, Math.PI * 2);
    ctx.ellipse(10, -4, 9, 4.5, 0.5, 0, Math.PI * 2);
    ctx.fill();
    // halo
    ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, -16, 7, 3, 0, 0, Math.PI * 2); ctx.stroke();
    // jersey circle
    ctx.fillStyle = g.color;
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = g.trim; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '900 9px system-ui';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const NUMS = { messi: '10', ronaldo: '7', neyman: '10', mbappe: '9', lewandowski: '9', suarez: '9', yamal: '19', ramos: '4', bellingham: '5', modric: '10', haaland: '9', debruyne: '17', kane: '9' };
    ctx.fillText(NUMS[g.type] || '11', 0, 1);
    ctx.restore();
}

// ---------- goal-side party girls ----------
const PARTY_COLORS = ['#ff6b9d', '#4dabf7', '#ffd43b', '#69db7c', '#da77f2'];
const PARTY_HAIR = ['#2b2118', '#4a2c17', '#e8c96a', '#101418'];
function spawnPartyGirls() {
    state.partyGirls = [];
    for (let i = 0; i < 4; i++) {
        state.partyGirls.push({
            x: 120 + Math.random() * (W - 240),
            y: H * 0.25 + Math.random() * H * 0.5,
            a: Math.random() * Math.PI * 2,   // wander heading
            tempo: 4 + Math.random() * 3,     // dance speed
            phase: Math.random() * Math.PI * 2,
            color: PARTY_COLORS[i % PARTY_COLORS.length],
            hair: PARTY_HAIR[i % PARTY_HAIR.length],
        });
    }
}

// girls dance-wander the pitch — never stand still
function updatePartyGirls(dt) {
    const M = 80;
    for (const g of state.partyGirls) {
        g.a += (Math.random() - 0.5) * dt * 3.2;   // curvy roaming path
        const sp = 55 + Math.sin(state.time * 0.7 + g.phase) * 25;
        g.x += Math.cos(g.a) * sp * dt;
        g.y += Math.sin(g.a) * sp * dt;
        if (g.x < M || g.x > W - M) { g.a = Math.PI - g.a; g.x = Math.max(M, Math.min(W - M, g.x)); }
        if (g.y < M || g.y > H - M) { g.a = -g.a; g.y = Math.max(M, Math.min(H - M, g.y)); }
    }
}

function drawPartyGirl(g) {
    const t = state.time * g.tempo + g.phase;
    const bob = Math.abs(Math.sin(t * 2.2)) * 7;      // dance bounce
    const sway = Math.sin(t * 1.4) * 0.18;           // hip sway
    const kick = Math.sin(t * 4.4);                  // leg kicks alternate
    ctx.save();
    ctx.translate(g.x, g.y - bob);
    if (Math.cos(g.a) < 0) ctx.scale(-1, 1);   // face travel direction
    ctx.rotate(sway);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(0, bob + 2, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
    // legs — alternating high kicks
    ctx.strokeStyle = '#f2c9a0'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    const l1 = kick * 8, l2 = -kick * 8;
    ctx.beginPath(); ctx.moveTo(-3, 8); ctx.lineTo(-3 - l1 * 0.4, 20 + Math.max(0, l1)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3, 8); ctx.lineTo(3 - l2 * 0.4, 20 + Math.max(0, l2)); ctx.stroke();
    // bikini bottom
    ctx.fillStyle = g.color;
    ctx.beginPath(); ctx.moveTo(-7, 6); ctx.lineTo(7, 6); ctx.lineTo(5, 13); ctx.lineTo(-5, 13); ctx.closePath(); ctx.fill();
    // torso
    ctx.fillStyle = '#ffd8c9';
    ctx.beginPath(); ctx.ellipse(0, -2, 7, 9, 0, 0, Math.PI * 2); ctx.fill();
    // bikini top
    ctx.fillStyle = g.color;
    ctx.beginPath(); ctx.ellipse(-3.4, -6, 3.4, 2.6, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(3.4, -6, 3.4, 2.6, 0.25, 0, Math.PI * 2); ctx.fill();
    // arms up, waving
    const wave = Math.sin(t * 5) * 0.5;
    ctx.strokeStyle = '#ffd8c9'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-12, -16 - wave * 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -4); ctx.lineTo(12, -16 + wave * 4); ctx.stroke();
    // hands
    ctx.fillStyle = '#ffd8c9';
    ctx.beginPath(); ctx.arc(-12, -16 - wave * 4, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(12, -16 + wave * 4, 2.2, 0, Math.PI * 2); ctx.fill();
    // head + hair
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath(); ctx.arc(0, -18, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = g.hair;
    ctx.beginPath(); ctx.arc(0, -21, 7.5, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-7, -19, 3, 5, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, -19, 3, 5, -0.3, 0, Math.PI * 2); ctx.fill();
    // face
    ctx.fillStyle = '#2b2b2b';
    ctx.beginPath(); ctx.arc(-2.6, -18, 1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(2.6, -18, 1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, -15.5, 2.6, 0.3, Math.PI - 0.3); ctx.stroke();
    ctx.restore();
}

function drawParticles() {
    for (const p of state.particles) {
        const a = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
}

function drawCallouts() {
    for (const c of state.callouts) {
        const t = c.t;
        const pop = t < 0.15 ? 0.6 + (t / 0.15) * 0.5 : 1.1 - Math.min(0.1, (t - 0.15) * 0.1);
        const alpha = t < 1.1 ? 1 : Math.max(0, 1 - (t - 1.1) / 0.4);
        const y = c.y - t * 42;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(c.x, y);
        ctx.scale(pop, pop);
        ctx.font = `900 ${c.size}px system-ui`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(0,0,0,0.75)';
        ctx.strokeText(c.text, 0, 0);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, 0, 0);
        ctx.restore();
    }
}

function drawTimer() {
    if (state.battleTime < 1 || state.battleOver) return;
    ctx.save();
    ctx.font = '800 17px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    const label = `⏱ ${fmtTime(state.battleTime)}`;
    ctx.strokeText(label, W / 2, 62);
    ctx.fillStyle = '#fff';
    ctx.fillText(label, W / 2, 62);
    ctx.restore();
}

// win flashcard — big player portrait, like a trading card
function drawFlashcard() {
    const f = state.flash;
    if (!f) return;
    const t = TYPES[f.type];
    const img = getBodySprite(f.type);
    const faceImg = getFace(f.type);
    const cx = W / 2, cy = H * 0.44;
    const cw = Math.min(340, W * 0.4), ch = cw * 1.25;
    const pop = Math.min(1, f.t / 0.25) * (1 + Math.max(0, 0.08 - f.t) * 2);
    const fadeOut = f.t > 4.6 ? Math.max(0, 1 - (f.t - 4.6) / 0.9) : 1;

    ctx.save();
    ctx.globalAlpha = fadeOut;
    ctx.translate(cx, cy);
    ctx.scale(pop, pop);

    // card body
    ctx.fillStyle = 'rgba(255,255,255,0.97)';
    ctx.strokeStyle = t.jersey;
    ctx.lineWidth = 6;
    roundRect(ctx, -cw / 2, -ch / 2, cw, ch, 18);
    ctx.fill();
    ctx.stroke();

    // portrait area
    const pw = cw * 0.72, ph = pw * 1.15;
    ctx.save();
    roundRect(ctx, -pw / 2, -ch / 2 + 14, pw, ph, 12);
    ctx.clip();
    ctx.fillStyle = '#dee2e6';
    ctx.fillRect(-pw / 2, -ch / 2 + 14, pw, ph);
    if (img) {
        const aspect = img.width / img.height;
        let dw = pw * 0.9, dh = dw / aspect;
        if (dh > ph * 0.92) { dh = ph * 0.92; dw = dh * aspect; }
        ctx.drawImage(img, -dw / 2, -ch / 2 + 14 + (ph - dh) / 2, dw, dh);
        if (faceImg) {
            // real face cutout on the sprite's head (svg head: cx60 cy36 r24 of 120x160)
            const topY = -ch / 2 + 14 + (ph - dh) / 2;
            const headY = topY + dh * (36 / 160);
            const fs = dw * (24 / 120) * 1.22 * 2.4;
            ctx.drawImage(faceImg, -fs / 2, headY - fs * 0.36, fs, fs);
        }
    }
    ctx.restore();

    // name plate
    ctx.fillStyle = t.jersey;
    roundRect(ctx, -cw / 2 + 16, ch / 2 - 66, cw - 32, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '900 24px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t.name.toUpperCase(), 0, ch / 2 - 44);
    ctx.fillStyle = '#495057';
    ctx.font = '700 15px system-ui';
    ctx.fillText(`${t.role} · ${f.sub}`, 0, ch / 2 - 16);
    ctx.restore();
}

function drawBrush() {
    if (!state.mouse.inside || state.paused) return;
    const { x, y } = state.mouse;
    const r = state.tab === 'players' ? state.brushSize * 0.55 : state.brushSize * 0.6;
    ctx.save();
    if (state.mouse.erase) {
        ctx.strokeStyle = 'rgba(255,80,80,0.9)';
        ctx.setLineDash([6, 5]);
    } else if (state.tab === 'players') {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        const tc = TYPES[state.brushType];
        ctx.fillStyle = tc.jersey + '33';
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    }
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    // crosshair dot
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}

function render() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (state.shake > 0) {
        ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    drawPitch();
    state.terrain.draw(ctx, W, H);
    for (const g of state.ghosts) drawGhost(g);
    for (const g of state.partyGirls) drawPartyGirl(g);
    // units sorted by y for slight depth
    const sorted = state.units.slice().sort((a, b) => a.y - b.y);
    for (const u of sorted) if (u.alive) drawUnit(u);
    for (const c of state.coaches) drawCoach(c);
    for (const p of state.projectiles) drawProjectile(p);
    drawParticles();
    drawCallouts();
    drawFlashcard();
    drawTimer();
    ctx.restore();
    drawBrush();
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
    let dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!state.paused) update(dt);
    render();
    ui.update(dt);
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// debug/testing handle
window.__bd = { state, world, spawnCluster, startBattle, setTeamMode, clearField, update, render };
