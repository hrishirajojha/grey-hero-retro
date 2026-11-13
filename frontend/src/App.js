import { useEffect, useRef, useState } from 'react';
import '@/App.css';
import { setTouch } from '@/game/input';
import { bus, isTouch, ui } from '@/game/config';

// Stop the browser from zooming, scrolling or opening menus during play
function useNoGestures() {
  useEffect(() => {
    const block = (e) => { if (e.cancelable) e.preventDefault(); };
    const opts = { passive: false };
    document.addEventListener('touchmove', block, opts);
    document.addEventListener('gesturestart', block, opts);
    document.addEventListener('dblclick', block, opts);
    document.addEventListener('contextmenu', block, opts);
    let last = 0;
    const noDoubleTap = (e) => { const t = Date.now(); if (t - last < 320 && e.cancelable && !e.target.closest('button, a')) e.preventDefault(); last = t; };
    document.addEventListener('touchend', noDoubleTap, opts);
    return () => { ['touchmove', 'gesturestart', 'dblclick', 'contextmenu'].forEach((n) => document.removeEventListener(n, block, opts)); document.removeEventListener('touchend', noDoubleTap, opts); };
  }, []);
}

function useGame(ref) {
  useEffect(() => {
    let game = null; let cancelled = false;
    const fonts = Promise.all([document.fonts.load('8px "Press Start 2P"'), document.fonts.load('40px "Rozha One"')]).catch(() => null);
    const timeout = new Promise((r) => setTimeout(r, 3000));
    Promise.race([fonts, timeout]).then(() => import('@/game')).then(({ createGame }) => {
      if (cancelled || !ref.current) return;
      game = createGame(ref.current);
    });
    return () => { cancelled = true; if (game) { game.cleanup(); game.destroy(true); } };
  }, [ref]);
}

// Analog stick read as 8 equal 45° zones, 15% dead zone, >30% horizontal always moves
const STICK_KEYS = ['left', 'right', 'up', 'down', 'diag', 'climb'];
function stickState(dx, dy, r) {
  const out = Object.fromEntries(STICK_KEYS.map((k) => [k, false]));
  if (Math.hypot(dx, dy) < r * 0.15) return out;
  const s = Math.round((((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360) / 45) % 8;
  const horiz = [0, 1, 3, 4, 5, 7].includes(s) || Math.abs(dx) > r * 0.3;
  out.left = horiz && dx < 0; out.right = horiz && dx > 0;
  out.up = [5, 6, 7].includes(s);
  out.down = s === 2 && !horiz;
  out.diag = out.up && horiz;
  out.climb = s === 6 && !horiz;
  return out;
}

function DPad() {
  const ref = useRef(null); const active = useRef(false);
  const [knob, setKnob] = useState([0, 0]);
  const apply = (st) => STICK_KEYS.forEach((k) => setTouch(k, st[k]));
  const handle = (e) => {
    const b = ref.current.getBoundingClientRect(); const r = b.width / 2;
    const dx = e.clientX - (b.left + r); const dy = e.clientY - (b.top + r);
    const d = Math.hypot(dx, dy); const k = d > r * 0.6 ? (r * 0.6) / d : 1;
    setKnob([dx * k, dy * k]);
    apply(stickState(dx, dy, r));
  };
  const down = (e) => { e.preventDefault(); active.current = true; handle(e); try { ref.current.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ } };
  const up = (e) => { e.preventDefault(); active.current = false; setKnob([0, 0]); apply(stickState(0, 0, 1)); };
  return (
    <div ref={ref} className={`dpad ${knob[0] || knob[1] ? 'on' : ''}`} data-testid="touch-dpad" onPointerDown={down} onPointerMove={(e) => active.current && handle(e)} onPointerUp={up} onPointerCancel={up}>
      <span className="dp u" /><span className="dp d" /><span className="dp l" /><span className="dp r" />
      <span className="knob" data-testid="touch-dpad-knob" style={{ transform: `translate(calc(-50% + ${knob[0]}px), calc(-50% + ${knob[1]}px))` }} />
    </div>
  );
}

function Btn({ name, label, className }) {
  const [on, setOn] = useState(false);
  const press = (v) => (e) => { e.preventDefault(); setOn(v); setTouch(name, v); if (v) { try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ } } };
  return (
    <button type="button" className={`tbtn ${className} ${on ? 'on' : ''}`} data-testid={`touch-${name}-button`}
      onPointerDown={press(true)} onPointerUp={press(false)} onPointerCancel={press(false)} onContextMenu={(e) => e.preventDefault()}>{label}</button>
  );
}

function TouchControls() {
  const [show, setShow] = useState(false);
  const [lefty, setLefty] = useState(() => localStorage.getItem('dhish_lefty') === '1');
  const swap = (e) => { e.preventDefault(); const v = !lefty; setLefty(v); localStorage.setItem('dhish_lefty', v ? '1' : '0'); };
  useEffect(() => {
    const f = (v) => setShow(v && isTouch());
    bus.on('gameplay', f);
    return () => { bus.off('gameplay', f); };
  }, []);
  if (!show) return null;
  return (
    <div className={`touch ${lefty ? 'lefty' : ''}`} data-testid="touch-controls">
      <button type="button" className="swap" data-testid="touch-swap-hands-button" onPointerUp={swap} aria-label="Swap controls for left or right hand">
        {lefty ? 'LEFTY' : 'RIGHTY'}<br />SWAP
      </button>
      <DPad />
      <div className="tbtns"><Btn name="jump" label="JUMP" className="jump" /><Btn name="fire" label="FIRE" className="fire" /></div>
    </div>
  );
}

function FullscreenButton() {
  const [show, setShow] = useState(false); const [hint, setHint] = useState(false);
  useEffect(() => { const f = (v) => { setShow(v); if (!v) setHint(false); }; bus.on('title', f); return () => bus.off('title', f); }, []);
  if (!show || document.fullscreenElement) return null;
  const canFs = !!(document.documentElement.requestFullscreen && document.fullscreenEnabled);
  const go = async (e) => {
    e.stopPropagation();
    if (!canFs) { setHint((h) => !h); return; }
    try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); if (window.screen.orientation && window.screen.orientation.lock) await window.screen.orientation.lock('landscape').catch(() => {}); } catch (_) { setHint(true); }
  };
  return (
    <>
      <button type="button" className="fs" data-testid="fullscreen-button" onPointerUp={go}>FULLSCREEN</button>
      {hint && <div className="fs-hint" data-testid="fullscreen-ios-hint">Tap Share, then "Add to Home Screen" to play fullscreen.</div>}
    </>
  );
}

