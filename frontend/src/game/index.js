import Phaser from 'phaser';
import { Boot, Preview } from './scenes/Boot';
import { Title } from './scenes/Title';
import { HowTo } from './scenes/HowTo';
import { Story, Clear, GameOver, End, HUD } from './scenes/Cards';
import Level from './scenes/Level';
import { BossIntro } from './scenes/BossIntro';
import { W, H, state, newGame, bus, isTouch } from './config';
import { unlock } from './audio';

// On touch devices, keep side bars wide enough for the D-pad and buttons
function fit(game) {
  const vw = window.innerWidth; const vh = window.innerHeight;
  const side = isTouch() ? Math.min(170, Math.max(112, vw * 0.15)) : 0;
  const z = Math.min((vw - side * 2) / W, vh / H);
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
  const onResize = () => fit(game);
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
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
