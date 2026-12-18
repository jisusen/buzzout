export const mounts=['mosquito','bee','hornet','dragonfly'] as const
export type Mount=typeof mounts[number]
export const spec={
 mosquito:{name:'Aedes aegypti',skill:'Needle Dash',turn:14,span:.90,duration:.72,cd:7,cruise:33},
 bee:{name:'Bumble Bee',skill:'Honey Shield',turn:12.8,span:.92,duration:2,cd:6.4,cruise:33.2},
 hornet:{name:'Hornet',skill:'Sting Rush',turn:12,span:.97,duration:1.15,cd:7.4,cruise:33.35},
 dragonfly:{name:'Capung',skill:'Wind Glide',turn:16,span:1.05,duration:1.8,cd:7,cruise:32.85}
}
export const grid:Mount[]=['mosquito','bee','hornet','dragonfly','mosquito','dragonfly','bee','hornet']
type Input = { x: number; y: number; brake: boolean; boost: boolean; special: boolean; bash: number }
export type Hazard = { d: number; x: number; y: number; w: number; h: number; kind: 'cloth' | 'hand' | 'bird' | 'fan' | 'paw' | 'tongue' | 'drop' | 'ice' | 'spray' | 'swing' }
export const distance = 1200
export const approach = 4200
export const courseLength=approach+distance
export function passage(market:boolean):Hazard[]{
 const items:Hazard[]=[]
 const pattern=market?['swing','spray','bird','swing','paw','spray','swing','bird'] as const:['paw','bird','spray','swing','bird','swing','spray'] as const
 for(let j=0,d=-approach+(market?85:104);d< -55;j++,d+=market?[64,86,58,74,96][j%5]:[84,65,96,72][j%4]){
  const kind=pattern[j%pattern.length],side=Math.sin(j*17+(market?2:0))>0?1:-1
  if(kind==='paw')items.push({kind,d,x:side*1.55,y:-.5,w:2.1,h:1.42})
  if(kind==='spray')items.push({kind,d,x:side*2.35,y:j%3===0?1.15:-.85,w:3.6,h:1.9})
  if(kind==='bird')items.push({kind,d,x:0,y:1.6*Math.sin(j),w:2,h:.95})
  if(kind==='swing')items.push({kind,d,x:side*.85,y:j%3?1.4:-.85,w:1.95,h:2.1})
 }
 return items
}
export const extra:Hazard[]=[{kind:'spray',d:243,x:-2.35,y:.7,w:3.6,h:1.9},{kind:'paw',d:594,x:-1.55,y:-.5,w:2.1,h:1.42},{kind:'spray',d:851,x:2.35,y:-.85,w:3.6,h:1.9}]
export function widthAt(d:number){return 6-3.05*clamp((d-1125)/31,0,1)}
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi))

export const hazards: (Hazard & {kind:"cloth"|"bird"|"hand"|"fan"})[] = [
  { d: 66, x: -1.8, y: 1.3, w: 3.7, h: 1.7, kind: 'cloth' },
  { d: 127, x: 2.1, y: 0, w: 2, h: 1.45, kind: 'hand' },
  { d: 205, x: 0, y: 0.9, w: 2, h: 0.85, kind: 'bird' },
  { d: 270, x: -3.6, y: -1.6, w: 2.5, h: 1.6, kind: 'fan' },
  { d: 352, x: 1, y: -1.3, w: 1.9, h: 1.9, kind: 'fan' },
  { d: 460, x: -2.6, y: -0.8, w: 2.2, h: 1.65, kind: 'hand' },
  { d: 517, x: 3.9, y: -1.4, w: 2.3, h: 2.3, kind: 'fan' },
  { d: 635, x: 2.8, y: 1.1, w: 3.4, h: 2, kind: 'cloth' },
  { d: 708, x: 2, y: -1, w: 2.2, h: 1.6, kind: 'hand' },
  { d: 785, x: 0, y: -0.6, w: 2.1, h: 0.95, kind: 'bird' },
  { d: 902, x: 0, y: -1.8, w: 2.2, h: 1, kind: 'bird' },
  { d: 1008, x: -3.4, y: 1.2, w: 2.8, h: 2, kind: 'cloth' },
  { d: 1090, x: -3.9, y: -1.5, w: 2.3, h: 2.3, kind: 'fan' },
  { d: 1142, x: 2, y: 0, w: 2.2, h: 1.7, kind: 'hand' },
]

