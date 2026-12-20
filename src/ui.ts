/// <reference types="vite/client" />
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-700-italic.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '@fontsource/barlow-condensed/latin-900-italic.css'
import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import './ui.css'
import {approach,courseLength as COURSE_LENGTH,spec,type Mount} from './race'

export interface View {
  mount:Mount
  turn:number
  active:number
  mode: 'home' | 'race' | 'pause' | 'result'
  market:boolean
  bee: boolean
  solo: boolean
  muted: boolean
  time: number
  rank: number
  d: number
  energy: number
  speed: number
  boosting: boolean
  cooldown: number
  message: string
  best: number
  board: string
}

interface StageZone {
  index: number
  start: number
  end: number
  name: string
  short: string
}

const routes=[['Flower Beds','Citrus House','Bamboo Bend','Fern Nursery','Coconut Grove','Garden Gate'],['Fruit Market','Crate Alley','Citrus Row','Spice Depot','Lantern Lane','Night Bazaar']]
const areaCount=11

const SPEED_TO_CMS = 2

const STAGES: readonly StageZone[] = [
  { index: 1, start: 0, end: 280, name: 'Front Porch', short: 'Garden' },
  { index: 2, start: 280, end: 580, name: 'Kampung House', short: 'House' },
  { index: 3, start: 580, end: 850, name: 'Courtyard · Wash House', short: 'Wash Yard' },
  { index: 4, start: 850, end: 1050, name: 'Side Veranda', short: 'Veranda' },
  { index: 5, start: 1050, end: COURSE_LENGTH, name: 'Mie Ayam Terrace', short: 'Mie Ayam' },
] as const

