// Short vibration feedback on supporting phones (Android; iOS Safari ignores it)
let last = 0;
export function buzz(pattern = 15) {
  if (typeof navigator === 'undefined' || !navigator.vibrate) return;
  if (!window.matchMedia('(pointer: coarse)').matches) return;
  const t = performance.now();
  if (typeof pattern === 'number' && pattern < 30 && t - last < 70) return;
  last = t;
  try { navigator.vibrate(pattern); } catch (_) { /* ignore */ }
}
