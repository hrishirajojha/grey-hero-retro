// Builds a 1080x1350 (4:5) poster PNG of the player's score from in-game pixel art
import { C, pad } from './config';

function crisp(ctx, img, sx, sy, sw, sh, dx, dy, dw, dh) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function poster(scene, score, hi, time) {
  const W = 1080; const H = 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const burst = scene.textures.get('sunburst').getSourceImage();
  const grain = scene.textures.get('grain').getSourceImage();
  // background: 270px tall sunburst scaled x5 to fill height, centred
  crisp(x, burst, 0, 0, 480, 270, (W - 2400) / 2, 0, 2400, 1350);
  x.globalAlpha = 0.45; crisp(x, grain, 0, 0, 480, 270, (W - 2400) / 2, 0, 2400, 1350); x.globalAlpha = 1;
  // hero
  const f = scene.textures.getFrame('hero', 'hero_front_point_big');
  const s = 6; const hw = f.cutWidth * s; const hh = f.cutHeight * s;
  crisp(x, f.source.image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, (W - hw) / 2, 1130 - hh, hw, hh);
  // title
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '170px "Rozha One"'; x.lineJoin = 'round';
  x.fillStyle = C.black; x.fillText('DHISHKYAON!', W / 2 + 12, 182);
  x.lineWidth = 22; x.strokeStyle = C.red; x.strokeText('DHISHKYAON!', W / 2, 170);
  x.fillStyle = C.marigold; x.fillText('DHISHKYAON!', W / 2, 170);
  x.font = '30px "Press Start 2P"'; x.fillStyle = C.black; x.fillText('THE LEGEND IS BACK.', W / 2, 290);
  // score banner
  x.fillStyle = C.black; x.fillRect(0, 1110, W, 170);
  x.fillStyle = C.marigold; x.fillRect(0, 1110, W, 8); x.fillRect(0, 1272, W, 8);
  x.font = '30px "Press Start 2P"'; x.fillStyle = C.paper; x.fillText('I BEAT SETH KAALIDAS WITH', W / 2, 1160);
  x.font = '64px "Press Start 2P"'; x.fillStyle = C.marigold; x.fillText(`${pad(score)} PTS`, W / 2, 1230);
  x.font = '22px "Press Start 2P"'; x.fillStyle = C.black;
  x.fillText(`TIME ${time}   HIGH SCORE ${pad(hi)}`, W / 2, 1310);
  x.font = '18px "Press Start 2P"'; x.fillText('Made with Emergent', W / 2, 1338);
  return c;
}

export async function savePoster(scene, score, hi, time) {
  const c = poster(scene, score, hi, time);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const file = new File([blob], `dhishkyaon-${score}.png`, { type: 'image/png' });
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'DHISHKYAON!', text: `I scored ${score} in DHISHKYAON! in ${time}` }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'saved';
}
