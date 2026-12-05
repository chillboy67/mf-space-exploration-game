// The world: the ship, the six sites, the rover, the cargo hold, the clock
// and the discovery log. Pure state plus one fixed step — the renderer only
// paints what is here, and the screenshots stage scenes through this API.
import {
  STEP, WORLD_SIZE, STAR, SHIP_THRUST, SHIP_MAX_SPEED, SHIP_DRAG,
  FUEL_MAX, FUEL_BURN, HULL_MAX, SCAN_RANGE, SCAN_COST, SCAN_COOLDOWN,
  SCAN_REVEAL_TIME, FLARE_PERIOD, FLARE_WARN, XENO_TO_WIN,
  REFUEL_PRICE, REFUEL_AMOUNT, PRICES, SITES, RESOURCE_LABELS,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_DISCOVERY = 1;
export const EVENT_DAMAGE = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_FLARE = 16;

export function createWorld(random) {
  const state = freshState();

  function freshState() {
    const asteroids = [];
    for (let i = 0; i < 14; i += 1) {
      const angle = random.next() * Math.PI * 2;
      const dist = random.range(40, 220);
      asteroids.push({
        x: 760 + Math.cos(angle) * dist,
        y: 3220 + Math.sin(angle) * dist,
        radius: random.range(12, 26),
        vx: random.range(-8, 8),
        vy: random.range(-8, 8),
        mined: false,
        spin: random.range(-0.4, 0.4),
        angle: random.next() * Math.PI * 2,
      });
    }
    return {
      time: 0,
      missionMinutes: 6 * 60,
      mode: 'space', // 'space' | 'surface'
      over: false,
      won: false,
      overReason: '',
      ship: { x: 2100, y: 1320, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
      fuel: FUEL_MAX,
      hull: HULL_MAX,
      credits: 120,
      cargo: { titanium: 0, ice: 0, helium: 0, xeno: 0 },
      science: 0,
      score: 0,
      sites: SITES.map((s) => ({ ...s, surveyed: false, revealed: s.id === 'haven', scannedAt: -999 })),
      asteroids,
      rover: null,
      navTarget: null,
      selectedSite: null,
      scanPulse: null,
      scanCooldown: 0,
      scanLevel: 1,
      flareTimer: FLARE_PERIOD,
      flareWarn: 0,
      flareActive: 0,
      invulnerable: 0,
      log: [],
      toast: '',
      toastTimer: 0,
      particles: [],
      drilled: 0,
      mined: 0,
    };
  }

  function clockText() {
    const total = state.missionMinutes;
    const sol = 1 + Math.floor(total / 1440);
    const mins = Math.floor(total % 1440);
    const hh = String(Math.floor(mins / 60)).padStart(2, '0');
    const mm = String(mins % 60).padStart(2, '0');
    return `SOL ${sol} · ${hh}:${mm}`;
  }

  function addLog(text, kind = '') {
    state.log.unshift({ time: clockText(), text, kind });
    if (state.log.length > 40) state.log.length = 40;
  }

  function toast(text, seconds = 3) {
    state.toast = text;
    state.toastTimer = seconds;
  }

  function siteById(id) {
    return state.sites.find((s) => s.id === id);
  }

  function nearestSite(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const site of state.sites) {
      const d = Math.hypot(site.x - x, site.y - y) - site.radius;
      if (d < bestD) {
        bestD = d;
        best = site;
      }
    }
    return best;
  }

  function spawnParticles(x, y, count, color, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random.next() * Math.PI * 2;
      const v = random.range(speed * 0.3, speed);
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: random.range(0.4, 0.9), color });
    }
    if (state.particles.length > 300) state.particles.splice(0, state.particles.length - 300);
  }

  function damageShip(amount, cause) {
    if (state.invulnerable > 0 || state.over) return EVENT_NONE;
    state.hull = Math.max(0, state.hull - amount);
    state.invulnerable = 1.2;
    spawnParticles(state.ship.x, state.ship.y, 14, '#ff6b6b', 160);
    addLog(`Hull hit — ${cause}. Hull ${Math.round(state.hull)}.`, 'warn');
    if (state.hull <= 0) {
      state.over = true;
      state.overReason = cause;
      return EVENT_DAMAGE | EVENT_OVER;
    }
    return EVENT_DAMAGE;
  }

  function surveySite(site) {
    if (site.surveyed) return EVENT_NONE;
    site.surveyed = true;
    state.science += 5;
    state.score += 50;
    const surveyed = state.sites.filter((s) => s.surveyed).length;
    addLog(`Surveyed ${site.name}. ${site.blurb}`, 'find');
    toast(`✦ DISCOVERY — ${site.name} surveyed! +5 Science`, 3.5);
    spawnParticles(site.x, site.y, 24, '#ffd479', 120);
    let events = EVENT_DISCOVERY;
    if (surveyed === 3 && state.scanLevel === 1) {
      state.scanLevel = 2;
      addLog('Scanner upgraded — DEEP SCAN online. Aurora Prime can now be surveyed.', 'find');
      toast('⬡ Scanner upgraded: DEEP SCAN online — Aurora Prime is open', 4);
    }
    if (site.id === 'aurora') {
      state.science += 10;
      addLog('Aurora Prime: the ring is a star-chart. An extinct crew mapped the whole galaxy here. +10 Science.', 'find');
    }
    checkWin();
    return events;
  }

  function checkWin() {
    if (state.over || state.won) return;
    const surveyed = state.sites.filter((s) => s.surveyed).length;
    const haven = siteById('haven');
    const home = Math.hypot(state.ship.x - haven.x, state.ship.y - haven.y) < 220;
    if (surveyed === state.sites.length && state.cargo.xeno >= XENO_TO_WIN && home) {
      state.won = true;
      state.over = true;
      state.score += 500;
      addLog('GRAND SURVEY COMPLETE — all six sites charted, Xenocrystals delivered to Haven.', 'find');
    }
  }

  function scan() {
    if (state.scanCooldown > 0 || state.fuel < SCAN_COST || state.over) return EVENT_NONE;
    state.fuel -= SCAN_COST;
    state.scanCooldown = SCAN_COOLDOWN;
    state.scanPulse = { x: state.ship.x, y: state.ship.y, radius: 0, max: SCAN_RANGE };
    let events = EVENT_NONE;
    for (const site of state.sites) {
      const d = Math.hypot(site.x - state.ship.x, site.y - state.ship.y);
      if (d < SCAN_RANGE) {
        site.revealed = true;
        site.scannedAt = state.time;
        if (d < 520) {
          if (site.needsDeepScan && state.scanLevel < 2) {
            addLog(`Scan of ${site.name}: signal scrambled — needs DEEP SCAN (survey 3 sites first).`, 'warn');
            toast('⚠ Aurora Prime needs DEEP SCAN — survey 3 sites first', 3.5);
          } else {
            events |= surveySite(site);
          }
        } else if (!site.surveyed) {
          addLog(`Scan: ${site.name} detected ${Math.round(d)} km out — ${site.blurb}`);
        }
      }
    }
    if (events === EVENT_NONE) addLog('Scan pulse sent. Nothing new in range — fly closer to a world.');
    return events;
  }

  function landRover() {
    const site = nearestSite(state.ship.x, state.ship.y, 90);
    if (!site || !site.surface || state.mode !== 'space') return EVENT_NONE;
    if (Math.hypot(state.ship.vx, state.ship.vy) > 150) {
      toast('⚠ Too fast to land — slow down first', 2.5);
      return EVENT_NONE;
    }
    const nodes = [];
    for (let i = 0; i < 6; i += 1) {
      nodes.push({
        x: 140 + i * 170 + random.range(-40, 40),
        y: 0,
        amount: random.int(2, 4),
        drilled: 0,
        done: false,
      });
    }
    state.rover = {
      siteId: site.id,
      surface: site.surface,
      resource: site.resource,
      x: 640,
      vx: 0,
      nodes,
      drillProgress: 0,
      drillTarget: -1,
      terrainSeed: random.int(1, 99999),
    };
    state.mode = 'surface';
    addLog(`Landed the rover on ${site.name}. Drill the glowing nodes.`);
    toast(`⬇ Rover down on ${site.name} — drive with A / D, hold Space to drill`, 4);
    return EVENT_NONE;
  }

  function launchShip() {
    if (state.mode !== 'surface' || !state.rover) return EVENT_NONE;
    const site = siteById(state.rover.siteId);
    state.ship.x = site.x;
    state.ship.y = site.y - site.radius - 90;
    state.ship.vx = 0;
    state.ship.vy = -40;
    state.mode = 'space';
    state.rover = null;
    addLog(`Rover recovered. Wayfarer back in orbit over ${site.name}.`);
    return EVENT_NONE;
  }

  function refuel() {
    const haven = siteById('haven');
    const d = Math.hypot(state.ship.x - haven.x, state.ship.y - haven.y);
    if (d > 220 || state.mode !== 'space') return EVENT_NONE;
    if (state.fuel >= FUEL_MAX) {
      toast('Fuel tanks already full', 2);
      return EVENT_NONE;
    }
    if (state.credits < REFUEL_PRICE) {
      toast('⚠ Not enough credits to refuel — sell cargo with B', 3);
      return EVENT_NONE;
    }
    state.credits -= REFUEL_PRICE;
    state.fuel = Math.min(FUEL_MAX, state.fuel + REFUEL_AMOUNT);
    addLog(`Refuelled at Haven Station (+${REFUEL_AMOUNT} fuel, −◈${REFUEL_PRICE}).`);
    toast(`⛽ Refuelled +${REFUEL_AMOUNT} — fuel ${Math.round(state.fuel)}`, 2.5);
    return EVENT_NONE;
  }

  function sellCargo() {
    const haven = siteById('haven');
    const d = Math.hypot(state.ship.x - haven.x, state.ship.y - haven.y);
    if (d > 220 || state.mode !== 'space') return EVENT_NONE;
    let earned = 0;
    let units = 0;
    for (const key of Object.keys(state.cargo)) {
      earned += state.cargo[key] * PRICES[key];
      units += state.cargo[key];
      state.cargo[key] = 0;
    }
    if (units === 0) {
      toast('Cargo hold is empty — nothing to sell', 2);
      return EVENT_NONE;
    }
    state.credits += earned;
    state.score += earned;
    addLog(`Sold ${units} units of cargo at Haven for ◈${earned}.`);
    toast(`◈ Sold cargo for ◈${earned} credits`, 3);
    return EVENT_NONE;
  }

  function mineAsteroid() {
    if (state.mode !== 'space') return EVENT_NONE;
    for (const rock of state.asteroids) {
      if (rock.mined) continue;
      const d = Math.hypot(rock.x - state.ship.x, rock.y - state.ship.y);
      if (d < rock.radius + 46) {
        rock.mined = true;
        state.cargo.helium += 2;
        state.mined += 1;
        state.score += 15;
        spawnParticles(rock.x, rock.y, 16, '#ffe066', 130);
        addLog('Mined an asteroid — +2 Helium-3 to the hold.');
        toast('☢ +2 Helium-3 mined', 2);
        return EVENT_NONE;
      }
    }
    return EVENT_NONE;
  }

  function stepSpace(dt, input, actions) {
    const ship = state.ship;
    const dir = input.direction();
    let thrusting = false;
    if ((dir.x !== 0 || dir.y !== 0) && state.fuel > 0) {
      ship.vx += dir.x * SHIP_THRUST * dt;
      ship.vy += dir.y * SHIP_THRUST * dt;
      state.fuel = Math.max(0, state.fuel - FUEL_BURN * dt);
      thrusting = true;
      ship.angle = Math.atan2(dir.y, dir.x);
      state.navTarget = null;
    } else if (state.navTarget) {
      const dx = state.navTarget.x - ship.x;
      const dy = state.navTarget.y - ship.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 30) {
        state.navTarget = null;
      } else if (state.fuel > 0) {
        const speed = Math.hypot(ship.vx, ship.vy);
        const want = Math.min(240, dist * 0.6);
        const ax = (dx / dist) * (want - speed * 0.4);
        const ay = (dy / dist) * (want - speed * 0.4);
        ship.vx += ax * dt * 1.6;
        ship.vy += ay * dt * 1.6;
        state.fuel = Math.max(0, state.fuel - FUEL_BURN * 0.55 * dt);
        thrusting = true;
        ship.angle = Math.atan2(ship.vy, ship.vx);
      }
    }
    ship.thrusting = thrusting;
    const drag = Math.max(0, 1 - SHIP_DRAG * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP_MAX_SPEED) {
      ship.vx *= SHIP_MAX_SPEED / speed;
      ship.vy *= SHIP_MAX_SPEED / speed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.x = Math.max(60, Math.min(WORLD_SIZE - 60, ship.x));
    ship.y = Math.max(60, Math.min(WORLD_SIZE - 60, ship.y));

    // Engine exhaust sparks while thrusting.
    if (thrusting) {
      const back = ship.angle + Math.PI;
      spawnParticles(
        ship.x + Math.cos(back) * 18, ship.y + Math.sin(back) * 18,
        2, '#ffb347', 90,
      );
    }

    // The star recharges fuel up close — and scorches the hull.
    const starD = Math.hypot(ship.x - STAR.x, ship.y - STAR.y);
    if (starD < STAR.radius + 260) {
      state.fuel = Math.min(FUEL_MAX, state.fuel + 6 * dt);
      if (starD < STAR.radius + 90) {
        state.hull = Math.max(0, state.hull - 6 * dt);
        if (state.hull <= 0) {
          state.over = true;
          state.overReason = 'burned up in the corona of Vela-9';
          return EVENT_OVER;
        }
      }
    }

    // During a solar flare the star's burn reaches much further out.
    if (state.flareActive > 0 && starD < STAR.radius + 700) {
      state.hull = Math.max(0, state.hull - 8 * dt);
      if (Math.random() < 0.3) spawnParticles(ship.x, ship.y, 1, '#ff9a3c', 100);
      if (state.hull <= 0) {
        state.over = true;
        state.overReason = 'caught in a solar flare too close to Vela-9';
        return EVENT_OVER;
      }
    }

    // Hold Space near a rock to mine it (one ore per press, short cooldown).
    state.mineCooldown = Math.max(0, (state.mineCooldown ?? 0) - dt);
    if (input.mining() && state.mineCooldown <= 0) {
      const before = state.cargo.helium;
      mineAsteroid();
      if (state.cargo.helium > before) state.mineCooldown = 0.6;
      else state.mineCooldown = 0.25;
    }

    // Asteroid drift and collisions in the Belt.
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < 480 || rock.x > 1060) rock.vx *= -1;
      if (rock.y < 2940 || rock.y > 3500) rock.vy *= -1;
      const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (d < rock.radius + 16 && state.invulnerable <= 0) {
        const ev = damageShip(9, 'asteroid strike in the Shattered Belt');
        if (ev & EVENT_OVER) return ev;
      }
    }

    // Planet gravity is gentle: a slow pull inside twice the radius.
    for (const site of state.sites) {
      if (site.kind === 'station' || site.kind === 'belt') continue;
      const d = Math.hypot(site.x - ship.x, site.y - ship.y);
      if (d < site.radius * 2.4 && d > site.radius + 10) {
        const pull = 26 * (1 - d / (site.radius * 2.4));
        ship.vx += ((site.x - ship.x) / d) * pull * dt;
        ship.vy += ((site.y - ship.y) / d) * pull * dt;
      }
      if (d < site.radius + 12) {
        // Soft bounce off the surface instead of clipping through.
        ship.x = site.x + ((ship.x - site.x) / d) * (site.radius + 12);
        ship.y = site.y + ((ship.y - site.y) / d) * (site.radius + 12);
        ship.vx *= -0.4;
        ship.vy *= -0.4;
      }
    }

    // Out of fuel far from help: stranded.
    if (state.fuel <= 0) {
      const haven = siteById('haven');
      const home = Math.hypot(ship.x - haven.x, ship.y - haven.y);
      const nearStar = Math.hypot(ship.x - STAR.x, ship.y - STAR.y) < STAR.radius + 260;
      if (home > 260 && !nearStar && Math.hypot(ship.vx, ship.vy) < 12) {
        state.over = true;
        state.overReason = 'ran out of fuel, adrift between the worlds';
        return EVENT_OVER;
      }
    }
    return EVENT_NONE;
  }

  function terrainHeight(x, seedValue) {
    return 40 * Math.sin(x * 0.006 + seedValue) + 18 * Math.sin(x * 0.017 + seedValue * 2.3) + 8 * Math.sin(x * 0.043 + seedValue * 0.7);
  }

  function stepSurface(dt, input) {
    const rover = state.rover;
    if (!rover) return EVENT_NONE;
    const dir = input.direction();
    rover.vx += dir.x * 900 * dt;
    rover.vx *= Math.max(0, 1 - 3.2 * dt);
    rover.vx = Math.max(-260, Math.min(260, rover.vx));
    rover.x += rover.vx * dt;
    rover.x = Math.max(60, Math.min(1220, rover.x));
    const groundY = 560 + terrainHeight(rover.x, rover.terrainSeed);
    for (const node of rover.nodes) node.y = 560 + terrainHeight(node.x, rover.terrainSeed) - 14;

    // Drill the nearest node while Space is held.
    let target = -1;
    let bestD = 70;
    rover.nodes.forEach((node, i) => {
      if (node.done) return;
      const d = Math.abs(node.x - rover.x);
      if (d < bestD) {
        bestD = d;
        target = i;
      }
    });
    rover.drillTarget = target;
    if (target >= 0 && input.mining()) {
      rover.drillProgress += dt / 1.4;
      if (Math.random() < 0.5) {
        spawnParticles(rover.nodes[target].x, rover.nodes[target].y, 1, '#ffd479', 60);
      }
      if (rover.drillProgress >= 1) {
        const node = rover.nodes[target];
        node.done = true;
        rover.drillProgress = 0;
        const amount = node.amount;
        state.cargo[rover.resource] += amount;
        state.drilled += 1;
        state.score += 20;
        if (rover.siteId === 'aurora') {
          state.science += 5;
          addLog(`Ruin node opened on Aurora Prime — +${amount} Xenocrystal, +5 Science. The markings hum.`, 'find');
        } else {
          addLog(`Drilled a node — +${amount} ${RESOURCE_LABELS[rover.resource]}.`);
        }
        toast(`✦ +${amount} ${RESOURCE_LABELS[rover.resource]} collected`, 2.5);
        spawnParticles(node.x, node.y, 18, '#ffd479', 140);
        checkWin();
      }
    } else {
      rover.drillProgress = Math.max(0, rover.drillProgress - dt * 0.8);
    }
    return EVENT_NONE;
  }

  function step(dt, input, actions) {
    if (state.over) return EVENT_OVER;
    let events = EVENT_NONE;
    state.time += dt;
    state.missionMinutes += dt * 2;
    state.scanCooldown = Math.max(0, state.scanCooldown - dt);
    state.invulnerable = Math.max(0, state.invulnerable - dt);
    state.toastTimer = Math.max(0, state.toastTimer - dt);
    if (state.toastTimer === 0) state.toast = '';

    // Solar flare cycle: warning, then burn near the star.
    state.flareTimer -= dt;
    if (state.flareTimer <= 0 && state.flareWarn === 0 && state.flareActive === 0) {
      state.flareWarn = FLARE_WARN;
      addLog('⚠ Solar flare warning — Vela-9 is flaring. Keep clear of the star!', 'warn');
      toast('⚠ SOLAR FLARE INCOMING — stay away from the star', 4);
      events |= EVENT_FLARE;
    }
    if (state.flareWarn > 0) {
      state.flareWarn -= dt;
      if (state.flareWarn <= 0) state.flareActive = 8;
    }
    if (state.flareActive > 0) {
      state.flareActive -= dt;
      if (state.flareActive <= 0) state.flareTimer = FLARE_PERIOD;
    }

    if (state.scanPulse) {
      state.scanPulse.radius += 900 * dt;
      if (state.scanPulse.radius > state.scanPulse.max) state.scanPulse = null;
    }
    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);

    if (state.mode === 'surface') {
      events |= stepSurface(dt, input);
      if (actions & 8) events |= launchShip();
      return events;
    }

    events |= stepSpace(dt, input, actions);
    if (state.over) return events | EVENT_OVER;
    if (actions & 4) events |= scan();
    if (actions & 8) events |= landRover();
    if (actions & 16) events |= mineAsteroid();
    if (actions & 32) events |= refuel();
    if (actions & 64) events |= sellCargo();

    // Mouse click: select a site, or set an autopilot course.
    const click = input.takeClick();
    if (click && state.camera) {
      const wx = state.camera.x + click.x;
      const wy = state.camera.y + click.y;
      const site = nearestSite(wx, wy, 120);
      if (site) {
        state.selectedSite = site.id;
        state.navTarget = { x: site.x, y: site.y - site.radius - 80 };
        toast(`➤ Course set: ${site.name}`, 2);
      } else {
        state.selectedSite = null;
        state.navTarget = { x: wx, y: wy };
      }
    }
    return events;
  }

  function reset(seed) {
    const fresh = freshState();
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, fresh);
    addLog('SS Wayfarer drops out of warp at the edge of Vela-9. Six worlds, one survey.');
    addLog('Haven Station is home — refuel (R), sell cargo (B). Scan (Q) to chart a world.');
    state.selectedSite = 'haven';
  }

  reset(1);
  return {
    state,
    reset,
    step,
    scan,
    landRover,
    launchShip,
    refuel,
    sellCargo,
    mineAsteroid,
    surveySite,
    addLog,
    toast,
    clockText,
    terrainHeight,
    nearestSite,
    siteById,
    checkWin,
  };
}