// Desktop / no Web Share fallback: WhatsApp, X and Copy link
function SharePanel() {
  const [data, setData] = useState(null); const [copied, setCopied] = useState(false);
  useEffect(() => { const f = (d) => { setCopied(false); setData(d); }; bus.on('share', f); return () => bus.off('share', f); }, []);
  useEffect(() => {
    if (!data) return undefined;
    const k = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  if (!data) return null;
  const close = () => { setData(null); setTimeout(() => { ui.shareOpen = false; }, 80); };
  const copy = async () => {
    try { await navigator.clipboard.writeText(data.url); } catch (_) {
      const ta = document.createElement('textarea'); ta.value = data.url; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
    setCopied(true);
  };
  const q = encodeURIComponent(data.text);
  const stop = (e) => e.stopPropagation();
  return (
    <div className="share-bg" data-testid="share-panel-backdrop" onPointerDown={stop} onPointerUp={(e) => { stop(e); if (e.target === e.currentTarget) close(); }}>
      <div className="share" data-testid="share-panel" role="dialog" aria-label="Share">
        <p className="share-h">SHARE</p>
        <a className="share-b wa" data-testid="share-whatsapp-link" href={`https://wa.me/?text=${q}`} target="_blank" rel="noopener noreferrer">WHATSAPP</a>
        <a className="share-b x" data-testid="share-x-link" href={`https://twitter.com/intent/tweet?text=${q}`} target="_blank" rel="noopener noreferrer">X / TWITTER</a>
        <button type="button" className="share-b cp" data-testid="share-copy-link-button" onClick={copy}>{copied ? 'COPIED!' : 'COPY LINK'}</button>
        <button type="button" className="share-x" data-testid="share-close-button" onClick={close} aria-label="Close">CLOSE</button>
      </div>
    </div>
  );
}

function RotateOverlay() {
  const [portrait, setPortrait] = useState(false);
  useEffect(() => {
    const f = () => {
      const p = isTouch() && window.innerHeight > window.innerWidth;
      setPortrait(p);
      const g = window.__DHISH && window.__DHISH.game;
      if (g && g.loop) { if (p) g.loop.sleep(); else g.loop.wake(); }
    };
    f(); window.addEventListener('resize', f); window.addEventListener('orientationchange', f);
    return () => { window.removeEventListener('resize', f); window.removeEventListener('orientationchange', f); };
  }, []);
  if (!portrait) return null;
  return (
    <div className="rotate" data-testid="rotate-overlay">
      <div className="phone"><div className="screen" /></div>
      <p>ROTATE YOUR PHONE</p>
      <small>DHISHKYAON! plays in landscape</small>
    </div>
  );
}

export default function App() {
  const ref = useRef(null);
  useGame(ref);
  useNoGestures();
  return (
    <div className="shell" data-testid="game-shell">
      <div ref={ref} id="game-root" data-testid="game-canvas-container" />
      <TouchControls />
      <FullscreenButton />
      <SharePanel />
      <RotateOverlay />
    </div>
  );
}
