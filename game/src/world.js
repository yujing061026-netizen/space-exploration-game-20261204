// The star system: one ship, five worlds to chart, drifting asteroids, crystals to gather,
// anomalies to scan, and a home station to return to. Fixed 1/60 s steps, seeded RNG, so the
// same seed always plays the same system.
import { ANOMALY, ASTEROID, CRYSTAL, FIELD, PICKUP, PLANETS, SCAN, SHIP, STAR, STATION, STEP, WIN_CREDITS_BONUS } from './config.js';
import { createRandom } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_SCAN = 2;
export const EVENT_PICKUP = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_DOCK = 32;

const ANOMALY_TEXTS = [
  'Anomaly: a derelict probe, still warm, its log full of star charts.',
  'Anomaly: a whisper of radio static that resolves into an old lullaby.',
  'Anomaly: a frozen comet with a metal heart — someone was here first.',
];

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(seed) {
  let random = createRandom(seed);
  let state = null;

  function planetPos(planet) {
    return {
      x: STAR.x + Math.cos(planet.angle) * planet.orbit,
      y: STAR.y + Math.sin(planet.angle) * planet.orbit * 0.78,
    };
  }

  function spawnAsteroid() {
    const angle = random.range(0, Math.PI * 2);
    const radius = random.range(170, 400);
    const move = random.range(0, Math.PI * 2);
    const speed = random.range(ASTEROID.minSpeed, ASTEROID.maxSpeed);
    return {
      x: STAR.x + Math.cos(angle) * radius,
      y: STAR.y + Math.sin(angle) * radius * 0.78,
      vx: Math.cos(move) * speed,
      vy: Math.sin(move) * speed,
      radius: random.range(ASTEROID.minRadius, ASTEROID.maxRadius),
      spin: random.range(-1.2, 1.2),
      rot: random.range(0, Math.PI * 2),
      verts: Array.from({ length: 9 }, () => random.range(0.72, 1.18)),
    };
  }

  function spawnCrystal() {
    return {
      x: random.range(60, FIELD.width - 60),
      y: random.range(60, FIELD.height - 60),
      phase: random.range(0, Math.PI * 2),
      active: true,
    };
  }

  function spawnPickup(kind) {
    return {
      kind,
      x: random.range(80, FIELD.width - 80),
      y: random.range(80, FIELD.height - 80),
      phase: random.range(0, Math.PI * 2),
      active: true,
    };
  }

  function buildStars() {
    const stars = [];
    for (let i = 0; i < 230; i += 1) {
      stars.push({
        x: random.range(0, FIELD.width),
        y: random.range(0, FIELD.height),
        r: random.range(0.5, 1.9),
        tw: random.range(0, Math.PI * 2),
        warm: random.next() < 0.18,
      });
    }
    return stars;
  }

  function reset() {
    random = createRandom(seed);
    const stars = buildStars();
    state = {
      seed,
      stars,
      time: 0,
      credits: 0,
      charted: 0,
      outcome: 'playing',
      docked: false,
      strandedTimer: 0,
      fuelWarned: false,
      crystalTimer: 0,
      pickupTimer: 8,
      log: [{ text: 'Wayfarer Station: chart all five worlds, then come home.', t: 0 }],
      ship: { x: STATION.x + 60, y: STATION.y - 40, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false, invuln: 0 },
      fuel: SHIP.fuelMax,
      hull: SHIP.hullMax,
      planets: PLANETS.map((p) => ({ ...p, charted: false, scan: 0 })),
      asteroids: Array.from({ length: ASTEROID.baseCount }, () => spawnAsteroid()),
      crystals: Array.from({ length: CRYSTAL.target }, () => spawnCrystal()),
      pickups: [],
      anomalies: ANOMALY_TEXTS.map((text, i) => ({
        text,
        x: 220 + i * 420 + random.range(-60, 60),
        y: 120 + (i % 2) * 460 + random.range(-40, 40),
        scanned: false,
        scan: 0,
      })),
    };
  }

  function addLog(text) {
    state.log.push({ text, t: state.time });
    if (state.log.length > 7) state.log.shift();
  }

  function step(dt, thrust) {
    if (state.outcome !== 'playing') return 0;
    const ship = state.ship;
    let events = 0;
    state.time += dt;

    // Planets drift along their orbits.
    for (const planet of state.planets) planet.angle += planet.speed * dt;
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      if (rock.x < -40) rock.x = FIELD.width + 40;
      if (rock.x > FIELD.width + 40) rock.x = -40;
      if (rock.y < -40) rock.y = FIELD.height + 40;
      if (rock.y > FIELD.height + 40) rock.y = -40;
    }

    // Docking: slow and close to Wayfarer Station.
    const stationDist = dist(ship.x, ship.y, STATION.x, STATION.y);
    const speed = Math.hypot(ship.vx, ship.vy);
    const wasDocked = state.docked;
    state.docked = stationDist < STATION.dockRadius && speed < STATION.dockSpeed;
    if (state.docked && !wasDocked) {
      events |= EVENT_DOCK;
      addLog(state.charted === state.planets.length ? 'Docked. All five worlds charted — mission complete.' : 'Docked at Wayfarer Station. Refuelling and repairs underway.');
    }
    if (state.docked) {
      state.fuel = Math.min(SHIP.fuelMax, state.fuel + STATION.refuelRate * dt);
      state.hull = Math.min(SHIP.hullMax, state.hull + STATION.repairRate * dt);
      if (state.charted === state.planets.length) {
        state.credits += WIN_CREDITS_BONUS;
        state.outcome = 'won';
        addLog(`Mission complete. Bonus +${WIN_CREDITS_BONUS} credits.`);
        return events | EVENT_WIN;
      }
    }

    // Thrust: fuel burns, the ship accelerates, drag and a speed cap shape the flight.
    const thrusting = (thrust.x !== 0 || thrust.y !== 0) && state.fuel > 0;
    ship.thrusting = thrusting;
    if (thrusting) {
      const len = Math.hypot(thrust.x, thrust.y) || 1;
      ship.vx += (thrust.x / len) * SHIP.accel * dt;
      ship.vy += (thrust.y / len) * SHIP.accel * dt;
      state.fuel = Math.max(0, state.fuel - SHIP.fuelDrain * dt);
      if (state.fuel <= 0 && !state.fuelWarned) {
        state.fuelWarned = true;
        addLog('Warning: fuel empty. Drift carefully — the station is your only hope.');
      }
      ship.angle = Math.atan2(ship.vy, ship.vx);
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const spd = Math.hypot(ship.vx, ship.vy);
    if (spd > SHIP.maxSpeed) {
      ship.vx = (ship.vx / spd) * SHIP.maxSpeed;
      ship.vy = (ship.vy / spd) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < 16) { ship.x = 16; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > FIELD.width - 16) { ship.x = FIELD.width - 16; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < 16) { ship.y = 16; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > FIELD.height - 16) { ship.y = FIELD.height - 16; ship.vy = -Math.abs(ship.vy) * 0.4; }
    if (ship.invuln > 0) ship.invuln -= dt;

    // The star burns: drift too close to Ember and the hull cooks.
    const starDist = dist(ship.x, ship.y, STAR.x, STAR.y);
    if (starDist < STAR.burnRadius && ship.invuln <= 0) {
      state.hull -= STAR.burnDps * dt;
      if (Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2)) addLog('Heat warning: too close to Ember!');
    }

    // Asteroid impacts.
    if (ship.invuln <= 0) {
      for (const rock of state.asteroids) {
        if (dist(ship.x, ship.y, rock.x, rock.y) < rock.radius + SHIP.radius - 2) {
          state.hull -= ASTEROID.damage;
          ship.invuln = SHIP.invulnerable;
          const push = Math.hypot(ship.vx - rock.vx, ship.vy - rock.vy) || 1;
          ship.vx += ((ship.x - rock.x) / dist(ship.x, ship.y, rock.x, rock.y)) * 130;
          ship.vy += ((ship.y - rock.y) / dist(ship.x, ship.y, rock.x, rock.y)) * 130;
          void push;
          events |= EVENT_HIT;
          addLog(`Hull hit by an asteroid. Hull ${Math.max(0, Math.round(state.hull))}%.`);
          break;
        }
      }
    }

    // Scanning a world: hold slow and close, and the survey completes.
    const shipSpeed = Math.hypot(ship.vx, ship.vy);
    for (const planet of state.planets) {
      const pos = planetPos(planet);
      const near = dist(ship.x, ship.y, pos.x, pos.y) < planet.radius + SCAN.range;
      if (!planet.charted && near && shipSpeed < SCAN.needSpeed) {
        planet.scan += dt;
        if (planet.scan >= SCAN.seconds) {
          planet.charted = true;
          planet.scan = 0;
          state.charted += 1;
          state.credits += SCAN.credits;
          events |= EVENT_SCAN;
          addLog(`Charted ${planet.name} — ${planet.blurb}. +${SCAN.credits} credits.`);
          const want = Math.min(ASTEROID.maxCount, ASTEROID.baseCount + ASTEROID.perCharted * state.charted);
          while (state.asteroids.length < want) state.asteroids.push(spawnAsteroid());
        }
      } else if (!planet.charted) {
        planet.scan = Math.max(0, planet.scan - dt * 2);
      }
    }

    // Anomalies scan the same way, quicker, with no speed limit.
    for (const anomaly of state.anomalies) {
      if (anomaly.scanned) continue;
      if (dist(ship.x, ship.y, anomaly.x, anomaly.y) < ANOMALY.scanRange) {
        anomaly.scan += dt;
        if (anomaly.scan >= 0.8) {
          anomaly.scanned = true;
          state.credits += ANOMALY.credits;
          events |= EVENT_SCAN;
          addLog(`${anomaly.text} +${ANOMALY.credits} credits.`);
        }
      } else {
        anomaly.scan = Math.max(0, anomaly.scan - dt * 2);
      }
    }

    // Crystals: fly through to gather them; more drift in over time.
    for (const crystal of state.crystals) {
      if (!crystal.active) continue;
      if (dist(ship.x, ship.y, crystal.x, crystal.y) < CRYSTAL.collectRadius) {
        crystal.active = false;
        state.credits += CRYSTAL.credits;
        events |= EVENT_PICKUP;
        state.crystalTimer = CRYSTAL.respawnSeconds;
      }
    }
    if (state.crystals.filter((c) => c.active).length < CRYSTAL.target) {
      state.crystalTimer -= dt;
      if (state.crystalTimer <= 0) {
        const dead = state.crystals.find((c) => !c.active);
        if (dead) Object.assign(dead, spawnCrystal());
        state.crystalTimer = CRYSTAL.respawnSeconds;
      }
    }

    // Fuel cells and repair kits drift in now and then.
    state.pickupTimer -= dt;
    if (state.pickupTimer <= 0) {
      state.pickupTimer = random.range(10, 16);
      if (state.pickups.filter((p) => p.active).length < 3) {
        state.pickups.push(spawnPickup(random.next() < 0.5 ? 'fuel' : 'repair'));
      }
    }
    for (const pickup of state.pickups) {
      if (!pickup.active) continue;
      if (dist(ship.x, ship.y, pickup.x, pickup.y) < PICKUP.collectRadius) {
        pickup.active = false;
        if (pickup.kind === 'fuel') {
          state.fuel = Math.min(SHIP.fuelMax, state.fuel + PICKUP.fuelAmount);
          addLog(`Fuel cell collected. Fuel ${Math.round(state.fuel)}%.`);
        } else {
          state.hull = Math.min(SHIP.hullMax, state.hull + PICKUP.repairAmount);
          addLog(`Repair kit collected. Hull ${Math.round(state.hull)}%.`);
        }
        events |= EVENT_PICKUP;
      }
    }
    state.pickups = state.pickups.filter((p) => p.active);

    // Stranded: no fuel and barely moving, far from help.
    if (state.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 15 && !state.docked) {
      state.strandedTimer += dt;
      if (state.strandedTimer > 6) {
        state.outcome = 'stranded';
        addLog('Stranded in the dark. The Reach keeps its silence.');
        return events | EVENT_OVER;
      }
    } else {
      state.strandedTimer = 0;
    }

    if (state.hull <= 0) {
      state.hull = 0;
      state.outcome = 'destroyed';
      addLog('The hull gave way. Stellar Drift ends here.');
      return events | EVENT_OVER;
    }
    return events;
  }

  reset();
  return {
    get state() {
      return state;
    },
    reset,
    step,
    planetPos,
    // A simple autopilot used by the screenshot scenes: it plays the real rules, steering
    // for the nearest uncharted world (then home), slowing to scan, dodging rocks and Ember.
    autopilot() {
      const ship = state.ship;
      let target = null;
      let wantSpeed = 250;
      const open = state.planets.filter((p) => !p.charted);
      if (open.length > 0) {
        let best = Infinity;
        for (const planet of open) {
          const pos = planetPos(planet);
          const d = dist(ship.x, ship.y, pos.x, pos.y);
          if (d < best) { best = d; target = { x: pos.x, y: pos.y }; }
        }
        wantSpeed = Math.max(34, Math.min(250, best * 0.9));
      } else {
        target = { x: STATION.x, y: STATION.y };
        wantSpeed = Math.max(30, Math.min(220, dist(ship.x, ship.y, STATION.x, STATION.y) * 0.9));
      }
      // A crystal right on the way is worth the detour.
      if (open.length > 0) {
        for (const crystal of state.crystals) {
          if (!crystal.active) continue;
          const d = dist(ship.x, ship.y, crystal.x, crystal.y);
          if (d < 70) { target = { x: crystal.x, y: crystal.y }; wantSpeed = 120; break; }
        }
      }
      let dx = target.x - ship.x;
      let dy = target.y - ship.y;
      const dl = Math.hypot(dx, dy) || 1;
      dx /= dl;
      dy /= dl;
      // Steer toward the speed we want in the target's direction.
      let ax = dx * wantSpeed - ship.vx;
      let ay = dy * wantSpeed - ship.vy;
      // Keep clear of Ember and of rocks dead ahead.
      const starD = dist(ship.x, ship.y, STAR.x, STAR.y);
      if (starD < 190) {
        ax += ((ship.x - STAR.x) / starD) * 320;
        ay += ((ship.y - STAR.y) / starD) * 320;
      }
      for (const rock of state.asteroids) {
        const rd = dist(ship.x, ship.y, rock.x, rock.y);
        if (rd < 130) {
          const w = (130 - rd) / 130;
          ax += ((ship.x - rock.x) / rd) * 430 * w;
          ay += ((ship.y - rock.y) / rd) * 430 * w;
        }
      }
      const len = Math.hypot(ax, ay);
      if (len < 12) return { x: 0, y: 0 };
      return { x: ax / len, y: ay / len };
    },
  };
}

export { STEP };
