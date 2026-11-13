// Goon chatter: pools, per-goon "speaks once", per-pool 4s cooldown, max 2 bubbles, no repeat in a row
const POOLS = {
  spot: ['Arre, yeh toh wapas aa gaya!', 'Boss ne kaha tha yeh retire ho gaya!', 'Uncle, ghar jao!', 'Isse rokna padega!', 'Bhaago... nahi, ladho!',
    'Yeh suit waala kaun hai?', 'Pakdo isse!', 'Aaj toh gaya tu!', 'Itni umar mein bhi?!', 'Seth ko khabar karo!'],
  attack: ['Le pakad!', 'Yeh le!', 'Bachke dikha!', 'Catch!', 'Spanner special!', 'Aaja, aaja!'],
  hit: ['Aiyyo!', 'Bas ek aur mat maarna!', 'Itna zor?!', 'Mummy!', 'Yeh dard hai ya DHISH?'],
  defeat: ['Maaf karo!', 'Main toh bas driver tha!', 'Galti ho gayi!', 'Seth paisa nahi deta itna!', 'Mera kya kasoor?',
    'Kal se naukri chhod dunga!', 'Ouchh!', 'Retire hi theek tha mera!'],
  heroHit: ['Haha! Thak gaye?', 'Ab bolo!', 'Seth khush hoga!', 'Ek aur!'],
};
const LEVEL_SPOT = {
  dock: ['Maal jahaaz pe chadhao!', 'Paani mein phenko isse!'],
  train: ['Agla station tera last hai!', 'Ticket hai tere paas?', 'Wire dekh, uncle!'],
  mill: ['Upar mat aana!', 'Sidhi kaat do!', 'Bhaap mein pakao isse!'],
};
const CHANCE = { spot: 0.5, attack: 0.35, hit: 1, defeat: 0.5, heroHit: 1 };

export function pickLine(list, last) {
  const opts = list.length > 1 ? list.filter((l) => l !== last) : list;
  return opts[Math.floor(Math.random() * opts.length)];
}

export class Chatter {
  constructor(scene) { this.s = scene; this.cool = {}; this.last = {}; this.first = true; }

  speak(e, pool) {
    const s = this.s;
    if (!e || e.spoke || s.demo || s.cleared) return;
    const now = s.time0;
    if ((this.cool[pool] ?? -99) > now - 4) return;
    if (s.says.filter((b) => b.goon).length >= 2) return;
    if (!(pool === 'spot' && this.first) && Math.random() > CHANCE[pool]) return;
    const list = pool === 'spot' ? [...POOLS.spot, ...(LEVEL_SPOT[s.L.kind] || [])] : POOLS[pool];
    const line = pickLine(list, this.last[pool]);
    this.last[pool] = line; this.cool[pool] = now; e.spoke = true;
    if (pool === 'spot') this.first = false;
    const follow = e.dead ? { x: e.x, y: e.y } : e;
    const b = s.say(e.x, e.y - 70, line, 1.5, '#F3E6C8', false, follow);
    b.goon = true;
  }

  // Goons count as "spotted" the first time they are fully on screen
  update() {
    const cam = this.s.cameras.main;
    this.s.enemies.forEach((e) => {
      if (e.seen || e.dead) return;
      const on = e.x > cam.scrollX + 10 && e.x < cam.scrollX + 470 && e.y > cam.scrollY + 40 && e.y < cam.scrollY + 270;
      if (on && (e.type === 'goon' || e.st === 'up')) { e.seen = true; this.speak(e, 'spot'); }
    });
  }
}
