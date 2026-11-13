# DHISHKYAON! — PRD

## Original problem statement
Polished browser game "DHISHKYAON!": a Contra-style side-scrolling run-and-gun in 16-bit pixel art styled like a 1970s Bollywood poster. An older, grey-bearded legend in a three-piece suit takes on a Bombay smuggling gang. Shots are comic word bubbles. Runs on desktop (keyboard) and mobile (touch) at 60fps. Full spec: hero sprite processing and atlas, 4 levels (Dock 7, Local Train with the Gold Tanker mid-boss, Textile Mill vertical climb, Mirror Den with Seth Kaalidas), energy meter, pickups, story cards, HUD, title/how-to/game over/end screens, Web Audio chiptune and SFX.

User choices: share link = window.location.origin + ?utm_source=share&utm_medium=score. Extra-forgiving final boss: he keeps his damage when you lose a life; a game over continues from the start of the current phase with 3 lives. Landscape-only on phones (rotate screen). Hidden level select (type DHISH or tap the title 5x). Hitboxes about 70% of the sprite. Sprite preview. Lightweight assets. Attract mode after 15s idle.

## Architecture
- React shell (App.js): Phaser canvas, DOM touch controls (D-pad, JUMP, FIRE), rotate overlay
- Phaser 3 game in /frontend/src/game: config, input, audio (Web Audio synth), art (procedural pixel art), physics, hero, enemies, bosses, levels, scenes (Boot/Preview, Title, HowTo, Story/Clear/GameOver/End/HUD, Level)
- Assets: /public/assets/hero_atlas.png+json (processed by /app/scripts/process_sprites.py), boss.png (AI-generated, processed by scripts/boss.py)
- Icons: /app/scripts/make_icons.py → favicon.ico/16/32, apple-touch-icon, icon-192/512, manifest.json
- No backend usage. Debug API: window.__DHISH (go(level, startAt), state, scene())

## Implemented
- 2026-06: Full MVP: all 4 levels, both bosses, energy, pickups, power-ups, story/clear/game-over/end cards, share, high score, attract demo, level select, sprite preview, touch controls, rotate overlay
- 2026-06: Testing agent fixed scene-reuse flag bugs (Story/Title), a crash in the boss continue, and stale per-level state
- 2026-06: Desktop controls remapped: A/D move, W jump (climbs ladders), S crouch/climb down, J/Space fire, hold K aim up (K+A/D diagonal), Enter pause, M mute. Arrow keys also work. Menus use W/Up and S/Down
- 2026-06: HOW TO PLAY redesigned into 2 pages (keycaps → mini hero sprite → label; pickups 2x2 and tips; touch version shows the on-screen buttons)
- 2026-06: Favicon and app icons + manifest; page title and theme-color set
- 2026-06: On touch devices, the game canvas leaves side bars (112–170px each); the D-pad sits in the left bar and the JUMP/FIRE buttons stack in the right bar, sized to the bar (buttons at least 64px), so controls never cover gameplay
- 2026-06: Left-hand mode (SWAP button in the D-pad bar, saved in localStorage 'dhish_lefty'); poster-style SETH KAALIDAS boss intro card with a dramatic sting (BossIntro scene, before the Mirror Den, skippable); vibration via navigator.vibrate on punch hits, getting hurt or knocked down, and mirror shatters (Android only)
- 2026-06: Goon chatter system (game/chatter.js): pools for spotting the hero (with extra lines per level), attacking/throwing, getting hit but surviving, defeat and hitting the hero. Cream 1.5s bubbles; each goon speaks at most once, each pool at most once every 4s, max 2 goon bubbles on screen, no line repeated twice in a row. Seth has 7 rotating taunts (every 6–8s) plus phase-2/3 lines
- 2026-06: Levels shortened (Dock about 2400px, Train 6 cars with at most 4 wires, Mill 17 rows with 3 ladders and 2 vents, Seth HP 13 with mirrors breaking at 10/7/4), energy drains every 3s, story cards are 2 lines and auto-advance at 2.5s, LEVEL CLEAR shows for 1.5s, max 4 enemies on screen. SAVE POSTER on the end card (1080x1350 PNG). Boss-defeat freeze-frame (HUD hidden)
- 2026-06: Gold Tanker rework: 1s "SHOOT THE WHEELS!" freeze banner with arrows; big wheels on the road level with the roof (straight and crouch shots both hit); blinking outlines and per-wheel HP bars; 3 wheels x 5 hits (0.4s cooldown per wheel); destroyed wheels fly off and the truck tilts; body hits clang with a spark; a thug throws low (JUMP!) and high (DUCK!) crates after a 0.8s warning. HOW TO PLAY tip added
- 2026-06: Mobile joystick: 8 equal 45° zones with a 15% dead zone; any horizontal push over 30% moves; up-diagonals run while aiming; down-diagonals run without crouching; the knob follows the finger. Speedrun timer (RUN TIME / BEST TIME on the end card and poster, best saved only for full runs)
- 2026-06: Mill top layout: top platform 24px below the HUD and exit fully visible; camera look-ahead keeps the hero at about 68% screen height. Mobile polish: 16:9 fit inside the safe area (integer scale when close), viewport/visualViewport/fullscreen resize, browser gestures blocked, FULLSCREEN button on the title (iOS shows an Add to Home Screen hint), touch controls at 35%/60% opacity (JUMP 76px, FIRE 96px, 18px margins), 48px-class menu tap targets on touch, large HUD pause/mute hit areas, auto-pause on tab hide with TAP TO RESUME, halved particles on touch, 10ms vibration on jump/hit/hurt
- The END CARD debug entry no longer saves a fake high score. Touch pointer capture is now error-safe