export function hazardAt(h: Hazard, time: number): { x: number; y: number } {
  const phase = time * 1.65 + h.d
  if(h.kind==='swing')return {x:h.x+3.45*Math.sin(phase),y:h.y+.58*Math.sin(phase)**2}
  if (h.kind === 'bird') return { x: h.x + 4.4 * Math.sin(phase), y: h.y + 0.7 * Math.cos(2 * phase) }
  if (h.kind === 'hand') {
    const reach = Math.cos(phase)
    return { x: h.x - Math.sign(h.x) * 2.3 * reach, y: h.y + 1.2 * (1 - reach) }
  }
  return { x: h.x, y: h.y }
}

const encounters: Hazard[] = [...hazards,...extra,
 {d:395,x:2,y:-.5,w:2,h:1.35,kind:'paw'},
 {d:962,x:-2,y:1,w:1.6,h:1.2,kind:'tongue'},
 {d:672,x:5.6,y:0,w:1.2,h:3.5,kind:'drop'},
 {d:1163,x:1.9,y:.2,w:1.15,h:2.6,kind:'ice'}
].sort((a,b)=>a.d-b.d) as Hazard[]
const warnings:Partial<Record<Hazard['kind'],string>>={spray:'Bug spray!',swing:'Swing ahead!',hand:'Swat ahead!',bird:'Bird ahead!',paw:'Watch the paw!',tongue:'Gecko!',drop:'Drip · right',ice:'Ice · right'}
const pulse=(d:number,at:number,w:number)=>Math.max(0,1-Math.abs(d-at)/w)
export function current(d:number,x:number,t=0){
 let side=0,lift=0,tail=0
 for(const h of hazards){
  if(h.kind==='fan'){
   const dx=x-h.x,stream=pulse(d,h.d+5,16)*pulse(Math.abs(dx),h.w+.95,2.1)
   side+=Math.sign(dx)*stream*3;tail+=stream*11;lift+=stream*2.3*Math.sin(t*16+dx)
  }else if(h.kind==='cloth')side-=Math.sign(h.x)*pulse(d,h.d+3,12)*(2.7+1.7*Math.sin(t*12))
 }
 side+=pulse(d,334,10)*3.6-pulse(d,559,11)*3+ pulse(d,1160,15)*2.7
 lift+=pulse(d,1170,17)*(4.6+1.4*Math.cos(t*6))-pulse(d,672,8)*Math.max(0,x)*.9
 return {side,lift,tail}
}
function spawn(i:number,mount:Mount){
  const bee=mount==='bee'
  return {
    d: i * 2.5, x: [0, -2, 2, 0, 4, -4, 2, -2][i], y: i ? Math.sin(i * 2) : 0,
    bank: 0, speed: 24, energy: 60, boosting: false, crash: 0, strikeY:0, strikeSide:1, bee,mount,turn:spec[mount].turn,
    vx: 0, vy: 0, ability: 0, cooldown: 0, bash: 0, bashCooldown: 0, draft: false, finishTime: Infinity,
  }
}
type Racer = ReturnType<typeof spawn>

function crash(r: Racer) {
  r.ability=0
  r.strikeY = r.y
  r.strikeSide = r.x > 0 ? -1 : 1
  r.vy = -9
  r.crash = 0.62
  r.speed = 12
  r.boosting = false
  r.bash = 0
}

export class Race {
  racers: Racer[]
  time = 0
  finished = false
  rank: number
  events: string[] = []
  private finish = distance
  victim = -1
  private specialHeld = false
  private draftNotice = 0

  readonly obstacles:Hazard[]
  graze=0
  constructor(choice: boolean|Mount, solo: boolean,market?:boolean) {
    const selected=typeof choice==='string'?choice:choice?'bee':'mosquito'
    this.obstacles=market===undefined?encounters:[...passage(market),...encounters]
    this.rank = solo ? 1 : 8

    this.racers = Array.from({ length: this.rank }, (_, i) => spawn(i,i?grid[i]:selected))
    if(market!==undefined)for(const r of this.racers)r.d-=approach
  }

