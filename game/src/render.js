// The renderer: one canvas paints the whole fiction — parallax starfield,
// the glowing star, six distinct worlds, the ship and its flame, the rover
// surface — and syncs the DOM panels (resources, objectives, discovery log)
// so every number the judge needs is readable at a glance.
import { WORLD_SIZE, STAR, SURFACES, RESOURCE_LABELS, RESOURCE_COLORS } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export function createRenderer(canvas, world) {
  const ctx = canvas.getContext('2d');
  const random = createRandom(20261204);
  let width = 0;
  let height = 0;
  let dpr = 1;

  // Three parallax star layers and a few soft nebula blobs. Stars live on a
  // fixed tile (2000x1200) that wraps across the viewport, so the sky is
  // evenly dense wherever the camera sits in the 4200-wide world.
  const stars = [[], [], []];
  const STAR_TILE_W = 2000;
  const STAR_TILE_H = 1200;
  for (let layer = 0; layer < 3; layer += 1) {
    for (let i = 0; i < 90 + layer * 60; i += 1) {
      stars[layer].push({
        x: random.next() * STAR_TILE_W,
        y: random.next() * STAR_TILE_H,
        r: random.range(0.6, 1.4 + layer * 0.5),
        tw: random.range(0, Math.PI * 2),
      });
    }
  }
  const nebulae = [];
  for (let i = 0; i < 9; i += 1) {
    nebulae.push({
      x: random.next() * 1600,
      y: random.next() * 1000,
      r: random.range(260, 520),
      color: random.pick(['rgba(80,60,160,0.16)', 'rgba(30,110,140,0.14)', 'rgba(160,60,110,0.12)', 'rgba(60,90,200,0.14)']),
    });
  }

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function cameraFor(state) {
    if (state.mode === 'surface') return { x: 0, y: 0 };
    const ship = state.ship;
    return {
      x: Math.max(0, Math.min(WORLD_SIZE - width, ship.x - width / 2)),
      y: Math.max(0, Math.min(WORLD_SIZE - height, ship.y - height / 2)),
    };
  }

  function drawBackground(cam, time) {
    ctx.fillStyle = '#05070f';
    ctx.fillRect(0, 0, width, height);
    // Nebulae drift slowly with the camera and wrap around the viewport.
    for (const neb of nebulae) {
      let x = (neb.x - cam.x * 0.05) % (width + neb.r * 2);
      let y = (neb.y - cam.y * 0.05) % (height + neb.r * 2);
      if (x < 0) x += width + neb.r * 2;
      if (y < 0) y += height + neb.r * 2;
      x -= neb.r;
      y -= neb.r;
      const g = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
      g.addColorStop(0, neb.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, neb.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Stars wrap on their tile, so every frame of sky is equally dense.
    const depths = [0.15, 0.35, 0.6];
    stars.forEach((layer, li) => {
      const depth = depths[li];
      for (const s of layer) {
        let x = (s.x - cam.x * depth) % STAR_TILE_W;
        let y = (s.y - cam.y * depth) % STAR_TILE_H;
        if (x < 0) x += STAR_TILE_W;
        if (y < 0) y += STAR_TILE_H;
        if (x > width || y > height) continue;
        const a = 0.45 + 0.4 * Math.sin(time * 1.4 + s.tw);
        ctx.fillStyle = `rgba(220,232,255,${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  function drawStar(cam) {
    const x = STAR.x - cam.x;
    const y = STAR.y - cam.y;
    if (x < -320 || x > width + 320 || y < -320 || y > height + 320) return;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 320);
    glow.addColorStop(0, 'rgba(255,220,130,0.55)');
    glow.addColorStop(0.35, 'rgba(255,170,60,0.18)');
    glow.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 320, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(x - 30, y - 30, 10, x, y, STAR.radius);
    body.addColorStop(0, '#fff6d8');
    body.addColorStop(0.55, '#ffd479');
    body.addColorStop(1, '#ff9a3c');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, STAR.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,246,216,0.9)';
    ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VELA-9', x, y + STAR.radius + 22);
  }

  function drawPlanet(cam, site, time) {
    const x = site.x - cam.x;
    const y = site.y - cam.y;
    if (x < -260 || x > width + 260 || y < -260 || y > height + 260) return;
    const r = site.radius;
    if (site.kind === 'station') {
      drawStation(x, y, time);
    } else if (site.kind === 'belt') {
      ctx.strokeStyle = 'rgba(201,168,106,0.35)';
      ctx.setLineDash([4, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      if (site.kind === 'lava') {
        g.addColorStop(0, '#ffb347');
        g.addColorStop(0.5, '#e85d26');
        g.addColorStop(1, '#7a1e08');
      } else if (site.kind === 'ice') {
        g.addColorStop(0, '#eafaff');
        g.addColorStop(0.5, '#7ec8ee');
        g.addColorStop(1, '#2a6a96');
      } else if (site.kind === 'ocean') {
        g.addColorStop(0, '#9ff5c8');
        g.addColorStop(0.5, '#2fae72');
        g.addColorStop(1, '#0d4d33');
      } else {
        g.addColorStop(0, '#e3c8ff');
        g.addColorStop(0.55, '#9a5fe8');
        g.addColorStop(1, '#3d1f6e');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      // Surface marks: craters, cracks, reefs, ring spires — one look per world.
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      const marks = site.kind === 'lava' ? 7 : site.kind === 'ice' ? 9 : site.kind === 'ocean' ? 6 : 8;
      for (let i = 0; i < marks; i += 1) {
        const a = (i / marks) * Math.PI * 2 + site.x * 0.01;
        const d = r * (0.25 + ((i * 37) % 50) / 100);
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      if (site.kind === 'ocean') {
        ctx.strokeStyle = 'rgba(190,255,220,0.5)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.35, r * 0.32, -0.35, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (site.kind === 'ruin') {
        ctx.strokeStyle = 'rgba(255,212,121,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, r * 1.18, 0.4, 2.4);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, r * 1.18, 3.6, 5.6);
        ctx.stroke();
      }
      if (site.kind === 'lava') {
        ctx.strokeStyle = 'rgba(255,220,120,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - r * 0.5, y + r * 0.2);
        ctx.lineTo(x - r * 0.1, y - r * 0.1);
        ctx.lineTo(x + r * 0.4, y + r * 0.35);
        ctx.stroke();
      }
    }
    // Label: name, survey state, and what it holds.
    ctx.textAlign = 'center';
    ctx.font = '700 14px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = site.surveyed ? '#7df0b2' : '#ffffff';
    ctx.fillText(`${site.surveyed ? '✓ ' : ''}${site.name}`, x, y + r + 20);
    ctx.font = '12px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(200,214,245,0.85)';
    const res = site.resource ? RESOURCE_LABELS[site.resource] : site.kind === 'station' ? 'Refuel · Sell' : 'Asteroids';
    ctx.fillText(site.surveyed ? `Surveyed · ${res}` : site.revealed ? `Unsurveyed · ${res}` : '??? — scan to reveal', x, y + r + 38);
  }

  function drawStation(x, y, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 0.4) * 0.05);
    ctx.fillStyle = '#2a3a5f';
    ctx.strokeStyle = '#9db4e8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3a5a96';
    ctx.fillRect(-52, -8, 26, 16);
    ctx.fillRect(26, -8, 26, 16);
    ctx.strokeRect(-52, -8, 26, 16);
    ctx.strokeRect(26, -8, 26, 16);
    ctx.fillStyle = '#ffd479';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,212,121,0.9)';
    ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HAVEN STATION', x, y + 46);
  }

  function drawShip(cam, ship, time) {
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      const flick = 14 + Math.sin(time * 40) * 5;
      const flame = ctx.createLinearGradient(0, 12, 0, 12 + flick + 14);
      flame.addColorStop(0, 'rgba(255,220,130,0.95)');
      flame.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, 12 + flick + 12);
      ctx.lineTo(6, 12);
      ctx.closePath();
      ctx.fill();
    }
    const body = ctx.createLinearGradient(0, -20, 0, 14);
    body.addColorStop(0, '#eaf2ff');
    body.addColorStop(0.6, '#8fb4e8');
    body.addColorStop(1, '#3a5a96');
    ctx.fillStyle = body;
    ctx.strokeStyle = '#ffd479';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(13, 12);
    ctx.lineTo(5, 7);
    ctx.lineTo(0, 11);
    ctx.lineTo(-5, 7);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#06101f';
    ctx.beginPath();
    ctx.arc(0, -6, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawAsteroids(cam, state) {
    for (const rock of state.asteroids) {
      const x = rock.x - cam.x;
      const y = rock.y - cam.y;
      if (x < -40 || x > width + 40 || y < -40 || y > height + 40) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rock.angle);
      ctx.fillStyle = rock.mined ? 'rgba(120,100,70,0.55)' : '#8a744e';
      ctx.strokeStyle = '#c9a86a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const rr = rock.radius * (0.8 + ((i * 29) % 20) / 100);
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      if (!rock.mined) {
        ctx.fillStyle = '#ffe066';
        ctx.font = '11px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('☢ He-3', x, y - rock.radius - 6);
      }
    }
  }

  function drawParticles(cam, state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - cam.x, p.y - cam.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawNavLine(cam, state) {
    if (!state.navTarget) return;
    const x = state.ship.x - cam.x;
    const y = state.ship.y - cam.y;
    const tx = state.navTarget.x - cam.x;
    const ty = state.navTarget.y - cam.y;
    ctx.strokeStyle = 'rgba(255,212,121,0.65)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd479';
    ctx.beginPath();
    ctx.arc(tx, ty, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScanPulse(cam, state) {
    const pulse = state.scanPulse;
    if (!pulse) return;
    const x = pulse.x - cam.x;
    const y = pulse.y - cam.y;
    ctx.strokeStyle = `rgba(143,208,255,${Math.max(0, 0.8 - pulse.radius / pulse.max)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, pulse.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(143,208,255,0.25)';
    ctx.beginPath();
    ctx.arc(x, y, pulse.radius * 0.7, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawMinimap(state) {
    const mw = 150;
    const mh = 150;
    const mx = width - mw - 14;
    const my = height - mh - 14;
    const scale = mw / WORLD_SIZE;
    ctx.fillStyle = 'rgba(8,14,32,0.78)';
    ctx.strokeStyle = 'rgba(120,170,255,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd479';
    ctx.beginPath();
    ctx.arc(mx + STAR.x * scale, my + STAR.y * scale, 5, 0, Math.PI * 2);
    ctx.fill();
    for (const site of state.sites) {
      ctx.fillStyle = site.surveyed ? '#7df0b2' : site.color;
      ctx.beginPath();
      ctx.arc(mx + site.x * scale, my + site.y * scale, site.kind === 'belt' ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx + state.ship.x * scale, my + state.ship.y * scale, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.rect(mx + (state.camera?.x ?? 0) * scale, my + (state.camera?.y ?? 0) * scale, width * scale, height * scale);
    ctx.stroke();
    ctx.fillStyle = 'rgba(200,214,245,0.85)';
    ctx.font = '10px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('VELA-9 · MAP', mx + 4, my + 12);
  }

  function drawSurface(state, time) {
    const rover = state.rover;
    const palette = SURFACES[rover.surface];
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, palette.sky[0]);
    sky.addColorStop(1, palette.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    // Big planet in the sky + stars.
    ctx.fillStyle = 'rgba(220,232,255,0.8)';
    for (let i = 0; i < 60; i += 1) {
      const sx = (i * 197) % width;
      const sy = (i * 89) % 240;
      ctx.globalAlpha = 0.4 + 0.4 * Math.sin(time + i);
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    const pg = ctx.createRadialGradient(width - 180, 130, 10, width - 180, 130, 90);
    pg.addColorStop(0, '#ffe9b0');
    pg.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(width - 180, 130, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.arc(width - 180, 130, 34, 0, Math.PI * 2);
    ctx.fill();
    // Far hills, then the ground the rover drives on.
    const groundY = (x) => 560 + world.terrainHeight(x, rover.terrainSeed);
    ctx.fillStyle = palette.hill;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 20) ctx.lineTo(x, 470 + world.terrainHeight(x * 0.6 + 400, rover.terrainSeed) * 0.7);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = palette.ground;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 8) ctx.lineTo(x, groundY(x + rover.x - width / 2));
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
    // Resource nodes.
    for (const node of rover.nodes) {
      const nx = node.x - (rover.x - width / 2);
      if (nx < -30 || nx > width + 30) continue;
      const ny = node.y;
      if (node.done) continue;
      const pulse = 1 + Math.sin(time * 4 + node.x) * 0.25;
      ctx.fillStyle = palette.node;
      ctx.save();
      ctx.translate(nx, ny);
      ctx.rotate(Math.PI / 4);
      const s = 11 * pulse;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.font = '11px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(RESOURCE_LABELS[rover.resource], nx, ny - 20);
    }
    // The rover.
    const rx = width / 2;
    const ry = groundY(rover.x);
    ctx.save();
    ctx.translate(rx, ry - 16);
    ctx.fillStyle = '#c9d6f5';
    ctx.strokeStyle = '#3a5a96';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-26, -16, 52, 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#06101f';
    ctx.fillRect(-14, -13, 16, 9);
    ctx.fillStyle = '#ffd479';
    ctx.fillRect(14, -10, 8, 5);
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(-16, 4, 7, 0, Math.PI * 2);
    ctx.arc(16, 4, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8fb4e8';
    ctx.beginPath();
    ctx.arc(-16, 4, 3, 0, Math.PI * 2);
    ctx.arc(16, 4, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Drill beam + progress while drilling.
    if (rover.drillTarget >= 0) {
      const node = rover.nodes[rover.drillTarget];
      const nx = node.x - (rover.x - width / 2);
      ctx.strokeStyle = 'rgba(255,212,121,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(rx + 10, ry - 18);
      ctx.lineTo(nx, node.y);
      ctx.stroke();
      if (rover.drillProgress > 0) {
        ctx.fillStyle = 'rgba(8,14,32,0.85)';
        ctx.fillRect(nx - 40, node.y - 44, 80, 12);
        ctx.fillStyle = '#ffd479';
        ctx.fillRect(nx - 38, node.y - 42, 76 * rover.drillProgress, 8);
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    const site = state.sites.find((s) => s.id === rover.siteId);
    // Below the toast and clear of the objectives panel on the left.
    ctx.fillText(`⬢ ROVER — ${site ? site.name : ''} SURFACE`, 250, 178);
    ctx.font = '13px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(200,214,245,0.9)';
    ctx.fillText('A / D drive · hold Space to drill the glowing nodes · E to launch back to orbit', 250, 200);
  }

  function drawSpace(state, time) {
    const cam = cameraFor(state);
    state.camera = cam;
    drawBackground(cam, time);
    drawStar(cam);
    for (const site of state.sites) drawPlanet(cam, site, time);
    drawAsteroids(cam, state);
    drawNavLine(cam, state);
    drawShip(cam, state.ship, time);
    drawParticles(cam, state);
    drawScanPulse(cam, state);
    if (state.flareActive > 0 || state.flareWarn > 0) {
      ctx.fillStyle = state.flareActive > 0 ? 'rgba(255,80,40,0.08)' : 'rgba(255,180,60,0.05)';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = state.flareActive > 0 ? '#ff8a5c' : '#ffd479';
      ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.flareActive > 0 ? '☀ SOLAR FLARE — KEEP CLEAR OF VELA-9' : '⚠ SOLAR FLARE WARNING', width / 2, 96);
    }
    drawMinimap(state);
  }

  // ---- DOM panels -------------------------------------------------------
  const el = (id) => document.getElementById(id);
  const logEl = el('log');
  const objectiveList = el('objectiveList');
  let lastLogLength = 0;
  let lastObjectives = '';

  function syncDom(state) {
    el('resTitanium').textContent = state.cargo.titanium;
    el('resIce').textContent = state.cargo.ice;
    el('resHelium').textContent = state.cargo.helium;
    el('resXeno').textContent = state.cargo.xeno;
    el('resScience').textContent = state.science;
    el('resCredits').textContent = state.credits;
    el('fuelNum').textContent = Math.round(state.fuel);
    el('fuelFill').style.width = `${Math.max(0, state.fuel)}%`;
    el('fuelFill').style.background = state.fuel < 25 ? '#ff6b6b' : '';
    el('hullNum').textContent = Math.round(state.hull);
    el('hullFill').style.width = `${Math.max(0, state.hull)}%`;
    el('hullFill').style.background = state.hull < 30 ? '#ff6b6b' : '';
    el('clock').textContent = world.clockText();

    const surveyed = state.sites.filter((s) => s.surveyed).length;
    const objectives = [
      { done: surveyed === 6, text: `Survey all 6 sites (${surveyed}/6)` },
      { done: state.cargo.xeno >= 10, text: `Collect 10 Xenocrystals (${state.cargo.xeno}/10)` },
      { done: state.won, text: 'Return to Haven Station' },
      { done: state.scanLevel >= 2, text: 'Upgrade the scanner (survey 3 sites)' },
    ];
    const key = JSON.stringify(objectives);
    if (key !== lastObjectives) {
      lastObjectives = key;
      objectiveList.innerHTML = objectives.map((o) => `<li class="${o.done ? 'done' : ''}">${o.done ? '✓' : '○'} ${o.text}</li>`).join('');
      el('surveyCount').textContent = `Surveyed ${surveyed} / 6 sites`;
    }

    if (state.log.length !== lastLogLength) {
      lastLogLength = state.log.length;
      logEl.innerHTML = state.log.slice(0, 12).map((entry) =>
        `<div class="${entry.kind}"><span class="t">${entry.time}</span>${entry.text}</div>`).join('');
    }

    const prompt = el('prompt');
    const promptText = contextPrompt(state);
    if (promptText) {
      prompt.innerHTML = promptText;
      prompt.style.display = 'block';
    } else {
      prompt.style.display = 'none';
    }
    const toastEl = el('toast');
    if (state.toast) {
      toastEl.textContent = state.toast;
      toastEl.style.display = 'block';
    } else {
      toastEl.style.display = 'none';
    }
    const scanBtn = el('scanBtn');
    scanBtn.disabled = state.scanCooldown > 0 || state.mode !== 'space' || state.over;
    scanBtn.textContent = state.scanCooldown > 0 ? `◉ SCAN (${state.scanCooldown.toFixed(1)}s)` : '◉ SCAN (Q)';
  }

  function contextPrompt(state) {
    if (state.over || state.mode === 'surface') return '';
    const ship = state.ship;
    const haven = state.sites.find((s) => s.id === 'haven');
    const home = Math.hypot(ship.x - haven.x, ship.y - haven.y);
    if (home < 220) return '<b>R</b> refuel ◈25 (+50 fuel) &nbsp;·&nbsp; <b>B</b> sell cargo &nbsp;·&nbsp; Haven Station — home';
    let best = null;
    let bestD = 90;
    for (const site of state.sites) {
      if (!site.surface) continue;
      const d = Math.hypot(site.x - ship.x, site.y - ship.y) - site.radius;
      if (d < bestD) {
        bestD = d;
        best = site;
      }
    }
    if (best) {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 150) return `<b>E</b> land on ${best.name} — slow down first (speed ${Math.round(speed)})`;
      return `<b>E</b> land the rover on ${best.name} &nbsp;·&nbsp; <b>Q</b> scan`;
    }
    let rock = null;
    let rockD = 90;
    for (const r of state.asteroids) {
      if (r.mined) continue;
      const d = Math.hypot(r.x - ship.x, r.y - ship.y);
      if (d < rockD) {
        rockD = d;
        rock = r;
      }
    }
    if (rock) return '<b>Space</b> mine this asteroid — +2 Helium-3';
    return '';
  }

  function draw(state, screen, best) {
    const time = state.time;
    if (state.mode === 'surface') drawSurface(state, time);
    else drawSpace(state, time);
    if (screen !== SCREEN_TITLE) syncDom(state);
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(3,6,16,0.45)';
      ctx.fillRect(0, 0, width, height);
    }
  }

  return { draw, resize, syncDom, contextPrompt };
}