const ICONS = {
  bee: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M5 11.5L13.5 14l-3 4.6-6.8-2.2 1.3-4.9zm22 0L18.5 14l3 4.6 6.8-2.2-1.3-4.9z" fill="#c7d6df" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M16 6.8c3.8 0 6.2 3.5 6.2 8.6 0 4.8-2.7 9-6.2 11.4-3.5-2.4-6.2-6.6-6.2-11.4 0-5.1 2.4-8.6 6.2-8.6z" fill="#e3b353" stroke="currentColor" stroke-width="2"/>
    <path d="M10.4 13.8h11.2M10.2 18.2h11.6M12.2 22.3h7.6" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"/>
  </svg>`,
  mosquito: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M16 2.5v8" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>
    <path d="M3.5 11.5L14 14.6l-2.5 4-6.8-2.8-1.2-4.3zm25 0L18 14.6l2.5 4 6.8-2.8 1.2-4.3z" fill="#c7d6df" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M16 10.2l3 4.7-1.4 13.4h-3.2L13 14.9l3-4.7z" fill="#f47424" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
    <path d="M11.2 22.2l-4.2 4.8M20.8 22.2l4.2 4.8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
  </svg>`,
  roadRace: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M5 20.5V4m0 0l13.5-1.5-2.6 5.2L18.5 13 5 14.5" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M8.5 6.6h3v3h-3zm3 3h3v3h-3z" fill="currentColor"/>
  </svg>`,
  solo: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="13.5" r="7.5" stroke="currentColor" stroke-width="2.1"/>
    <path d="M9.5 3h5M12 3v3M12 13.5l3.6-3.2" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>
  </svg>`,
  soundOn: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 9.5h4.2L13.5 5v14l-5.3-4.5H4v-5z" fill="currentColor"/>
    <path d="M16.8 8.6a5 5 0 010 6.8M19.4 6a8.6 8.6 0 010 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  soundOff: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 9.5h4.2L13.5 5v14l-5.3-4.5H4v-5z" fill="currentColor" opacity="0.55"/>
    <path d="M16.5 9l5 6m0-6l-5 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`,
  start: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4.5 5l7.5 7-7.5 7M12.5 5L20 12l-7.5 7" stroke="currentColor" stroke-width="2.7" stroke-linecap="square" stroke-linejoin="miter"/>
  </svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M8.5 5.5l-1.5 13M16.5 5.5l-1.5 13" stroke="currentColor" stroke-width="3" stroke-linecap="square"/>
  </svg>`,
  play: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M7 5l12 7-12 7V5z" fill="currentColor"/>
  </svg>`,
  retry: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M19.5 12a7.5 7.5 0 11-2.2-5.3L19.5 9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M19.5 4.2V9h-4.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  home: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M3.5 11.2L12 4.5l8.5 6.7M6 9.8V19h12V9.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  flame: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path d="M11.6 1.5L4.8 10.6h4.4L7.8 18.5l7.4-9.8h-4.5l.9-7.2z" fill="currentColor"/>
  </svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 3l7.5 3.6v5.2c0 4.7-3.1 8-7.5 9.7-4.4-1.7-7.5-5-7.5-9.7V6.6L12 3z" fill="currentColor"/>
  </svg>`,
  dash: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M21 12L4 5.5l4.2 6.5L4 18.5 21 12z" fill="currentColor"/>
  </svg>`,
  ghost: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 3.5c-4.2 0-7.2 3.1-7.2 7.5v9.2l2.6-2 2.3 2 2.3-2 2.3 2 2.3-2 2.6 2V11c0-4.4-3-7.5-7.2-7.5z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="9.6" cy="11" r="1.2" fill="currentColor"/>
    <circle cx="14.4" cy="11" r="1.2" fill="currentColor"/>
  </svg>`,
  finishFlag: `<svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <path d="M3 16V2.5h11.5v8H3" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M3.8 3.2h3.4v3.2H3.8zm3.4 3.2h3.4v3.2H7.2zm3.4-3.2H14v3.2h-3.4z" fill="currentColor"/>
  </svg>`,
} as const

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0
  return n < 0 ? 0 : n > 1 ? 1 : n
}

function stageAt(d: number): StageZone {
  for (let i = STAGES.length - 1; i >= 0; i--) {
    if (d >= STAGES[i].start) return STAGES[i]
  }
  return STAGES[0]
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00.00'
  const totalCs = Math.floor(sec * 100 + 1e-6)
  const cs = totalCs % 100
  const totalSec = Math.floor(totalCs / 100)
  const s = totalSec % 60
  const m = Math.floor(totalSec / 60)
  return `${m}:${s < 10 ? '0' : ''}${s}.${cs < 10 ? '0' : ''}${cs}`
}

function ordinal(rank: number): string {
  const n = Math.max(1, Math.round(Number.isFinite(rank) ? rank : 1))
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 13) return `${n}TH`
  const mod10 = n % 10
  if (mod10 === 1) return `${n}ST`
  if (mod10 === 2) return `${n}ND`
  if (mod10 === 3) return `${n}RD`
  return `${n}TH`
}

function classifyMessage(msg: string): 'countdown' | 'alert' | 'stunt' {
  if (/^(3|2|1|GO!?)$/i.test(msg)) return 'countdown'
  if (/(swat|bird|crash|bounce)/i.test(msg)) return 'alert'
  return 'stunt'
}

export function makeUI(act: (action: string) => void): (s: View) => void {
  const existing = document.getElementById('buzzout-ui')
  if (existing) existing.remove()

  const root = document.createElement('div')
  root.id = 'buzzout-ui'
  root.className = 'bz-root'
  root.dataset.mode = 'home'
  root.dataset.boosting = 'false'

  root.innerHTML = `
    <div class="bz-util">
      <button class="bz-icon-btn pad-camera" data-act="camera" aria-label="Switch camera"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 6h5l2-3h6l2 3h5v15H2Z"/><circle cx="12" cy="13" r="4"/></svg></button>
      <button type="button" class="bz-icon-btn bz-pause-btn" data-act="pause" aria-label="Pause sprint">
        ${ICONS.pause}
        <span>Pause</span>
        <span class="bz-kbd-mini">ESC</span>
      </button>
      <button type="button" class="bz-icon-btn" data-role="mute-btn" data-act="mute" aria-pressed="false" aria-label="Toggle sound">
        <span data-role="mute-icon">${ICONS.soundOn}</span>
        <span data-role="mute-label">Audio</span>
        <span class="bz-kbd-mini">M</span>
      </button>
    </div>

    <section class="bz-screen bz-home" aria-label="BUZZOUT main menu">
      <div class="pilot-title" aria-live="polite"><strong data-role="pilot"></strong><span data-role="perk"></span></div>
      <div class="bz-home-panel">
        <header class="bz-brand">
          <div class="bz-brand-stamp-row">
            <div class="bz-brand-stripes" aria-hidden="true">
              <span class="bz-stripe-a"></span>
              <span class="bz-stripe-b"></span>
              <span class="bz-stripe-c"></span>
            </div>
            <span class="bz-route-stamp">108M POINT-TO-POINT</span>
          </div>
          <h1 class="bz-wordmark">
            <span class="bz-wordmark-buzz">BUZZ</span><span class="bz-wordmark-out">OUT</span>
          </h1>
          <div class="bz-tagline-row">
            <span class="bz-tagline">Select Track</span>
            <span class="bz-tagline-rule" aria-hidden="true"></span>
            <span class="bz-tagline-end">108 m sprint</span>
          </div>
          <div class="course-switch" role="group" aria-label="Select track">
            <button type="button" data-act="kebun" data-role="kebun" aria-pressed="true">01 · Kebun Rush</button>
            <button type="button" data-act="pasar" data-role="pasar" aria-pressed="false">02 · Pasar Senja</button>
          </div>
        </header>

        <div class="bz-section">
          <div class="bz-sec-head">
            <span class="bz-sec-label">Select Mount</span>
            <span class="bz-best-pill" data-role="home-best"></span>
          </div>
          <div class="bz-racer-grid">
            <button type="button" class="bz-card" data-role="btn-bee" data-act="bee" aria-pressed="true">
              <div class="bz-card-top">
                <span class="bz-card-icon">${ICONS.bee}</span>
                <span class="bz-card-tag">Shield</span>
              </div>
              <span class="bz-card-name">Bumble Bee</span>
              <span class="bz-card-meta">Honey Shield</span>
            </button>
            <button type="button" class="bz-card" data-role="btn-mosquito" data-act="mosquito" aria-pressed="false">
              <div class="bz-card-top">
                <span class="bz-card-icon">${ICONS.mosquito}</span>
                <span class="bz-card-tag">Dash</span>
              </div>
              <span class="bz-card-name">Aedes aegypti</span>
              <span class="bz-card-meta">Needle Dash</span>
            </button>
            <button type="button" class="bz-card" data-role="btn-hornet" data-act="hornet" aria-pressed="false">
              <span class="bz-card-name">Hornet</span><span class="bz-card-meta">Sting Rush</span>
            </button>
            <button type="button" class="bz-card" data-role="btn-dragonfly" data-act="dragonfly" aria-pressed="false">
              <span class="bz-card-name">Capung</span><span class="bz-card-meta">Wind Glide</span>
            </button>
          </div>
        </div>

        <div class="bz-section">
          <div class="bz-sec-head">
            <span class="bz-sec-label">Sprint Format</span>
          </div>
          <div class="bz-mode-grid">
            <button type="button" class="bz-mode-btn" data-role="btn-road-race" data-act="circuit" aria-pressed="true">
              ${ICONS.roadRace}
              <span class="bz-mode-text">
                <span class="bz-mode-title">Road Race</span>
                <span class="bz-mode-sub">108m Sprint &middot; 8 Racers</span>
              </span>
            </button>
            <button type="button" class="bz-mode-btn" data-role="btn-solo" data-act="solo" aria-pressed="false">
              ${ICONS.solo}
              <span class="bz-mode-text">
                <span class="bz-mode-title">Solo</span>
                <span class="bz-mode-sub">108m Sprint &middot; Ghost &amp; Board</span>
              </span>
            </button>
          </div>
          <div class="bz-home-status">
            <span data-role="home-mode-note">8 racers · 108m to the mie ayam table</span>
            <span class="bz-home-status-board" data-role="home-board"></span>
          </div>
        </div>

        <button type="button" class="bz-cta-primary" data-act="start">
          <span class="bz-cta-lead">
            ${ICONS.start}
            <span>Start Sprint</span>
          </span>
          <span class="bz-cta-hint">ENTER</span>
        </button>

        <div class="pad-help">Drag left stick to steer. Hold Boost for speed.</div>
        <details class="bz-controls" aria-label="Flight controls"><summary>Flight controls</summary>
          <div class="bz-controls-head">
            <span class="bz-sec-label">Controls</span>
            <span class="bz-controls-note">Auto throttle &middot; Danger builds fuel</span>
          </div>
          <div class="bz-ctrl-grid">
            <div class="bz-ctrl-item">
              <span class="bz-key">MOUSE</span>
              <span class="bz-ctrl-desc">Steer</span>
            </div>
            <div class="bz-ctrl-item">
              <span class="bz-key">WASD / Arrows</span>
              <span class="bz-ctrl-desc">Steer</span>
            </div>
            <div class="bz-ctrl-item">
              <span class="bz-key">LMB / SPACE</span>
              <span class="bz-ctrl-desc">Boost</span>
            </div>
            <div class="bz-ctrl-item">
              <span class="bz-key">RMB / SHIFT</span>
              <span class="bz-ctrl-desc" data-role="ctrl-special">Honey Shield</span>
            </div>
            <div class="bz-ctrl-item">
              <span class="bz-key">Q / E</span>
              <span class="bz-ctrl-desc">Side Bash</span>
            </div>
            <div class="bz-ctrl-item">
              <span class="bz-key">B</span>
              <span class="bz-ctrl-desc">Brake · <b>C</b> Camera</span>
            </div>
            <div class="bz-ctrl-item">
              <span class="bz-key">ESC</span>
              <span class="bz-ctrl-desc">Pause</span>
            </div>
            <div class="bz-ctrl-item">
              <span class="bz-key">M</span>
              <span class="bz-ctrl-desc">Mute Audio</span>
            </div>
          </div>
        </details>
      </div>
    </section>

    <section class="bz-screen bz-hud" aria-label="Sprint telemetry">
      <div class="route-call" hidden data-role="route-call"><svg width="52" height="32" viewBox="0 0 52 32" aria-hidden="true"><path fill="currentColor" d="M0 1h14l13 15-13 15H0l13-15zm23 0h14l13 15-13 15H23l13-15z"/></svg></div>
      <div class="pad">
        <div data-pad="stick" aria-label="Drag to steer"><i></i></div>
        <div class="pad-actions">
          <button data-pad="left" aria-label="Bash left">‹ Bash</button>
          <button data-pad="right" aria-label="Bash right">Bash ›</button>
          <button data-pad="brake">Brake</button>
          <button data-pad="special">Skill<small data-role="pad-cd"></small></button>
          <button data-pad="boost">Boost <span data-role="pad-fuel"></span></button>
        </div>
      </div>
      <div class="bz-hud-tl">
        <div class="bz-rank-plate" data-role="rank-plate" data-podium="1">
          <span class="bz-rank-num" data-role="hud-rank">1ST</span>
          <span class="bz-rank-of" data-role="hud-rank-of">/8</span>
        </div>
        <div class="bz-area-card" data-role="area-card">
          <div class="bz-area-meta">
            <span class="bz-stage-badge" data-role="hud-stage">AREA 1/11</span>
            <span class="bz-hud-best" data-role="hud-best"></span>
          </div>
          <span class="bz-area-name" data-role="hud-area">Front Porch</span>
        </div>
      </div>

      <div class="bz-hud-tc">
        <div class="bz-timer" data-role="hud-time">0:00.00</div>
        <div class="bz-prog-card">
          <div class="bz-prog-row">
            <div class="bz-prog-track" role="progressbar" aria-label="Finish progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-role="prog-track">
              <div class="bz-prog-fill" data-role="prog-fill"></div>
              <div class="bz-prog-ticks" aria-hidden="true">
                <span class="bz-prog-tick" style="left:23.333%"></span>
                <span class="bz-prog-tick" style="left:48.333%"></span>
                <span class="bz-prog-tick" style="left:70.833%"></span>
                <span class="bz-prog-tick" style="left:87.5%"></span>
              </div>
              <div class="bz-prog-dot" data-role="prog-dot">
                <span class="bz-prog-pip"></span>
              </div>
            </div>
            <span class="bz-prog-flag" aria-hidden="true">${ICONS.finishFlag}</span>
          </div>
          <div class="bz-prog-foot">
            <span class="bz-prog-pct" data-role="prog-pct">0%</span>
            <span class="bz-prog-dist" data-role="prog-dist">108M TO FINISH</span>
          </div>
        </div>
      </div>

      <div class="bz-callout-wrap" aria-live="polite">
        <div class="bz-callout" data-role="hud-msg" data-visible="false" data-kind="stunt"></div>
      </div>

      <div class="bz-hud-bl">
        <div class="bz-ability" data-role="ability-box" data-ready="true">
          <div class="bz-ability-icon" data-role="ability-icon">${ICONS.shield}</div>
          <div class="bz-ability-body">
            <div class="bz-ability-row">
              <span class="bz-ability-name" data-role="ability-name">Honey Shield</span>
              <span class="bz-ability-state" data-role="ability-state">READY</span>
            </div>
            <div class="bz-ability-bar">
              <div class="bz-ability-fill" data-role="ability-fill"></div>
            </div>
          </div>
        </div>
        <div class="bz-hud-hint-row">
          <span><strong class="bz-key">RMB / SHIFT</strong> Special</span>
          <span><strong class="bz-key">Q / E</strong> Bash</span>
          <span><strong class="bz-key">B</strong> Brake</span>
          <span><strong class="bz-key">C</strong> Camera</span>
        </div>
      </div>

      <div class="bz-hud-br">
        <div class="bz-speed-block">
          <span class="bz-speed-val" data-role="hud-speed">0</span>
          <span class="bz-speed-unit">CM/S</span>
        </div>
        <div class="bz-fuel-box" data-role="fuel-box" data-boosting="false" data-low="false">
          <div class="bz-fuel-head">
            <span class="bz-fuel-label">${ICONS.flame}<span>Danger Fuel</span></span>
            <span class="bz-fuel-pct" data-role="fuel-pct">60%</span>
          </div>
          <div class="bz-fuel-track">
            <div class="bz-fuel-fill" data-role="fuel-fill"></div>
            <div class="bz-fuel-segments" aria-hidden="true"></div>
          </div>
          <div class="bz-fuel-foot">
            <span>Near miss &middot; Low fly &middot; Draft</span>
            <span>LMB / SPACE Boost</span>
          </div>
        </div>
      </div>
    </section>

    <section class="bz-screen bz-modal-screen bz-pause" aria-label="Sprint paused">
      <div class="bz-modal-card">
        <div class="bz-modal-head">
          <span class="bz-modal-kicker" data-role="pause-kicker">Road Race &middot; Bumble Bee</span>
          <h2 class="bz-modal-title">Paused</h2>
        </div>

        <div class="bz-stat-row">
          <div class="bz-stat-cell">
            <span class="bz-stat-label">Time</span>
            <span class="bz-stat-val" data-role="pause-time">0:00.00</span>
          </div>
          <div class="bz-stat-cell">
            <span class="bz-stat-label" data-role="pause-pos-label">Position</span>
            <span class="bz-stat-val" data-role="pause-pos">1ST/8</span>
          </div>
          <div class="bz-stat-cell">
            <span class="bz-stat-label">To Finish</span>
            <span class="bz-stat-val" data-role="pause-rem">108m</span>
          </div>
        </div>

        <div class="bz-pause-area-bar">
          <span class="bz-pause-area-tag" data-role="pause-stage">AREA 1/11</span>
          <span class="bz-pause-area-name" data-role="pause-area">Front Porch</span>
          <span class="bz-pause-area-pct" data-role="pause-pct">0%</span>
        </div>

        <div class="bz-action-stack">
          <button type="button" class="bz-cta-primary" data-act="resume">
            <span class="bz-cta-lead">
              ${ICONS.play}
              <span>Resume Sprint</span>
            </span>
            <span class="bz-cta-hint">ESC</span>
          </button>
          <div class="bz-action-row">
            <button type="button" class="bz-cta-secondary" data-act="start">
              ${ICONS.retry}
              <span>Restart</span>
            </button>
            <button type="button" class="bz-cta-secondary" data-act="home">
              ${ICONS.home}
              <span>Home</span>
            </button>
          </div>
        </div>

        <div class="bz-controls">
          <div class="bz-ctrl-grid">
            <div class="bz-ctrl-item">
              <span class="bz-key">MOUSE</span>
              <span class="bz-ctrl-desc">Steer</span>
            </div>
            <div class="bz-ctrl-item">
              <span class="bz-key">WASD / Arrows</span>
              <span class="bz-ctrl-desc">Steer</span>
            </div>
            <div class="bz-ctrl-item">
              <span class="bz-key">LMB / SPACE</span>
              <span class="bz-ctrl-desc">Boost</span>
            </div>
            <div class="bz-ctrl-item">
              <span class="bz-key">RMB / SHIFT</span>
              <span class="bz-ctrl-desc" data-role="pause-special">Honey Shield</span>
            </div>
            <div class="bz-ctrl-item">
              <span class="bz-key">Q / E</span>
              <span class="bz-ctrl-desc">Side Bash</span>
            </div>
            <div class="bz-ctrl-item">
              <span class="bz-key">B</span>
              <span class="bz-ctrl-desc">Brake · <b>C</b> Camera</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="bz-screen bz-modal-screen bz-result" aria-label="Sprint result">
      <div class="bz-modal-card">
        <div class="bz-modal-head">
          <span class="bz-modal-kicker" data-role="res-kicker">Road Race Finish &middot; Bumble Bee</span>
          <h2 class="bz-modal-title" data-role="res-title" data-accent="ochre">1ST PLACE</h2>
        </div>

        <div class="bz-stat-row" data-cols="2">
          <div class="bz-stat-cell">
            <span class="bz-stat-label">Finish Time</span>
            <span class="bz-stat-val" data-role="res-time">0:00.00</span>
          </div>
          <div class="bz-stat-cell">
            <span class="bz-stat-label">Best Time</span>
            <span class="bz-stat-val" data-role="res-best" data-highlight="true">--:--.--</span>
          </div>
        </div>

        <div class="bz-solo-box" data-role="solo-box" data-visible="false">
          <div class="bz-ghost-line" data-role="res-ghost-row">
            ${ICONS.ghost}
            <span data-role="res-ghost">Personal-best ghost recorded for your next solo sprint.</span>
          </div>
          <div class="bz-board-row" data-role="res-board-row">
            <span class="bz-board-label" data-role="res-board-label">Solo Leaderboard</span>
            <span class="bz-board-text" data-role="res-board"></span>
          </div>
        </div>

        <div class="bz-action-stack">
          <button type="button" class="bz-cta-primary" data-act="start">
            <span class="bz-cta-lead">
              ${ICONS.retry}
              <span>Sprint Again</span>
            </span>
            <span class="bz-cta-hint">ENTER</span>
          </button>
          <button type="button" class="bz-cta-secondary" data-act="home">
            ${ICONS.home}
            <span>Back to Home</span>
          </button>
        </div>
      </div>
    </section>
  `

  document.body.appendChild(root)

  const q = <T extends HTMLElement>(role: string): T => {
    const el = root.querySelector<T>(`[data-role="${role}"]`)
    if (!el) throw new Error(`Missing UI element: ${role}`)
    return el
  }

  // Wire all buttons once via event delegation; blur after click so Space/Enter stay clean for racing
  root.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null
    const btn = target?.closest<HTMLButtonElement>('button[data-act]')
    if (!btn) return
    const action = btn.dataset.act
    if(e.detail)btn.blur()
    if (action) act(action)
  })

  // Cached element references
  const padFuel=q('pad-fuel'),padCd=q('pad-cd')
  const muteBtn = q<HTMLButtonElement>('mute-btn')
  const muteIcon = q<HTMLSpanElement>('mute-icon')
  const muteLabel = q<HTMLSpanElement>('mute-label')

  const btnBee = q<HTMLButtonElement>('btn-bee')
  const btnMosquito = q<HTMLButtonElement>('btn-mosquito')
  const btnRoadRace = q<HTMLButtonElement>('btn-road-race')
  const btnSolo = q<HTMLButtonElement>('btn-solo')
  const homeBest = q<HTMLSpanElement>('home-best')
  const homeModeNote = q<HTMLSpanElement>('home-mode-note')
  const homeBoard = q<HTMLSpanElement>('home-board')
  const ctrlSpecial = q<HTMLSpanElement>('ctrl-special')

  const rankPlate = q<HTMLDivElement>('rank-plate')
  const hudRank = q<HTMLSpanElement>('hud-rank')
  const hudRankOf = q<HTMLSpanElement>('hud-rank-of')
  const areaCard = q<HTMLDivElement>('area-card')
  const hudStage = q<HTMLSpanElement>('hud-stage')
  const hudArea = q<HTMLSpanElement>('hud-area')
  const hudBest = q<HTMLSpanElement>('hud-best')
  const hudTime = q<HTMLDivElement>('hud-time')
  const progTrack = q<HTMLDivElement>('prog-track')
  const progFill = q<HTMLDivElement>('prog-fill')
  const progDot = q<HTMLDivElement>('prog-dot')
  const progPctEl = q<HTMLSpanElement>('prog-pct')
  const progDistEl = q<HTMLSpanElement>('prog-dist')
  const hudMsg = q<HTMLDivElement>('hud-msg')

  const abilityBox = q<HTMLDivElement>('ability-box')
  const abilityIcon = q<HTMLDivElement>('ability-icon')
  const abilityName = q<HTMLSpanElement>('ability-name')
  const abilityState = q<HTMLSpanElement>('ability-state')
  const abilityFill = q<HTMLDivElement>('ability-fill')

  const hudSpeed = q<HTMLSpanElement>('hud-speed')
  const fuelBox = q<HTMLDivElement>('fuel-box')
  const fuelPct = q<HTMLSpanElement>('fuel-pct')
  const fuelFill = q<HTMLDivElement>('fuel-fill')

  const pauseKicker = q<HTMLSpanElement>('pause-kicker')
  const pauseTime = q<HTMLSpanElement>('pause-time')
  const pausePosLabel = q<HTMLSpanElement>('pause-pos-label')
  const pausePos = q<HTMLSpanElement>('pause-pos')
  const pauseRem = q<HTMLSpanElement>('pause-rem')
  const pauseStage = q<HTMLSpanElement>('pause-stage')
  const pauseArea = q<HTMLSpanElement>('pause-area')
  const pausePct = q<HTMLSpanElement>('pause-pct')
  const pauseSpecial = q<HTMLSpanElement>('pause-special')

  const resKicker = q<HTMLSpanElement>('res-kicker')
  const resTitle = q<HTMLHeadingElement>('res-title')
  const resTime = q<HTMLSpanElement>('res-time')
  const resBest = q<HTMLSpanElement>('res-best')
  const soloBox = q<HTMLDivElement>('solo-box')
  const resGhostRow = q<HTMLDivElement>('res-ghost-row')
  const resGhost = q<HTMLSpanElement>('res-ghost')
  const resBoardRow = q<HTMLDivElement>('res-board-row')
  const resBoardLabel = q<HTMLSpanElement>('res-board-label')
  const resBoard = q<HTMLSpanElement>('res-board')

  // Dirty-checking cache to guarantee minimal DOM mutations at 60-120 FPS
  let prevMode: View['mode'] | '' = ''
  let prevMount:Mount|null=null,prevTurn=0
  const arrow=q<HTMLElement>('route-call'),pilot=q<HTMLElement>('pilot'),perk=q<HTMLElement>('perk')
  const roster={bee:btnBee,mosquito:btnMosquito,hornet:q('btn-hornet'),dragonfly:q('btn-dragonfly')}
  const perks={bee:'Block hits for 2s. Boost on less fuel.',mosquito:'Dash on a clear line. Dodge every hit.',hornet:'Rush into rivals to knock them out.',dragonfly:'Ignore gusts and save boost fuel.'}
  let prevSolo: boolean | null = null
  let prevMuted: boolean | null = null
  let prevBoosting: boolean | null = null
  let prevFuelLow: boolean | null = null
  let prevRankKey = ''
  let prevStageIndex = -1
  let prevTimeText = ''
  let prevBestKey = ''
  let prevSpeedText = ''
  let prevEnergyInt = -1
  let prevEnergyPermille = -1
  let prevProgPermille = -1
  let prevProgPct = -1
  let prevRemM = -1
  let prevCoolState = ''
  let prevCoolPermille = -1
  let prevReady: boolean | null = null
  let prevMsg = ''
  let prevBoard = ''
  let prevResultKey = ''
  let prevPauseKey = ''
  let msgPopFlip = false
  let areaPopFlip = false

  let lastTrack=-1
  const tracks=[q<HTMLButtonElement>('kebun'),q<HTMLButtonElement>('pasar')]
  return function render(s: View): void {
    if(lastTrack!==+s.market){lastTrack=+s.market;prevStageIndex=-1;tracks.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===lastTrack)))}
    const modeChanged = s.mode !== prevMode
    if (modeChanged) {
      prevMode = s.mode
      root.dataset.mode = s.mode
      if (s.mode === 'race' && document.activeElement instanceof HTMLElement) {
        document.activeElement.blur()
      }
    }

    if (s.muted !== prevMuted) {
      prevMuted = s.muted
      muteBtn.setAttribute('aria-pressed', s.muted ? 'true' : 'false')
      muteIcon.innerHTML = s.muted ? ICONS.soundOff : ICONS.soundOn
      muteLabel.textContent = s.muted ? 'Muted' : 'Audio'
    }

    if(s.turn!==prevTurn){prevTurn=s.turn;arrow.hidden=!s.turn;arrow.dataset.dir=s.turn<0?'left':'right';arrow.setAttribute('aria-label',s.turn<0?'Left bend':'Right bend')}
    if (s.mount!==prevMount) {
      prevMount=s.mount
      for(const [id,btn] of Object.entries(roster))btn.setAttribute('aria-pressed',String(id===s.mount))
      const specName=spec[s.mount].skill
      pilot.textContent=spec[s.mount].name
      perk.textContent=perks[s.mount]
      ctrlSpecial.textContent = specName
      pauseSpecial.textContent = specName
      abilityName.textContent = specName
      abilityIcon.innerHTML = s.bee ? ICONS.shield : ICONS.dash
    }

    const soloChanged = s.solo !== prevSolo
    if (soloChanged) {
      prevSolo = s.solo
      btnRoadRace.setAttribute('aria-pressed', s.solo ? 'false' : 'true')
      btnSolo.setAttribute('aria-pressed', s.solo ? 'true' : 'false')
    }

    const bestPositive = Number.isFinite(s.best) && s.best > 0
    const bestFormatted = bestPositive ? formatTime(s.best) : ''
    const bestKey = `${s.solo ? 1 : 0}|${bestFormatted}`
    if (bestKey !== prevBestKey || soloChanged) {
      prevBestKey = bestKey
      if (bestPositive) {
        homeBest.textContent = `BEST ${bestFormatted}`
        hudBest.textContent = s.solo ? `GHOST ${bestFormatted}` : `BEST ${bestFormatted}`
      } else {
        homeBest.textContent = s.solo ? 'SOLO RECORD OPEN' : ''
        hudBest.textContent = s.solo ? 'TIME TRIAL' : ''
      }
      homeModeNote.textContent = s.solo
        ? bestPositive
          ? `Personal-best ghost active (${bestFormatted})`
          : '108m solo sprint · Set a PB to spawn your ghost'
        : '8 racers · 108m to the mie ayam table'
    }

    const boardStr = s.board ? s.board.trim() : ''
    if (boardStr !== prevBoard) {
      prevBoard = boardStr
      homeBoard.textContent = boardStr
      resBoard.textContent = boardStr || 'Local time recorded'
      resBoardRow.style.display = boardStr || s.solo ? '' : 'none'
    }

    const clampedD = Math.max(0, Math.min(COURSE_LENGTH, Number.isFinite(s.d) ? s.d : 0))
    const leg=Math.floor(clampedD/700),local=stageAt(clampedD-approach)
    const stage=clampedD<approach?{index:leg+1,name:routes[+s.market][leg],short:routes[+s.market][leg]}:{...local,index:local.index+6}
    const progRatio = clamp01(clampedD / COURSE_LENGTH)
    const progPermille = Math.round(progRatio * 1000)
    const progPct = s.mode==='result'?100:Math.min(99,Math.floor(progRatio * 100))
    const remM = Math.max(0, Math.ceil((COURSE_LENGTH - clampedD)/5)/10)
    const timeText = formatTime(s.time)

    // Boosting visual state (relevant on race)
    const activeBoost = s.mode === 'race' && s.boosting
    if (activeBoost !== prevBoosting) {
      prevBoosting = activeBoost
      root.dataset.boosting = activeBoost ? 'true' : 'false'
      fuelBox.dataset.boosting = activeBoost ? 'true' : 'false'
    }

    // Active sprint HUD updates (also refresh when entering race or pause)
    if (s.mode === 'race' || (s.mode === 'pause' && modeChanged)) {
      const rankKey = s.solo ? 'SOLO' : `${Math.max(1, Math.round(s.rank))}`
      if (rankKey !== prevRankKey) {
        prevRankKey = rankKey
        if (s.solo) {
          hudRank.textContent = 'SOLO'
          hudRankOf.textContent = ''
          rankPlate.dataset.podium = '1'
        } else {
          const r = Math.max(1, Math.round(s.rank))
          hudRank.textContent = ordinal(r)
          hudRankOf.textContent = '/8'
          rankPlate.dataset.podium = r === 1 ? '1' : '0'
        }
      }

      if (stage.index !== prevStageIndex) {
        const hadPrev = prevStageIndex !== -1
        prevStageIndex = stage.index
        hudStage.textContent = `AREA ${stage.index}/${areaCount}`
        hudArea.textContent = stage.name
        areaCard.dataset.final = stage.index === areaCount ? 'true' : 'false'
        if (hadPrev && !modeChanged && s.mode === 'race') {
          areaPopFlip = !areaPopFlip
          areaCard.classList.toggle('bz-area-pop-a', areaPopFlip)
          areaCard.classList.toggle('bz-area-pop-b', !areaPopFlip)
        }
      }

      if (timeText !== prevTimeText) {
        prevTimeText = timeText
        hudTime.textContent = timeText
      }

      if (progPermille !== prevProgPermille) {
        prevProgPermille = progPermille
        const pct = progPermille / 10
        progFill.style.transform = `scaleX(${progPermille / 1000})`
        progDot.style.transform = `translate3d(${pct}%, 0, 0)`
        progTrack.setAttribute('aria-valuenow', String(Math.round(pct)))
      }

      if (progPct !== prevProgPct) {
        prevProgPct = progPct
        progPctEl.textContent = `${progPct}%`
      }

      if (remM !== prevRemM) {
        prevRemM = remM
        progDistEl.textContent = remM === 0 ? 'FINISH LINE' : `${remM}M TO FINISH`
      }

      const kmh = Math.max(0, Math.round((Number.isFinite(s.speed) ? s.speed : 0) * SPEED_TO_CMS))
      const speedText = String(kmh)
      if (speedText !== prevSpeedText) {
        prevSpeedText = speedText
        hudSpeed.textContent = speedText
      }

      const energyRatio = clamp01((Number.isFinite(s.energy) ? s.energy : 0) / 100)
      const energyInt = Math.round(energyRatio * 100)
      const energyPermille = Math.round(energyRatio * 1000)
      if (energyInt !== prevEnergyInt) {
        prevEnergyInt = energyInt
        if(navigator.maxTouchPoints)padFuel.textContent = `${energyInt}%`
        fuelPct.textContent = `${energyInt}%`
      }
      if (energyPermille !== prevEnergyPermille) {
        prevEnergyPermille = energyPermille
        fuelFill.style.transform = `scaleX(${energyPermille / 1000})`
      }
      const fuelLow = energyInt < 8
      if (fuelLow !== prevFuelLow) {
        prevFuelLow = fuelLow
        fuelBox.dataset.low = fuelLow ? 'true' : 'false'
      }

      const cd = Math.max(0, Number.isFinite(s.cooldown) ? s.cooldown : 0)
      const ready = cd <= 0.02
      if (ready !== prevReady) {
        prevReady = ready
        abilityBox.dataset.ready = ready ? 'true' : 'false'
      }
      const coolState = s.active>0?'ACTIVE':ready ? 'READY' : `${cd.toFixed(1)}s`
      if (coolState !== prevCoolState) {
        prevCoolState = coolState
        if(navigator.maxTouchPoints)padCd.textContent = coolState
        abilityState.textContent = coolState
      }
      const chargeRatio = ready ? 1 : clamp01(1 - cd / spec[s.mount].cd)
      const coolPermille = Math.round(chargeRatio * 1000)
      if (coolPermille !== prevCoolPermille) {
        prevCoolPermille = coolPermille
        abilityFill.style.transform = `scaleX(${coolPermille / 1000})`
      }

      const msg = s.message ? s.message.trim() : ''
      if (msg !== prevMsg) {
        prevMsg = msg
        if (!msg) {
          hudMsg.dataset.visible = 'false'
          hudMsg.textContent = ''
          hudMsg.classList.remove('bz-pop-a', 'bz-pop-b')
        } else {
          hudMsg.textContent = msg
          hudMsg.dataset.kind = classifyMessage(msg)
          hudMsg.dataset.visible = 'true'
          msgPopFlip = !msgPopFlip
          hudMsg.classList.toggle('bz-pop-a', msgPopFlip)
          hudMsg.classList.toggle('bz-pop-b', !msgPopFlip)
        }
      }
    } else if (prevMsg !== '') {
      prevMsg = ''
      hudMsg.dataset.visible = 'false'
      hudMsg.textContent = ''
      hudMsg.classList.remove('bz-pop-a', 'bz-pop-b')
    }

    // Pause card telemetry
    if (s.mode === 'pause') {
      const mount = spec[s.mount].name
      const modeName = s.solo ? 'Solo Sprint' : 'Road Race'
      const coveredM = Math.floor(clampedD/5)/10
      const posVal = s.solo ? `${coveredM}m` : `${ordinal(s.rank)}/8`
      const pauseKey = `${modeName}|${mount}|${timeText}|${posVal}|${remM}|${stage.index}|${progPct}`
      if (pauseKey !== prevPauseKey) {
        prevPauseKey = pauseKey
        pauseKicker.textContent = `${modeName} · ${mount}`
        pauseTime.textContent = timeText
        pausePosLabel.textContent = s.solo ? 'Distance' : 'Position'
        pausePos.textContent = posVal
        pauseRem.textContent = `${remM}m`
        pauseStage.textContent = `AREA ${stage.index}/${areaCount}`
        pauseArea.textContent = stage.name
        pausePct.textContent = `${progPct}%`
      }
    }

    // Result screen telemetry
    if (s.mode === 'result') {
      const mount = spec[s.mount].name
      const isNewBest = bestPositive && Number.isFinite(s.time) && s.time > 0 && Math.abs(s.time - s.best) < 0.015
      const resultKey = `${s.solo ? 1 : 0}|${s.mount}|${Math.round(s.rank)}|${timeText}|${bestFormatted}|${isNewBest ? 1 : 0}|${boardStr}`
      if (resultKey !== prevResultKey) {
        prevResultKey = resultKey
        resTime.textContent = timeText
        resBest.textContent = bestPositive ? bestFormatted : '--:--.--'

        if (s.solo) {
          resKicker.textContent = `${s.market?'Pasar Senja':'Kebun Rush'} · Solo · ${mount}`
          resTitle.textContent = isNewBest ? 'NEW PERSONAL BEST' : 'SPRINT COMPLETE'
          resTitle.dataset.accent = isNewBest ? 'ochre' : 'vermilion'
          soloBox.dataset.visible = 'true'
          resGhostRow.style.display = ''
          resBoardRow.style.borderTop = ''
          resBoardRow.style.paddingTop = ''
          resBoardLabel.textContent = 'Solo Leaderboard'
          if (isNewBest) {
            resGhost.textContent = `New best ${bestFormatted} saved. Your next solo sprint races this ghost.`
          } else if (bestPositive) {
            const delta = Math.max(0, s.time - s.best)
            resGhost.textContent = `Ghost target ${bestFormatted} (+${delta.toFixed(2)}s). Chase your personal-best ghost again.`
          } else {
            resGhost.textContent = 'Run logged. Start another solo sprint to chase your ghost.'
          }
          resBoard.textContent = boardStr || 'Local session · no remote board entries yet'
          resBoardRow.style.display = ''
        } else {
          const r = Math.max(1, Math.round(s.rank))
          resKicker.textContent = `${s.market?'Pasar Senja':'Kebun Rush'} · Race · ${mount}`
          resTitle.textContent = `${ordinal(r)} PLACE`
          resTitle.dataset.accent = r <= 3 ? 'ochre' : 'vermilion'
          soloBox.dataset.visible = boardStr ? 'true' : 'false'
          resGhostRow.style.display = 'none'
          if (boardStr) {
            resBoardLabel.textContent = 'Leaderboard'
            resBoardRow.style.borderTop = '0'
            resBoardRow.style.paddingTop = '0'
            resBoard.textContent = boardStr
            resBoardRow.style.display = ''
          }
        }
      }
    }
  }
}
import './touch.css'
