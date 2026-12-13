// DOM UI: bottom toolbar, top-right buttons, scoreboard, banners.
import { TYPES, getSprite, getBodyFrames, getFace } from './units.js';

const ICONS = {
    pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    clear: '<svg viewBox="0 0 24 24"><path d="M6 7h12l-1 13H7L6 7zm3-4h6l1 2H8l1-2z"/></svg>',
    sound: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a3.5 3.5 0 0 0-2-3.15v6.3a3.5 3.5 0 0 0 2-3.15z"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4zm13.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4-2.7-2.7z"/></svg>',
};

export function createUI(state, handlers) {
    const ui = document.getElementById('ui');
    ui.innerHTML = `
        <div class="top-right">
            <button class="cbtn" id="btn-pause" title="Pause / Play">${ICONS.pause}</button>
            <button class="cbtn" id="btn-clear" title="Clear Field">${ICONS.clear}</button>
            <button class="cbtn" id="btn-sound" title="Sound">${ICONS.sound}</button>
        </div>
        <div class="scoreboard" id="scoreboard">
            <span class="red" id="score-red">0</span><span class="vs">VS</span><span class="blue" id="score-blue">0</span>
        </div>
        <div class="hint" id="hint">Drag to paint players &nbsp;·&nbsp; Scroll = brush size &nbsp;·&nbsp; Right-drag = erase</div>
        <div class="banner" id="banner"></div>
        <div class="bottom-bar">
            <div class="panel">
                <div class="tabs">
                    <button class="tab active" data-tab="players">Players</button>
                    <button class="tab" data-tab="terrain">Terrain</button>
                </div>
                <div class="cards" id="cards"></div>
                <div class="controls">
                    <div class="brush-wrap">
                        <label>Brush</label>
                        <input type="range" id="brush-size" min="10" max="90" value="34">
                        <span class="brush-size-val" id="brush-val">34</span>
                    </div>
                    <label class="team-toggle" id="team-toggle-wrap" title="Team Battle Mode">
                        <span class="lbl">Teams</span>
                        <span class="switch"><input type="checkbox" id="team-toggle"><span class="slider-sw"></span></span>
                    </label>
                    <button class="start-btn hidden" id="btn-start">⚽ START BATTLE</button>
                </div>
            </div>
        </div>
    `;

    const $ = id => document.getElementById(id);
    const cardsEl = $('cards');
    const badgeEls = {};
    const terrainTools = [
        { id: 'wall', nm: 'Wall', icon: '#868e96', glyph: '▬' },
        { id: 'ice', nm: 'Ice', icon: '#a5d8ff', glyph: '❄' },
        { id: 'barrel', nm: 'Bomb', icon: '#ffa94d', glyph: '✸' },
        { id: 'yellow', nm: 'Yellow', icon: '#ffd43b', glyph: '▮' },
        { id: 'red', nm: 'Red', icon: '#ff6b6b', glyph: '▮' },
    ];

    function renderCards() {
        if (state.tab === 'players') {
            cardsEl.innerHTML = '';
            for (const key of Object.keys(TYPES)) {
                if (key === 'gk') continue; // keepers are auto-spawned, not painted
                const t = TYPES[key];
                const card = document.createElement('button');
                card.className = 'pcard' + (state.brushType === key ? ' active' : '');
                card.dataset.type = key;
                const cv = document.createElement('canvas');
                cv.className = 'icon';
                const g = cv.getContext('2d');
                const face = getFace(key);
                const frames = getBodyFrames(key);
                if (face) {
                    // real face cutout icon (bg removed, no circle)
                    cv.width = 30; cv.height = 40;
                    const fs = 36;
                    g.drawImage(face, 15 - fs / 2, 19 - fs * 0.36, fs, fs);
                } else if (frames && frames[2]) {
                    // idle SVG pose into portrait card icon
                    cv.width = 30; cv.height = 40;
                    g.drawImage(frames[2], 1, 0, 28, 37);
                } else {
                    cv.width = 34; cv.height = 34;
                    g.drawImage(getSprite(key), 0, 0, 34, 34);
                }
                card.appendChild(cv);
                const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = t.name;
                const role = document.createElement('div'); role.className = 'role'; role.textContent = t.role;
                const badge = document.createElement('span'); badge.className = 'badge zero'; badge.textContent = '0';
                card.append(nm, role, badge);
                card.onclick = () => { state.brushType = key; handlers.audio.click(); renderCards(); };
                cardsEl.appendChild(card);
                badgeEls[key] = badge;
            }
        } else {
            cardsEl.innerHTML = '';
            for (const tool of terrainTools) {
                const card = document.createElement('button');
                card.className = 'tcard' + (state.terrainTool === tool.id ? ' active' : '');
                card.innerHTML = `<div class="icon" style="background:${tool.icon}">${tool.glyph}</div><div class="nm">${tool.nm}</div>`;
                card.onclick = () => { state.terrainTool = tool.id; handlers.audio.click(); renderCards(); };
                cardsEl.appendChild(card);
            }
        }
    }

    // tabs
    document.querySelectorAll('.tab').forEach(btn => {
        btn.onclick = () => {
            state.tab = btn.dataset.tab;
            document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b === btn));
            handlers.audio.click();
            renderCards();
        };
    });

    // brush slider
    const slider = $('brush-size');
    slider.value = state.brushSize;
    const syncBrush = () => {
        state.brushSize = +slider.value;
        $('brush-val').textContent = slider.value;
    };
    slider.oninput = syncBrush;

    // team toggle
    const teamToggle = $('team-toggle');
    teamToggle.onchange = () => {
        handlers.audio.click();
        handlers.setTeamMode(teamToggle.checked);
        $('btn-start').classList.toggle('hidden', !teamToggle.checked || state.battleStarted || state.battleOver);
    };

    // buttons
    $('btn-start').onclick = () => { handlers.audio.whistle(0.3); handlers.startBattle(); };
    $('btn-pause').onclick = () => {
        state.paused = !state.paused;
        $('btn-pause').innerHTML = state.paused ? ICONS.play : ICONS.pause;
        handlers.audio.click();
    };
    $('btn-clear').onclick = () => { handlers.audio.click(); handlers.clearField(); };
    $('btn-sound').onclick = () => {
        state.muted = !state.muted;
        handlers.audio.setMuted(state.muted);
        $('btn-sound').innerHTML = state.muted ? ICONS.mute : ICONS.sound;
        $('btn-sound').classList.toggle('off', state.muted);
        if (!state.muted) handlers.audio.click();
    };

    renderCards();

    return {
        renderCards,
        update(dt) {
            // live counters
            if (state.tab === 'players') {
                const counts = {};
                for (const u of state.units) if (u.alive) counts[u.type] = (counts[u.type] || 0) + 1;
                for (const key of Object.keys(badgeEls)) {
                    const b = badgeEls[key];
                    if (!b) continue;
                    const n = counts[key] || 0;
                    if (+b.textContent !== n) {
                        b.textContent = n;
                        b.classList.toggle('zero', n === 0);
                    }
                }
            }
            // scoreboard
            const sb = $('scoreboard');
            if (state.teamMode) {
                sb.classList.add('show');
                let r = 0, bl = 0;
                for (const u of state.units) {
                    if (!u.alive) continue;
                    if (u.team === 'red') r++; else if (u.team === 'blue') bl++;
                }
                $('score-red').textContent = r;
                $('score-blue').textContent = bl;
            } else {
                sb.classList.remove('show');
            }
        },
        showBanner(html, cls = '', sticky = false) {
            const b = $('banner');
            b.innerHTML = html;
            b.className = 'banner show ' + cls;
            if (!sticky) {
                clearTimeout(b._t);
                b._t = setTimeout(() => b.classList.remove('show'), 2200);
            }
        },
        hideBanner() { $('banner').classList.remove('show'); },
        showSetupBanner() {
            const b = $('banner');
            b.innerHTML = `<div class="setup" style="font-size:22px;font-weight:800">TEAM BATTLE SETUP<div class="sub" style="font-size:13px;font-weight:600">Paint on your half — Red left, Blue right — then press START BATTLE</div></div>`;
            b.className = 'banner show setup';
        },
        setStartVisible(v) { $('btn-start').classList.toggle('hidden', !v); },
        setHint(text, sticky = false) {
            const h = $('hint');
            h.textContent = text;
            h.classList.toggle('fade', false);
            clearTimeout(h._t);
            if (!sticky) h._t = setTimeout(() => h.classList.add('fade'), 6000);
        },
        refreshCards: renderCards,
    };
}
