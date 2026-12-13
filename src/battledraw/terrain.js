// Paintable terrain: barricade walls, slippery ice, explosive barrels, card traps.

const CELL = 48;

export class Terrain {
    constructor() {
        this.walls = [];     // {x,y,w,h}
        this.ice = [];       // {x,y,r}
        this.barrels = [];   // {x,y,r,dead}
        this.traps = [];     // {kind:'yellow'|'red', x,y,r}
        this.wallGrid = new Map();
    }

    key(cx, cy) { return cx + ',' + cy; }

    cellsFor(x, y, w, h) {
        const out = [];
        const x0 = Math.floor((x - w / 2) / CELL), x1 = Math.floor((x + w / 2) / CELL);
        const y0 = Math.floor((y - h / 2) / CELL), y1 = Math.floor((y + h / 2) / CELL);
        for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) out.push(this.key(cx, cy));
        return out;
    }

    addWall(x, y, w, h) {
        const wall = { x, y, w, h };
        this.walls.push(wall);
        for (const k of this.cellsFor(x, y, w, h)) {
            if (!this.wallGrid.has(k)) this.wallGrid.set(k, []);
            this.wallGrid.get(k).push(wall);
        }
    }

    addIce(x, y, r) { this.ice.push({ x, y, r }); }
    addBarrel(x, y) { if (this.barrels.length < 400) this.barrels.push({ x, y, r: 13, dead: false }); }
    addTrap(x, y, kind) {
        // avoid stacking traps on the same spot
        for (const t of this.traps) {
            if (t.kind === kind && Math.hypot(t.x - x, t.y - y) < 20) return;
        }
        this.traps.push({ kind, x, y, r: kind === 'red' ? 24 : 18 });
    }

    // ---- painting ----
    paint(tool, x, y, size, W, H, erase = false) {
        const m = 30;
        x = Math.max(m, Math.min(W - m, x));
        y = Math.max(m, Math.min(H - m, y));
        if (erase) { this.eraseAt(x, y, size * 0.7); return; }

        switch (tool) {
            case 'wall': {
                const s = size;
                this.addWall(x, y, s * 0.9, s * 0.62);
                break;
            }
            case 'ice':
                this.addIce(x, y, size * 0.55);
                if (this.ice.length > 350) this.ice.splice(0, this.ice.length - 350);
                break;
            case 'barrel':
                this.addBarrel(x, y);
                break;
            case 'yellow':
                this.addTrap(x, y, 'yellow');
                break;
            case 'red':
                this.addTrap(x, y, 'red');
                break;
        }
    }

    eraseAt(x, y, r) {
        const r2 = r * r;
        // walls: remove if center inside radius
        this.walls = this.walls.filter(w => {
            const dx = w.x - x, dy = w.y - y;
            return dx * dx + dy * dy > r2;
        });
        this.rebuildWallGrid();
        this.ice = this.ice.filter(p => (p.x - x) ** 2 + (p.y - y) ** 2 > r2);
        this.barrels = this.barrels.filter(b => !b.dead && (b.x - x) ** 2 + (b.y - y) ** 2 > r2);
        this.traps = this.traps.filter(t => (t.x - x) ** 2 + (t.y - y) ** 2 > r2);
    }

    rebuildWallGrid() {
        this.wallGrid.clear();
        for (const w of this.walls) {
            for (const k of this.cellsFor(w.x, w.y, w.w, w.h)) {
                if (!this.wallGrid.has(k)) this.wallGrid.set(k, []);
                this.wallGrid.get(k).push(w);
            }
        }
    }

    clear() {
        this.walls = []; this.ice = []; this.barrels = []; this.traps = [];
        this.wallGrid.clear();
    }

    // ---- queries ----
    isIce(x, y) {
        // coarse check: ice patches are sparse, linear scan ok up to ~500
        for (const p of this.ice) {
            const dx = p.x - x, dy = p.y - y;
            if (dx * dx + dy * dy < p.r * p.r) return true;
        }
        return false;
    }

    wallAt(x, y) {
        const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
        const list = this.wallGrid.get(this.key(cx, cy));
        if (!list) return null;
        for (const w of list) {
            if (x >= w.x - w.w / 2 && x <= w.x + w.w / 2 &&
                y >= w.y - w.h / 2 && y <= w.y + w.h / 2) return w;
        }
        return null;
    }

    // circle vs wall rects — push unit out
    resolveUnit(u, dt) {
        const r = u.r;
        const cx = Math.floor(u.x / CELL), cy = Math.floor(u.y / CELL);
        for (let gy = cy - 1; gy <= cy + 1; gy++) {
            for (let gx = cx - 1; gx <= cx + 1; gx++) {
                const list = this.wallGrid.get(this.key(gx, gy));
                if (!list) continue;
                for (const w of list) {
                    const hw = w.w / 2 + r, hh = w.h / 2 + r;
                    const dx = u.x - w.x, dy = u.y - w.y;
                    if (Math.abs(dx) < hw && Math.abs(dy) < hh) {
                        const ox = hw - Math.abs(dx), oy = hh - Math.abs(dy);
                        if (ox < oy) {
                            u.x += Math.sign(dx || 1) * ox;
                            u.vx *= -0.2;
                        } else {
                            u.y += Math.sign(dy || 1) * oy;
                            u.vy *= -0.2;
                        }
                    }
                }
            }
        }
    }

    // point vs walls (projectiles)
    hitsWall(x, y, r = 0) {
        const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
        for (let gy = cy - 1; gy <= cy + 1; gy++) {
            for (let gx = cx - 1; gx <= cx + 1; gx++) {
                const list = this.wallGrid.get(this.key(gx, gy));
                if (!list) continue;
                for (const w of list) {
                    if (x > w.x - w.w / 2 - r && x < w.x + w.w / 2 + r &&
                        y > w.y - w.h / 2 - r && y < w.y + w.h / 2 + r) return true;
                }
            }
        }
        return false;
    }

    checkTrap(u, w) {
        for (const t of this.traps) {
            const dx = u.x - t.x, dy = u.y - t.y;
            if (dx * dx + dy * dy > t.r * t.r) continue;
            const key = t.kind;
            if (u.trapCd[key] > 0) continue;
            u.trapCd[key] = 2.5;
            if (key === 'yellow') {
                u.stun = Math.max(u.stun, 0.8);
                w.puff(u.x, u.y, '#ffd43b', 10);
            } else {
                u.stun = Math.max(u.stun, 1.6);
                u.confuse = Math.max(u.confuse, 1.2);
                w.puff(u.x, u.y, '#ff6b6b', 14);
            }
            w.audio.card(key);
        }
    }

    // ---- drawing ----
    draw(ctx, W, H) {
        // ice patches (under everything else)
        for (const p of this.ice) {
            ctx.fillStyle = 'rgba(160, 220, 255, 0.28)';
            ctx.strokeStyle = 'rgba(255,255,255,0.5)';
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            // sparkle shine
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.beginPath(); ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.18, 0, Math.PI * 2); ctx.fill();
        }

        // card traps
        for (const t of this.traps) {
            const s = t.r * 1.1;
            ctx.save();
            ctx.translate(t.x, t.y);
            ctx.rotate(-0.15);
            ctx.fillStyle = t.kind === 'yellow' ? '#ffd43b' : '#ff6b6b';
            ctx.strokeStyle = 'rgba(0,0,0,0.25)';
            ctx.lineWidth = 2;
            roundRectPath(ctx, -s / 2, -s * 0.35, s, s * 0.7, 4);
            ctx.fill(); ctx.stroke();
            // card hole + stripe
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.beginPath(); ctx.arc(0, 0, s * 0.12, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(0,0,0,0.15)';
            ctx.fillRect(-s * 0.32, -s * 0.1, s * 0.64, s * 0.2);
            ctx.restore();
        }

        // barrels (explosive footballs)
        for (const b of this.barrels) {
            if (b.dead) continue;
            ctx.save();
            ctx.translate(b.x, b.y);
            // shadow
            ctx.fillStyle = 'rgba(0,0,0,0.25)';
            ctx.beginPath(); ctx.ellipse(0, b.r * 0.7, b.r * 0.9, b.r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
            // body
            const grad = ctx.createRadialGradient(-3, -4, 2, 0, 0, b.r);
            grad.addColorStop(0, '#ffa94d');
            grad.addColorStop(1, '#e8590c');
            ctx.fillStyle = grad;
            ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#7a2e0e'; ctx.lineWidth = 2; ctx.stroke();
            // danger stripe
            ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(0, 0, b.r * 0.62, 0, Math.PI * 2); ctx.stroke();
            // fuse spark
            ctx.fillStyle = '#ffe066';
            ctx.beginPath(); ctx.arc(b.r * 0.5, -b.r * 0.6, 2.5, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        }

        // walls (barricades) — draw after entities? draw here under units is fine; draw chunky blocks
        for (const w of this.walls) {
            const x = w.x - w.w / 2, y = w.y - w.h / 2;
            ctx.fillStyle = '#868e96';
            roundRectPath(ctx, x, y, w.w, w.h, 4);
            ctx.fill();
            ctx.fillStyle = '#adb5bd';
            roundRectPath(ctx, x + 2, y + 2, w.w - 4, Math.max(3, w.h * 0.4), 3);
            ctx.fill();
            ctx.strokeStyle = '#495057'; ctx.lineWidth = 2;
            roundRectPath(ctx, x, y, w.w, w.h, 4);
            ctx.stroke();
        }
    }
}

function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}
