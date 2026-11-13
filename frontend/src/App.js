import { useEffect, useRef, useState } from 'react';
import '@/App.css';
import { setTouch } from '@/game/input';
import { bus, isTouch } from '@/game/config';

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

function DPad() {
  const ref = useRef(null);
  const set = (l, r, u, d) => { setTouch('left', l); setTouch('right', r); setTouch('up', u); setTouch('down', d); };
  const handle = (e) => {
    const b = ref.current.getBoundingClientRect();
    const dx = e.clientX - (b.left + b.width / 2); const dy = e.clientY - (b.top + b.height / 2);
    if (Math.hypot(dx, dy) < 12) { set(false, false, false, false); return; }
    const a = Math.atan2(dy, dx) * 180 / Math.PI;
    const s = Math.round(((a + 360) % 360) / 45) % 8;
    set([3, 4, 5].includes(s), [7, 0, 1].includes(s), [5, 6, 7].includes(s), [1, 2, 3].includes(s));
  };
  const down = (e) => { e.preventDefault(); handle(e); try { ref.current.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ } };
  const up = (e) => { e.preventDefault(); set(false, false, false, false); };
  return (
    <div ref={ref} className="dpad" data-testid="touch-dpad" onPointerDown={down} onPointerMove={(e) => e.buttons && handle(e)} onPointerUp={up} onPointerCancel={up}>
      <span className="dp u" /><span className="dp d" /><span className="dp l" /><span className="dp r" /><span className="dp c" />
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
  const [bar, setBar] = useState(130);
  const [lefty, setLefty] = useState(() => localStorage.getItem('dhish_lefty') === '1');
  const swap = (e) => { e.preventDefault(); const v = !lefty; setLefty(v); localStorage.setItem('dhish_lefty', v ? '1' : '0'); };
  useEffect(() => {
    const f = (v) => setShow(v && isTouch()); const l = (d) => setBar(d.bar);
    bus.on('gameplay', f); bus.on('layout', l);
    return () => { bus.off('gameplay', f); bus.off('layout', l); };
  }, []);
  if (!show) return null;
  const pad = Math.max(96, Math.min(150, bar - 12));
  const btn = Math.max(64, Math.min(88, bar - 20));
  const style = { '--bar': `${bar}px`, '--pad': `${pad}px`, '--btn': `${btn}px` };
  return (
    <div className={`touch ${lefty ? 'lefty' : ''}`} data-testid="touch-controls" style={style}>
      <button type="button" className="swap" data-testid="touch-swap-hands-button" onPointerUp={swap} aria-label="Swap controls for left or right hand">
        {lefty ? 'LEFTY' : 'RIGHTY'}<br />SWAP
      </button>
      <DPad />
      <div className="tbtns"><Btn name="jump" label="JUMP" className="jump" /><Btn name="fire" label="FIRE" className="fire" /></div>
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
  return (
    <div className="shell" data-testid="game-shell">
      <div ref={ref} id="game-root" data-testid="game-canvas-container" />
      <TouchControls />
      <RotateOverlay />
    </div>
  );
}
