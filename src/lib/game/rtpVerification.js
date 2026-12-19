// In-memory public round information only. Never publish unrevealed cards.
// useGame publishes the current flop's odds here; the operator panel subscribes
// so it can render the justification for the hand in play.
let _snapshot = null;
const _subscribers = new Set();

export function publishRtpSnapshot(snapshot) {
  _snapshot = snapshot;
  _subscribers.forEach(fn => { try { fn(snapshot); } catch {} });
}

export function getRtpSnapshot() {
  return _snapshot;
}

export function subscribeRtpSnapshot(fn) {
  _subscribers.add(fn);
  return () => { _subscribers.delete(fn); };
}