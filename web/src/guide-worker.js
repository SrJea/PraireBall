// Web Worker: simula el golpe para la guía sin bloquear el dibujo.
import { GameState } from './game-state.js';
import { physical } from './aim-guide.js';

self.onmessage = (e) => {
  const { id, state, shot, options } = e.data;
  try {
    const gs = GameState.restore(state);
    const p = physical(gs, shot, options, 4);
    self.postMessage({ id, cue: p.cue, object: p.object, objectID: p.objectID });
  } catch (err) {
    self.postMessage({ id, error: String(err && err.stack || err) });
  }
};