  step(dt: number, input: Input) {
    if (this.finished || dt <= 0) return
    this.time += dt
    const p = this.racers[0]
    this.victim = -1;this.graze=0
    if (!p.crash && input.special && !this.specialHeld && !p.cooldown) {
      p.ability=spec[p.mount].duration
      p.cooldown=spec[p.mount].cd
      this.events.push(spec[p.mount].skill)
    }
    this.specialHeld = input.special
    if (!p.crash && input.bash && !p.bashCooldown) {
      p.bash = Math.sign(input.bash) * 0.17
      p.bashCooldown = 0.6
      this.events.push('Bash')
    }
    this.draftNotice = Math.max(0, this.draftNotice - dt)
    p.draft = !p.crash && this.racers.some(r => !r.crash && r.d < this.finish && r.d > p.d + 0.8 && r.d < p.d + 13 &&
      Math.abs(r.x - p.x) < 1.55 && Math.abs(r.y - p.y) < 1.15)
    if (p.draft && !this.draftNotice) {
      this.events.push('Slipstream')
      this.draftNotice = 3
    }
    for (let i = 0; i < this.racers.length; i++) {
      const r = this.racers[i]
      if (r.finishTime < Infinity) {
        r.boosting = false
        r.speed = 32
        r.d += r.speed * dt
        r.bank *= Math.exp(-dt * 6)
        continue
      }
      const controls = i ? this.pilot(r, i) : input
      if(i&&!r.cooldown&&!r.crash&&this.time>i*.69){
        const next=this.obstacles.find(h=>h.d>r.d)
        const gap=next?next.d-r.d:Infinity
        if(r.bee?gap<29:r.mount==='hornet'?Math.abs(r.d-p.d)<9||gap>44:r.mount==='dragonfly'?gap<38:gap>33){
          r.ability=spec[r.mount].duration;r.cooldown=spec[r.mount].cd+2+i*.23
        }
      }
      this.fly(r, controls, dt, i)
      if (i && !r.crash && !p.crash && Math.abs(p.d - r.d) < 2.4 && Math.abs(p.y - r.y) < 1.35) {
        const dx = r.x - p.x
        const side = dx * Math.sign(p.bash)
        const clip = Math.abs(dx)<1.38 && Math.abs(p.y-r.y)<.92 && Math.abs(p.d-r.d)<1.45 && (p.boosting || p.vx*Math.sign(dx)>5)
        const sting=p.mount==='hornet'&&p.ability>0&&Math.abs(dx)<2.55
        if(r.bee&&r.ability>0)continue
        if(r.mount==='hornet'&&r.ability>0&&!p.ability&&Math.abs(dx)<1.12&&!p.bash){
          p.vx=-Math.sign(dx||1)*13;p.speed*=.82;r.ability=0;this.events.push('Stung!');continue
        }
        if (sting || clip || (p.bash && side > -0.3 && side < (p.bee ? 2.35 : 1.85)) || (p.bee && p.ability && Math.abs(dx) < 1.4)) {
          this.victim=i
          crash(r)
          r.vx = 15 * Math.sign(dx || p.bash || 1)
          p.energy = Math.min(100, p.energy + 25)
          this.events.push('Takedown')
        } else if (Math.abs(dx) < 0.85 && Math.abs(p.y - r.y) < 0.7 && Math.abs(p.d - r.d) < 1) {
          r.vx += Math.sign(dx || 1) * 3
          p.vx -= Math.sign(dx || 1) * 1.5
        }
      }
    }
    this.rank = 1
    for (const r of this.racers) {
      if (r.finishTime < p.finishTime || (p.finishTime === Infinity && r.d > p.d)) this.rank++
    }
    if (p.d >= this.finish) {
      this.finished = true
      this.time = p.finishTime
      p.d = this.finish
      this.events.push('Finish')

    }
  }

  private pilot(r: Racer, i: number): Input {
    const phase = this.time * 0.8 + i * 2.4
    let x = 3.9 * Math.sin(phase)
    let y = 1.9 * Math.cos(phase * 1.3)
    const d = r.d
    const h = this.obstacles.find(h => h.d > d && h.d - d < 14 + i * 2)
    if (h) {
      const pos = hazardAt(h, this.time + (h.d - d) / r.speed)
      if (Math.abs(x - pos.x) < h.w + 0.7 && Math.abs(y - pos.y) < h.h + 0.6) {
        if (h.kind === 'cloth') y = -2.1
        else x = pos.x + (pos.x > 0 ? -1 : 1) * (h.w + 0.9)
      }
    }
    return { x: clamp((x - r.x) * 0.65, -1, 1), y: clamp((y - r.y) * 0.8, -1, 1),
      brake: false, boost: r.energy > 15 && Math.sin(phase * 1.4) > 0.88, special: false, bash: 0 }
  }

