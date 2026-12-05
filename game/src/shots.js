// The screenshot scenes behind ?shot=start|play|explore|end. Each one plays the real rules
// forward from a fresh world for a fixed number of seconds, steered by the world's own
// autopilot, so the frame is what a real game looks like and the same seed always gives
// the same frame. The end scene plays until the mission is actually won.
import { STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const EXPLORE_SECONDS = 14;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/**
 * Set `world` to the named scene (start, play, explore or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'explore' && name !== 'end') {
    for (let t = 0; t < START_SECONDS; t += SAMPLE) world.step(SAMPLE, { x: 0, y: 0 });
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    for (let t = 0; t < END_LIMIT_SECONDS; t += SAMPLE) {
      const events = world.step(SAMPLE, world.autopilot());
      if (events & EVENT_WIN) break;
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.credits };
  }
  const limit = name === 'explore' ? EXPLORE_SECONDS : PLAY_SECONDS;
  for (let t = 0; t < limit; t += SAMPLE) {
    const events = world.step(SAMPLE, world.autopilot());
    if (events & (EVENT_WIN | EVENT_OVER)) break;
  }
  const over = world.state.outcome !== 'playing';
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.credits };
}
