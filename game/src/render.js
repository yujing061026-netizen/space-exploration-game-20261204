// Everything on screen, drawn on one canvas: the starfield, Ember and its five worlds,
// the ship, the rocks and the pickups, the HUD with its bars and mission log, and the
// title, pause and ending screens. All art is drawn here; the game ships no image files.
import { ANOMALY, CRYSTAL, FIELD, PICKUP, SCAN, SHIP, STAR, STATION } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = FIELD.width * dpr;
    canvas.height = FIELD.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function bar(x, y, w, h, frac, color, label, text) {
    ctx.fillStyle = 'rgba(8,12,24,0.72)';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#1b2740';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
    ctx.fillStyle = '#dfe8ff';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + h + 11);
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w, y + h + 11);
    ctx.textAlign = 'left';
  }

  function drawBackground(state, now) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, '#05070f');
    g.addColorStop(0.55, '#0a1024');
    g.addColorStop(1, '#120a24');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Two soft nebulae, fixed in the sky.
    for (const [x, y, r, color] of [
      [1050, 130, 260, 'rgba(88,60,160,0.20)'],
      [220, 560, 240, 'rgba(30,110,140,0.16)'],
    ]) {
      const neb = ctx.createRadialGradient(x, y, 0, x, y, r);
      neb.addColorStop(0, color);
      neb.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = neb;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (const star of state.stars) {
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(now / 900 + star.tw));
      ctx.globalAlpha = tw;
      ctx.fillStyle = star.warm ? '#ffd9a0' : '#cfe0ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(now) {
    const pulse = 1 + 0.03 * Math.sin(now / 500);
    const glow = ctx.createRadialGradient(STAR.x, STAR.y, 0, STAR.x, STAR.y, STAR.radius * 3.2 * pulse);
    glow.addColorStop(0, 'rgba(255,190,80,0.55)');
    glow.addColorStop(0.4, 'rgba(255,120,40,0.18)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.radius * 3.2 * pulse, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(STAR.x - 10, STAR.y - 12, 4, STAR.x, STAR.y, STAR.radius);
    body.addColorStop(0, '#fff3c4');
    body.addColorStop(0.55, '#ffb347');
    body.addColorStop(1, '#e8641e');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EMBER', STAR.x, STAR.y + STAR.radius + 16);
    ctx.textAlign = 'left';
  }

  function drawOrbits(state) {
    ctx.strokeStyle = 'rgba(160,190,255,0.13)';
    ctx.lineWidth = 1;
    for (const planet of state.planets) {
      ctx.beginPath();
      ctx.ellipse(STAR.x, STAR.y, planet.orbit, planet.orbit * 0.78, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawStation(state, now) {
    const blink = Math.sin(now / 300) > 0;
    ctx.strokeStyle = 'rgba(120,200,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(STATION.x, STATION.y, STATION.dockRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#22314f';
    ctx.strokeStyle = '#7fb8e8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(STATION.x, STATION.y, STATION.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9fd0ff';
    ctx.fillRect(STATION.x - 22, STATION.y - 4, 12, 8);
    ctx.fillRect(STATION.x + 10, STATION.y - 4, 12, 8);
    ctx.beginPath();
    ctx.arc(STATION.x, STATION.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = blink ? '#ffd76a' : '#8a6d2f';
    ctx.fill();
    ctx.fillStyle = '#bcd8ff';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WAYFARER STATION', STATION.x, STATION.y + STATION.radius + 15);
    ctx.textAlign = 'left';
  }

  function drawPlanets(state) {
    for (const planet of state.planets) {
      const pos = { x: STAR.x + Math.cos(planet.angle) * planet.orbit, y: STAR.y + Math.sin(planet.angle) * planet.orbit * 0.78 };
      if (planet.ring) {
        ctx.strokeStyle = 'rgba(220,200,160,0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y, planet.radius * 1.7, planet.radius * 0.5, -0.35, 0, Math.PI * 2);
        ctx.stroke();
      }
      const body = ctx.createRadialGradient(pos.x - planet.radius * 0.35, pos.y - planet.radius * 0.4, 2, pos.x, pos.y, planet.radius);
      body.addColorStop(0, '#ffffff');
      body.addColorStop(0.25, planet.color);
      body.addColorStop(1, '#0a0f1e');
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, planet.radius, 0, Math.PI * 2);
      ctx.fill();
      // Surface bands.
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y - planet.radius * 0.25, planet.radius * 0.72, 0.3, Math.PI - 0.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pos.x, pos.y + planet.radius * 0.3, planet.radius * 0.6, Math.PI + 0.4, Math.PI * 2 - 0.4);
      ctx.stroke();
      if (planet.scan > 0 && !planet.charted) {
        ctx.strokeStyle = '#ffd76a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, planet.radius + 10, -Math.PI / 2, -Math.PI / 2 + (planet.scan / SCAN.seconds) * Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd76a';
        ctx.font = '600 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SCANNING…', pos.x, pos.y - planet.radius - 16);
        ctx.textAlign = 'left';
      }
      ctx.fillStyle = planet.charted ? '#8fe6a0' : '#dfe8ff';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(planet.charted ? `✓ ${planet.name}` : planet.name, pos.x, pos.y + planet.radius + 17);
      ctx.textAlign = 'left';
    }
  }

  function drawAnomalies(state, now) {
    for (const anomaly of state.anomalies) {
      if (anomaly.scanned) continue;
      const pulse = 0.6 + 0.4 * Math.sin(now / 350 + anomaly.x);
      ctx.strokeStyle = `rgba(190,140,255,${0.5 + 0.4 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(anomaly.x, anomaly.y, ANOMALY.radius + 4 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#c9a2ff';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', anomaly.x, anomaly.y);
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
    }
  }

  function drawPickups(state, now) {
    for (const crystal of state.crystals) {
      if (!crystal.active) continue;
      const bob = Math.sin(now / 400 + crystal.phase) * 3;
      ctx.save();
      ctx.translate(crystal.x, crystal.y + bob);
      ctx.rotate(Math.sin(now / 600 + crystal.phase) * 0.3);
      ctx.shadowColor = '#5ef2e0';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#7df9e8';
      ctx.beginPath();
      ctx.moveTo(0, -CRYSTAL.radius);
      ctx.lineTo(CRYSTAL.radius * 0.7, 0);
      ctx.lineTo(0, CRYSTAL.radius);
      ctx.lineTo(-CRYSTAL.radius * 0.7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
    for (const pickup of state.pickups) {
      if (!pickup.active) continue;
      const bob = Math.sin(now / 400 + pickup.phase) * 2;
      ctx.save();
      ctx.translate(pickup.x, pickup.y + bob);
      if (pickup.kind === 'fuel') {
        ctx.fillStyle = '#ffb347';
        ctx.shadowColor = '#ffb347';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(-6, -9);
        ctx.lineTo(6, -9);
        ctx.lineTo(6, 9);
        ctx.lineTo(-6, 9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#7a4a00';
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('F', 0, 1);
        ctx.textBaseline = 'alphabetic';
      } else {
        ctx.fillStyle = '#7be495';
        ctx.shadowColor = '#7be495';
        ctx.shadowBlur = 10;
        ctx.fillRect(-4, -10, 8, 20);
        ctx.fillRect(-10, -4, 20, 8);
      }
      ctx.restore();
    }
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
  }

  function drawAsteroids(state) {
    for (const rock of state.asteroids) {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.rot);
      ctx.fillStyle = '#6b6258';
      ctx.strokeStyle = '#8a7f70';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < rock.verts.length; i += 1) {
        const a = (i / rock.verts.length) * Math.PI * 2;
        const r = rock.radius * rock.verts[i];
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawShip(state, now) {
    const ship = state.ship;
    if (ship.invuln > 0 && Math.floor(now / 90) % 2 === 0) return; // hit flash
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flame = 16 + 6 * Math.sin(state.time * 37);
      const fg = ctx.createLinearGradient(-12, 0, -12 - flame, 0);
      fg.addColorStop(0, 'rgba(255,220,120,0.95)');
      fg.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-11, -5);
      ctx.lineTo(-12 - flame, 0);
      ctx.lineTo(-11, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#dfe8ff';
    ctx.strokeStyle = '#5f7fb8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7fd0ff';
    ctx.beginPath();
    ctx.arc(4, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawWaypoint(waypoint) {
    if (!waypoint) return;
    ctx.strokeStyle = 'rgba(127,208,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(waypoint.fromX, waypoint.fromY);
    ctx.lineTo(waypoint.x, waypoint.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#7fd0ff';
    ctx.beginPath();
    ctx.arc(waypoint.x, waypoint.y, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(waypoint.x - 12, waypoint.y);
    ctx.lineTo(waypoint.x + 12, waypoint.y);
    ctx.moveTo(waypoint.x, waypoint.y - 12);
    ctx.lineTo(waypoint.x, waypoint.y + 12);
    ctx.stroke();
  }

  function drawHud(state, best, muted) {
    ctx.fillStyle = 'rgba(5,8,18,0.66)';
    ctx.fillRect(0, 0, FIELD.width, 62);
    bar(16, 10, 170, 10, state.fuel / SHIP.fuelMax, state.fuel < 25 ? '#ff5d4d' : '#ffb347', 'FUEL', `${Math.round(state.fuel)}%`);
    bar(206, 10, 170, 10, state.hull / SHIP.hullMax, state.hull < 30 ? '#ff5d4d' : '#7be495', 'HULL', `${Math.round(state.hull)}%`);
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`◈ ${state.credits} credits`, 404, 16);
    ctx.fillStyle = '#dfe8ff';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`Worlds charted  ${state.charted} / ${state.planets.length}`, 560, 16);
    ctx.fillText(`Time  ${fmtTime(state.time)}`, 760, 16);
    ctx.fillText(`Best  ${best}`, 880, 16);
    ctx.fillStyle = muted ? '#ff9d9d' : '#8fa8cc';
    ctx.fillText(muted ? 'M — sound off' : 'M — sound on', 1010, 16);
    ctx.textBaseline = 'alphabetic';
    const goal = state.charted < state.planets.length
      ? `Objective: chart ${state.planets.length - state.charted} more world${state.planets.length - state.charted === 1 ? '' : 's'} — fly close and hold slow to scan`
      : 'Objective: all worlds charted — dock at Wayfarer Station to finish the mission';
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(goal, 16, 54);
    // Mission log, top-left under the HUD bar.
    const lines = state.log.slice(-5);
    ctx.fillStyle = 'rgba(5,8,18,0.6)';
    const logH = lines.length * 18 + 12;
    ctx.fillRect(12, 72, 520, logH);
    ctx.font = '12px system-ui, sans-serif';
    lines.forEach((entry, i) => {
      ctx.fillStyle = i === lines.length - 1 ? '#ffffff' : 'rgba(223,232,255,0.72)';
      ctx.fillText(entry.text, 22, 72 + 4 + (i + 1) * 18);
    });
    // Controls hint, bottom-right.
    ctx.fillStyle = 'rgba(223,232,255,0.6)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('WASD / arrows — thrust · click — set course · P — pause', FIELD.width - 16, FIELD.height - 16);
    ctx.textAlign = 'left';
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(4,6,14,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = accent;
    ctx.font = '800 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, FIELD.width / 2, 250);
    ctx.fillStyle = '#dfe8ff';
    ctx.font = '400 17px system-ui, sans-serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, FIELD.width / 2, 300 + i * 30);
    });
    ctx.textAlign = 'left';
  }

  function draw(state, view) {
    const now = performance.now();
    drawBackground(state, now);
    drawOrbits(state);
    drawStar(now);
    drawStation(state, now);
    drawAnomalies(state, now);
    drawPickups(state, now);
    drawPlanets(state);
    drawAsteroids(state);
    if (view.waypoint) drawWaypoint({ ...view.waypoint, fromX: state.ship.x, fromY: state.ship.y });
    drawShip(state, now);

    if (view.screen === SCREEN_PLAY || view.screen === SCREEN_PAUSED) {
      drawHud(state, view.best, view.muted);
    }
    if (view.screen === SCREEN_TITLE) {
      overlay('STELLAR DRIFT', [
        'Chart the Ember Reach: survey all five worlds, gather aetherium,',
        'mind your fuel and hull — then bring the ship home to Wayfarer Station.',
        '',
        'WASD / arrows to thrust · click anywhere to set a course · P to pause · M to mute',
        '',
        view.best > 0 ? `Best run: ${view.best} credits` : 'Your first expedition awaits.',
        '',
        'Press Space or click to launch',
      ], '#8fd0ff');
    } else if (view.screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['The Reach waits. Press P or Space to keep flying.'], '#dfe8ff');
    } else if (view.screen === SCREEN_OVER) {
      if (state.outcome === 'won') {
        overlay('MISSION COMPLETE', [
          `All five worlds charted in ${fmtTime(state.time)} — ${state.credits} credits earned.`,
          view.best > 0 ? `Best run: ${view.best} credits` : '',
          '',
          'Press Space or click to fly again',
        ], '#8fe6a0');
      } else if (state.outcome === 'stranded') {
        overlay('STRANDED', [
          'Out of fuel, out of momentum, far from home.',
          `You charted ${state.charted} of ${state.planets.length} worlds and earned ${state.credits} credits.`,
          '',
          'Press Space or click to try again',
        ], '#ffb347');
      } else {
        overlay('SHIP LOST', [
          'The hull gave way among the rocks of the Reach.',
          `You charted ${state.charted} of ${state.planets.length} worlds and earned ${state.credits} credits.`,
          '',
          'Press Space or click to try again',
        ], '#ff7a6a');
      }
    }
  }

  return { draw };
}
