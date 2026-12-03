// Web Worker: simula el tiro completo (con fotogramas) fuera del hilo de dibujo.
import { GameState } from './game-state.js';
import { Simulator } from './engine.js';

self.onmessage = (e) => {
  const { id, state, shot, options } = e.data;
  try {
    const gs = GameState.restore(state);
    const sim = new Simulator(gs.table, gs.physics, gs.cueSpecs, options);
    const r = sim.simulate(gs.balls, shot, gs.cueIndex, { recordFrames: true });
    self.postMessage({ id, events: r.events, frames: r.frames, finalBalls: r.finalBalls, paths: r.paths, duration: r.duration });
  } catch (err) {
    self.postMessage({ id, error: String(err && err.stack || err) });
  }
};