  private fly(r: Racer, input: Input, dt: number, i: number) {
    const stunned = r.crash > 0
    const dash = (r.mount==='mosquito'||r.mount==='hornet')&&r.ability>0
    const glide=r.mount==='dragonfly'&&r.ability>0
    const brake = input.brake && !dash
    const turn = r.turn * (brake ? 1.1 : 1)
    const x = stunned ? -r.x * 0.15 : r.bash ? 1.7 * Math.sign(r.bash) : input.x
    const y = input.y
    const response = 1 - Math.exp(-(r.bee ? 18 : 22) * dt)
    const air=current(r.d,r.x,this.time), susceptibility=stunned||glide||r.bee&&r.ability?0:r.bee?.58:1
    // Brake into the boundary instead of dropping full climb speed in one tick.
    const width=widthAt(r.d)
    const edge=(v:number,room:number)=>Math.sign(v)*Math.min(Math.abs(v),Math.max(0,room)*13)
    const dx=edge(x*turn,width-Math.sign(x)*r.x),dy=edge(y*turn*.88,3-Math.sign(y)*r.y)
    r.vx += (dx + air.side*susceptibility - r.vx) * response
    if (stunned) {
      const t=.62-r.crash
      const lift=clamp((t-.21)/.39,0,1)
      const low=Math.max(-3,r.strikeY-1.56)
      const target=low+(r.strikeY*.28-low)*lift*lift*(3-2*lift)
      r.vy=t<.21 ? Math.max(-10,(low-r.y)*13) : (target-r.y)*19
    } else r.vy += (dy + air.lift*susceptibility - r.vy) * response
    r.x = clamp(r.x + r.vx * dt, -width, width)
    r.y = clamp(r.y + r.vy * dt, -3, 3)
    if (Math.abs(r.x) === width) r.vx = 0
    if (Math.abs(r.y) === 3) r.vy = 0
    r.bank += (clamp(-r.vx/turn * 0.82,-1.15,1.15)-r.bank)*(1-Math.exp(-19*dt))

    const burn = !stunned && !brake && !dash && input.boost && r.energy >= (r.boosting ? 0.5 : 8)
    r.boosting = dash || burn
    const skimming = r.y < -2.15 && r.y > -2.85 && Math.abs(r.x)<5.7
    const gain = (r.draft ? 16 : 0) + (skimming ? 6 : 0)
    if (!stunned) r.energy = clamp(r.energy + (gain - (burn ? r.bee?22:glide?11:27 : 0)) * dt, 0, 100)
    const gap = this.racers[0].d - r.d
    const cruise = i ? 28.5 + i * 0.85 + clamp(gap * 0.055, -3, 4) : spec[r.mount].cruise
    const target = stunned ? 15 : brake ? 24 : dash ? (r.mount==='hornet'?41:45) : Math.min(45,(burn ? 43 : cruise + (r.draft ? 2 : 0))+air.tail+(glide?2:0))
    r.speed += (target - r.speed) * (1 - Math.exp(-dt * (r.boosting ? 8 : 3.6)))
    const start = r.d
    const travel = r.speed * dt
    r.d += travel
    if (r.d >= this.finish) r.finishTime = this.time - (r.d - this.finish) / r.speed
    for (const h of this.obstacles) {
      if(h.d>start+travel+41)break
      const ahead = h.d - start
      if (!i && warnings[h.kind] && ahead > 40 && ahead <= 40 + travel) {
        this.events.push(h.kind==='spray'?(h.x<0?'Spray · go right!':'Spray · go left!'):warnings[h.kind]!)
      }
      if (ahead <= 0 || ahead > travel || stunned) continue
      const pos = hazardAt(h, this.time)
      const dx = r.x - pos.x, dy = r.y - pos.y
      const clearance = Math.max(Math.abs(dx) - h.w, Math.abs(dy) - h.h)
      if (clearance > 0 && clearance < spec[r.mount].span+.2) {
        r.energy = Math.min(100, r.energy + 20)
        if(!i)this.graze=clamp(-dx/1.6,-1,1)
        if (!i) this.events.push(h.kind==='hand'||h.kind==='paw'||h.kind==='tongue'?'Perfect dodge!':'Near miss')
      } else if (clearance <= 0 && !(r.bee&&r.ability) && !(glide&&clearance>-.45)) {
        if (h.kind === 'cloth' || clearance > -0.38 || brake) {
          r.speed *= 0.73
          if (Math.abs(dx) - h.w > Math.abs(dy) - h.h) r.vx = 12 * Math.sign(dx || 1)
          else r.vy = 10 * Math.sign(dy || -1)
          if (!i) this.events.push('Bounce')
        } else {
          crash(r)
          if (!i) this.events.push('Crash')
        }
      }
    }
    r.crash = Math.max(0, r.crash - dt)
    r.ability = Math.max(0, r.ability - dt)
    r.cooldown = Math.max(0, r.cooldown - dt)
    r.bash = Math.sign(r.bash) * Math.max(0, Math.abs(r.bash) - dt)
    r.bashCooldown = Math.max(0, r.bashCooldown - dt)
  }
}