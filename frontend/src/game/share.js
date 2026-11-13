import { bus, isTouch, ui } from './config';

export const shareLink = (kind) => `${window.location.origin}?utm_source=share&utm_medium=${kind}`;

// Native share sheet on phones; otherwise the WhatsApp / X / Copy link panel (App.js)
export async function share(kind, score = 0) {
  if (ui.shareOpen) return;
  const url = shareLink(kind);
  const text = kind === 'score'
    ? `I scored ${score} in DHISHKYAON! 🥊 The legend is back. Can you beat me? ${url}`
    : `This retro desi action game is crazy 🔥 Play DHISHKYAON! ${url}`;
  if (isTouch() && navigator.share) {
    try { await navigator.share({ title: 'DHISHKYAON!', text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  ui.shareOpen = true;
  bus.emit('share', { text, url });
}
