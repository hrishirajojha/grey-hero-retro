import Phaser from 'phaser';
import { Boot, Preview } from './scenes/Boot';
import { Title } from './scenes/Title';
import { HowTo } from './scenes/HowTo';
import { Story, Clear, GameOver, End, HUD } from './scenes/Cards';
import Level from './scenes/Level';
import { BossIntro } from './scenes/BossIntro';
import { W, H, state, newGame, bus } from './config';
import { unlock } from './audio';

// On touch devices, keep side bars wide enough for the D-pad and buttons
// Fit 16:9 inside the safe-area box (#game-root is inset by env(safe-area-inset-*))
function fit(game) {
  const root = game.scale.parent || document.body;
  const vw = root.clientWidth || window.innerWidth; const vh = root.clientHeight || window.innerHeight;
  const z = Math.min(vw / W, vh / H);
  const zi = Math.floor(z);
  const zoom = zi >= 1 && zi / z >= 0.86 ? zi : z;
  game.scale.setZoom(zoom);
  game.scale.refresh();
  bus.emit('layout', { bar: (vw - W * zoom) / 2 });
}

export function createGame(parent) {
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent, width: W, height: H, backgroundColor: '#16110F',
    pixelArt: true, roundPixels: true, antialias: false,
    scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.CENTER_BOTH },
    input: { activePointers: 4 }, fps: { target: 60, smoothStep: true },
    scene: [Boot, Title, HowTo, Story, BossIntro, Level, HUD, Clear, GameOver, End, Preview],
  });
  let raf = 0;
  const onResize = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => fit(game)); };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
  document.addEventListener('fullscreenchange', onResize);
  const onVis = () => {
    if (!document.hidden) return;
    const lv = game.scene.getScene('Level');
    if (lv && lv.scene.isActive() && !lv.demo && !lv.cleared && !lv.frozen) lv.pause(true);
  };
  document.addEventListener('visibilitychange', onVis);
  game.events.once('ready', onResize);
  const un = () => unlock();
  ['pointerdown', 'keydown', 'touchstart'].forEach((e) => window.addEventListener(e, un, { passive: true }));
  window.__DHISH = {
    game, state,
    go: (level, startAt) => {
      newGame(); state.level = level;
      game.scene.getScenes(true).forEach((s) => { if (s.scene.key !== 'Level') s.scene.stop(); });
      const lv = game.scene.getScene('Level');
      if (lv.scene.isActive() || lv.scene.isPaused()) lv.scene.restart({ level, startAt }); else game.scene.start('Level', { level, startAt });
    },
    scene: () => game.scene.getScenes(true).map((s) => s.scene.key),
  };
  game.cleanup = () => {
    window.removeEventListener('resize', onResize); window.removeEventListener('orientationchange', onResize);
    ['pointerdown', 'keydown', 'touchstart'].forEach((e) => window.removeEventListener(e, un));
  };
  return game;
}