- 2026-06: Vada pav replaced by a kheer bowl pickup (animated steam, slurp+blip sound, 3 random hero lines, HOW TO PLAY updated). 4 hero voice clips (/public/assets/voice/dialogue_1,2,3,5.mp3; clip 4 removed 2026-06, Seth defeat has no voice line, preloaded, decoded on audio unlock) with poster speech bubbles (game/dialogue.js): Clear cards for levels 1-3 wait for the clip + 0.5s (key/tap skips), End card. Music ducks to 20%; other bubbles suppressed while a clip plays. 'Built with Emergent' badge (title, pause, end). SHARE SCORE/SHARE GAME on End and Game Over, SHARE GAME on title (game/share.js: native share on touch, otherwise the DOM SharePanel in App.js with WhatsApp/X/Copy link)
- 2026-06: Hero barks (Level.bark): 25% of goon kills -> 'SAAT CRORE!' + bark_saat_crore.mp3; combo of 3 kills in 2s -> 'AAG!' + bark_aag.mp3 + 0.5s pixel flames; chai pickup -> 'AAG!' + bark_aag.mp3; level start -> 'Deviyon aur sajjanon…' (text only). Bubbles 1.2s, music ducked to 40%, max one every 5s, the same voice bark never twice in a row, blocked during voices, Seth taunts and kheer bubbles; cleared on level clear and Seth defeat.

- 2026-06: Game-start line: PLAY on title plays bark_main_amitabh.mp3 with a poster bubble 'Haanji, main Amitabh Bachchan bol raha hoon' (music ducked to 30%); intro story starts after it ends. playVoice now waits up to 1.5s for a clip still decoding (first tap on iOS).

- 2026-06: Flame combo bonus: every 3-kills-in-2s combo gives +300 with a big 'AAG COMBO x3 / +300' pop-up and flames (AAG voice still follows bark rules). Fixed Title intro-line callback running after the Title scene was left.

- 2026-06: Title screen logo now reads 'SHEHENSHAH' (game name elsewhere stays DHISHKYAON!). GAME OVER headline 'PICTURE ABHI BAAKI HAI' + '(the film isn't over yet)' removed, replaced by 'DON KO PAKDNA MUSHQIL HI NAHI / NAMUMKIN HAI'.

- 2026-06: Renamed game to SHEHENSHAH in browser tab, meta description, manifest name/short_name, application-name + apple-mobile-web-app-title, share messages, score poster title/file name, rotate-phone note. In-game punch bubbles and Seth-defeat shout stay 'DHISHKYAON!'.

- 2026-06: Title intro stamp: on first title load per session a big 'SHEHENSHAH!' stamp slams in (screen shake + synthesized drum hit sfx.drum), then flies up into the logo.

- 2026-06: Mobile-only jump tuning (hero.js, this.mob = isTouch() && !demo): full jump every tap with vy 409 (~+36% height, ~89px vs desktop ~66px), fall gravity 1050, coyote 0.09s, jump buffer 0.16s. Desktop jump unchanged (352, release cut to -140).

## Backlog
- P1: Real-device mobile playtest for touch feel and controls overlapping the hero
- P2: Online leaderboard; extra difficulty modes; more goon variety
