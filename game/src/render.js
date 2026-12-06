// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Canvas shapes and text for the star system, HUD and panels.
import { FIELD, FONT, PALETTE, SITES, STAR, STORM, WIN_CREDITS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 30, bottom: 66 };

/** Shorten a log line to fit the panel, cutting at a word boundary. */
function trunc(line) {
  if (line.length <= 50) return line;
  const cut = line.slice(0, 47);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 20 ? cut.slice(0, lastSpace) : cut) + '…';
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const creditsLabel = cachedLabel('◈ ');
  const oreLabel = cachedLabel('Ore ');
  const sitesLabel = cachedLabel('Sites ');
  const finalLabel = cachedLabel('Credits ');
  const bestLabel = cachedLabel('Best ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function bar(x, y, w, h, frac, color, bg) {
    context.fillStyle = bg;
    context.fillRect(x, y, w, h);
    context.fillStyle = color;
    context.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  }

  function drawField(state) {
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Nebulae: three soft coloured washes.
    const nebulae = [
      [220, 540, 260, 'rgba(79, 195, 247, 0.07)'],
      [1060, 480, 240, 'rgba(201, 138, 214, 0.07)'],
      [900, 120, 220, 'rgba(88, 201, 138, 0.06)'],
    ];
    for (const [nx, ny, nr, col] of nebulae) {
      const g = context.createRadialGradient(nx, ny, 0, nx, ny, nr);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = g;
      context.fillRect(nx - nr, ny - nr, nr * 2, nr * 2);
    }
    // Stars.
    for (const s of state.stars) {
      context.fillStyle = `rgba(238, 241, 245, ${0.35 + 0.3 * Math.abs(Math.sin(state.elapsed + s.tw))})`;
      context.fillRect(s.x, s.y, s.r, s.r);
    }
    // The star and its storm ring.
    const sg = context.createRadialGradient(STAR.x, STAR.y, 0, STAR.x, STAR.y, STAR.radius * 3);
    sg.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
    sg.addColorStop(0.4, 'rgba(255, 120, 60, 0.18)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = sg;
    context.fillRect(STAR.x - 160, STAR.y - 160, 320, 320);
    context.fillStyle = '#ffbe5a';
    context.beginPath();
    context.arc(STAR.x, STAR.y, STAR.radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(229, 83, 75, 0.7)';
    context.setLineDash([10, 8]);
    context.lineWidth = 2;
    context.beginPath();
    context.arc(STORM.x, STORM.y, STORM.radius, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    text('SOLAR STORM', STORM.x, STORM.y - STORM.radius - 8, 13, PALETTE.danger, 'center');

    // Sites.
    for (let i = 0; i < SITES.length; i += 1) {
      const s = SITES[i];
      const surveyed = state.surveyed[i];
      context.fillStyle = s.color;
      context.beginPath();
      context.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      context.fill();
      if (s.kind === 'gas' || s.kind === 'planet') {
        context.strokeStyle = s.ring;
        context.lineWidth = 4;
        context.beginPath();
        context.ellipse(s.x, s.y, s.radius + 16, (s.radius + 16) * 0.32, -0.4, 0, Math.PI * 2);
        context.stroke();
      }
      if (s.kind === 'station' || s.kind === 'outpost' || s.kind === 'wreck') {
        context.strokeStyle = '#eef1f5';
        context.lineWidth = 2;
        context.strokeRect(s.x - s.radius * 0.7, s.y - 6, s.radius * 1.4, 12);
      }
      // Survey ring.
      context.strokeStyle = surveyed ? '#58c98a' : 'rgba(238,241,245,0.55)';
      context.lineWidth = 2;
      context.setLineDash([6, 6]);
      context.beginPath();
      context.arc(s.x, s.y, s.radius + 60, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      text(s.name, s.x, s.y - s.radius - 12, 17, PALETTE.text, 'center');
      text(surveyed ? '✓ CHARTED' : '? UNSURVEYED', s.x, s.y + s.radius + 22, 13, surveyed ? '#58c98a' : PALETTE.gold, 'center');
      if (state.surveyTarget === i && state.surveyProgress > 0) {
        const w = 90;
        bar(s.x - w / 2, s.y + s.radius + 34, w, 8, state.surveyProgress / s.surveySeconds, PALETTE.gold, '#2a3554');
        text('SURVEYING…', s.x, s.y + s.radius + 58, 13, PALETTE.gold, 'center');
      }
    }

    // Asteroids.
    for (const a of state.asteroids) {
      if (!a.active) continue;
      context.fillStyle = '#8b93a3';
      context.beginPath();
      for (let v = 0; v < a.verts.length; v += 1) {
        const ang = a.rot + (v / a.verts.length) * Math.PI * 2;
        const rr = a.r * a.verts[v];
        const px = a.x + Math.cos(ang) * rr;
        const py = a.y + Math.sin(ang) * rr;
        if (v === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      if (a.ore > 0) {
        context.fillStyle = PALETTE.gold;
        context.beginPath();
        context.arc(a.x, a.y, 3.5, 0, Math.PI * 2);
        context.fill();
      }
    }

    // Ship.
    const ship = state.ship;
    if (ship.invulnerable === 0 || Math.floor(ship.invulnerable * 10) % 2 === 1) {
      context.save();
      context.translate(ship.x, ship.y);
      context.rotate(ship.angle);
      if (ship.thrusting) {
        context.fillStyle = '#ff9a3d';
        context.beginPath();
        context.moveTo(-12, 6);
        context.lineTo(-24 - Math.random() * 6, 0);
        context.lineTo(-12, -6);
        context.closePath();
        context.fill();
      }
      context.fillStyle = '#4fc3f7';
      context.beginPath();
      context.moveTo(18, 0);
      context.lineTo(-12, 11);
      context.lineTo(-6, 0);
      context.lineTo(-12, -11);
      context.closePath();
      context.fill();
      context.fillStyle = '#eef1f5';
      context.beginPath();
      context.arc(4, 0, 3.5, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // Top bar.
    context.fillStyle = 'rgba(18, 24, 46, 0.85)';
    context.fillRect(0, 0, FIELD.width, 64);
    text(creditsLabel(state.credits) + ' cr', 24, 16, 28, PALETTE.gold, 'left');
    text(oreLabel(state.ore) + ' ore', 230, 16, 28, PALETTE.text, 'left');
    text(sitesLabel(state.surveyed.filter(Boolean).length + ' / ' + SITES.length), 420, 16, 28, PALETTE.text, 'left');
    // Fuel and hull bars, right side.
    text('FUEL', 880, 16, 18, PALETTE.fuel, 'left');
    bar(940, 16, 130, 16, state.ship.fuel / 100, PALETTE.fuel, '#2a3554');
    text('HULL', 880, 40, 18, PALETTE.hull, 'left');
    bar(940, 40, 130, 16, state.ship.hull / 100, state.ship.hull < 30 ? PALETTE.danger : PALETTE.hull, '#2a3554');
    text(Math.floor(state.elapsed) + 's', 1120, 16, 22, PALETTE.muted, 'left');

    // Discovery log, bottom-left panel.
    context.fillStyle = 'rgba(18, 24, 46, 0.85)';
    context.fillRect(16, FIELD.height - 138, 430, 122);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(16, FIELD.height - 138, 430, 122);
    text('DISCOVERY LOG', 28, FIELD.height - 128, 15, PALETTE.gold, 'left');
    for (let i = 0; i < state.log.length; i += 1) {
      text(trunc(state.log[i]), 28, FIELD.height - 104 + i * 20, 14, PALETTE.log, 'left');
    }
    // Hint line, bottom-right.
    text('WASD / arrows thrust · Space brake · E mine / dock / sell · click to fly to a point · P pause', FIELD.width - 20, FIELD.height - 26, 14, PALETTE.muted, 'right');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(18, 24, 46, 0.95)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 22, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'Chart the Shattered Belt: survey all 6 sites and bank ' + WIN_CREDITS + ' credits.',
    'Mine asteroids (hold E), sell ore at Kestrel Outpost (E),',
    'scoop fuel at Halcyon, and keep clear of the solar storm.',
    'WASD thrust · Space brake · click to fly · P pause',
    '',
  ];
  const PAUSED_LINES = ['The Belt will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best) + ' credits';
      drawPanel('ASTRA DRIFT', TITLE_LINES, 'Press Enter or click to launch');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      const title = state.won ? 'BELT CHARTED!' : 'MISSION LOST';
      OVER_LINES[0] = state.reason;
      OVER_LINES[1] = finalLabel(state.credits) + ' · Sites ' + state.surveyed.filter(Boolean).length + ' / ' + SITES.length + ' · Ore ' + state.ore;
      OVER_LINES[2] = bestLabel(best) + ' credits';
      drawPanel(title, OVER_LINES, 'Press Enter or click to fly again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
