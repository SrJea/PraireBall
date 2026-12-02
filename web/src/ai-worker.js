// Web Worker: ejecuta la IA fuera del hilo de la interfaz.
import { GameState } from './game-state.js';
import { chooseShot } from './ai.js';

self.onmessage = (e) => {
  const { id, state, profile, options } = e.data;
  try {
    const gs = GameState.restore(state);
    const plan = chooseShot(gs, profile, { options, timeBudgetMs: 4000 });
    self.postMessage({ id, plan });
  } catch (err) {
    self.postMessage({ id, error: String(err && err.stack || err) });
  }
};
