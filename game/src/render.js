// All drawing for Langit Nusantara: one 2D canvas, everything painted in
// code — starfield, graded planets, the Nusantara-1 silhouette, and the HUD.
// The view is a fixed 1280x720 stage scaled to the window; the camera
// follows the ship through the world.
import { RESOURCES, TIME_LIMIT, FUEL_MAX, formatTime, distanceToPlanet } from './world.js';

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const GOLD = '#e8c268';
const PANEL = 'rgba(6, 14, 32, 0.78)';
const PANEL_LINE = 'rgba(232, 194, 104, 0.45)';

/** The camera: world centre the stage is looking at. */
export function cameraFor(state) {
  return { x: state.ship.x, y: state.ship.y };
}

/** Convert a stage (CSS) point to world coordinates through the camera. */
export function stageToWorld(stageX, stageY, camera, scale, offsetX, offsetY) {
  const sx = (stageX - offsetX) / scale;
  const sy = (stageY - offsetY) / scale;
  return {
    x: camera.x + (sx - VIEW_WIDTH / 2),
    y: camera.y + (sy - VIEW_HEIGHT / 2),
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function planetColor(hue, light) {
  return `hsl(${hue}, 62%, ${light}%)`;
}

function drawNebulae(ctx, state, camera) {
  for (const n of state.nebulae) {
    const sx = n.x - camera.x + VIEW_WIDTH / 2;
    const sy = n.y - camera.y + VIEW_HEIGHT / 2;
    if (sx < -n.r || sx > VIEW_WIDTH + n.r || sy < -n.r || sy > VIEW_HEIGHT + n.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, `hsla(${n.hue}, 70%, 55%, ${n.alpha})`);
    g.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
  }
}

function drawStars(ctx, state, camera, t) {
  for (const s of state.stars) {
    const parallax = 1 - s.layer * 0.18;
    const sx = (s.x - camera.x * parallax) % 1400;
    const sy = (s.y - camera.y * parallax) % 900;
    const x = ((sx + 1400) % 1400) - 60;
    const y = ((sy + 900) % 900) - 90;
    const twinkle = 0.55 + 0.45 * Math.sin(t * 1.4 + s.tw);
    ctx.globalAlpha = twinkle * (0.5 + s.layer * 0.2);
    ctx.fillStyle = s.layer === 2 ? '#ffe9b0' : '#dfe9ff';
    ctx.beginPath();
    ctx.arc(x, y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, planet, camera, t, scanning) {
  const sx = planet.x - camera.x + VIEW_WIDTH / 2;
  const sy = planet.y - camera.y + VIEW_HEIGHT / 2;
  const r = planet.radius;
  if (sx < -r - 160 || sx > VIEW_WIDTH + r + 160 || sy < -r - 160 || sy > VIEW_HEIGHT + r + 160) return;

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(sx, sy, r * 0.7, sx, sy, r * 1.7);
  glow.addColorStop(0, `hsla(${planet.hue}, 75%, 60%, ${planet.scanned ? 0.16 : 0.28})`);
  glow.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - r * 1.8, sy - r * 1.8, r * 3.6, r * 3.6);

  // Body: light from the upper left.
  const body = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.4, r * 0.1, sx, sy, r);
  body.addColorStop(0, planetColor(planet.hue, 68));
  body.addColorStop(0.55, planetColor(planet.hue, 46));
  body.addColorStop(1, planetColor(planet.hue, 18));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface bands.
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = planetColor((planet.hue + 40) % 360, 60);
  ctx.fillRect(sx - r, sy - r * 0.25, r * 2, r * 0.22);
  ctx.fillRect(sx - r, sy + r * 0.35, r * 2, r * 0.16);
  if (planet.craters) {
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = planetColor(planet.hue, 25);
    ctx.beginPath();
    ctx.arc(sx - r * 0.3, sy + r * 0.1, r * 0.2, 0, Math.PI * 2);
    ctx.arc(sx + r * 0.35, sy - r * 0.35, r * 0.14, 0, Math.PI * 2);
    ctx.arc(sx + r * 0.1, sy + r * 0.45, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Ring.
  if (planet.ring) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.42);
    ctx.strokeStyle = `hsla(${planet.hue}, 60%, 75%, 0.75)`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.55, r * 0.34, 0, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.55, r * 0.34, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.restore();
  }

  // Scan ring while a scan is running on this planet.
  if (scanning && scanning.planetId === planet.id) {
    const p = scanning.progress;
    ctx.strokeStyle = '#8ef7ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 14 + 6 * Math.sin(t * 6), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 24, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    ctx.stroke();
  }

  // Scanned marker.
  if (planet.scanned) {
    ctx.fillStyle = '#8ef7ff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓', sx + r * 0.75, sy - r * 0.7);
  }

  // Label.
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(planet.name.toUpperCase(), sx, sy + r + 22);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = planet.scanned ? '#8ef7ff' : 'rgba(255,255,255,0.55)';
  const res = RESOURCES[planet.kind];
  ctx.fillText(planet.scanned ? `${res.label} ✓` : 'belum dipindai', sx, sy + r + 39);
}

/** The Nusantara-1: a long survey hull, gold trim, blue canopy, twin pods. */
function drawShip(ctx, ship, t) {
  const sx = VIEW_WIDTH / 2;
  const sy = VIEW_HEIGHT / 2;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Engine flame.
  if (ship.thrusting) {
    const flick = 26 + 10 * Math.sin(t * 40) + 6 * Math.sin(t * 97);
    const flame = ctx.createLinearGradient(0, 14, 0, 14 + flick);
    flame.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.7)');
    flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.lineTo(0, 14 + flick);
    ctx.lineTo(6, 14);
    ctx.closePath();
    ctx.fill();
  }
  // Twin side pods.
  ctx.fillStyle = '#c8d4e8';
  ctx.beginPath();
  ctx.ellipse(-13, 2, 5, 12, 0, 0, Math.PI * 2);
  ctx.ellipse(13, 2, 5, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Main hull.
  ctx.fillStyle = '#eef3fb';
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(9, -6);
  ctx.lineTo(9, 10);
  ctx.lineTo(4, 15);
  ctx.lineTo(-4, 15);
  ctx.lineTo(-9, 10);
  ctx.lineTo(-9, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Canopy.
  ctx.fillStyle = '#2f7fc9';
  ctx.beginPath();
  ctx.ellipse(0, -10, 4.5, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Gold stripe.
  ctx.fillStyle = GOLD;
  ctx.fillRect(-9, 4, 18, 2.5);
  ctx.restore();
}

function drawWaypoint(ctx, state, camera, t) {
  if (!state.waypoint) return;
  const sx = state.waypoint.x - camera.x + VIEW_WIDTH / 2;
  const sy = state.waypoint.y - camera.y + VIEW_HEIGHT / 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(232, 194, 104, 0.7)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
  ctx.lineTo(sx, sy);
  ctx.stroke();
  ctx.setLineDash([]);
  const pulse = 10 + 3 * Math.sin(t * 5);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx, sy - pulse);
  ctx.lineTo(sx + pulse, sy);
  ctx.lineTo(sx, sy + pulse);
  ctx.lineTo(sx - pulse, sy);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawHud(ctx, state, t) {
  // Top-left: fuel + time.
  panel(ctx, 16, 14, 300, 86);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('BAHAN BAKAR', 30, 36);
  const fuelW = 200;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, 30, 44, fuelW, 14, 7);
  ctx.fill();
  const fuelFrac = state.fuel / FUEL_MAX;
  ctx.fillStyle = fuelFrac > 0.3 ? '#ffb347' : '#ff5a4e';
  roundRect(ctx, 30, 44, Math.max(8, fuelW * fuelFrac), 14, 7);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`${Math.round(fuelFrac * 100)}%`, 238, 57);
  ctx.fillStyle = '#cdd8ea';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Waktu ekspedisi', 30, 84);
  ctx.fillStyle = state.timeLeft < 60 ? '#ff8a7a' : '#fff';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(formatTime(state.timeLeft), 138, 84);

  // Top-centre: objective + score.
  panel(ctx, VIEW_WIDTH / 2 - 190, 14, 380, 52);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('MISI: PINDAI 8 PLANET GUGUS NUSANTARA', VIEW_WIDTH / 2, 36);
  ctx.fillStyle = '#fff';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText(`Dipindai ${state.discoveries}/8   •   Skor ${state.score}`, VIEW_WIDTH / 2, 56);

  // Top-right: inventory of collected resources.
  const inv = state.inventory;
  const entries = Object.keys(RESOURCES).filter((k) => inv[k] > 0);
  panel(ctx, VIEW_WIDTH - 316, 14, 300, 30 + entries.length * 22 + 12);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('KARGO TERKUMPUL', VIEW_WIDTH - 300, 36);
  if (entries.length === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Belum ada — pindai planet terdekat.', VIEW_WIDTH - 300, 58);
  }
  entries.forEach((key, i) => {
    const res = RESOURCES[key];
    const y = 60 + i * 22;
    ctx.fillStyle = res.color;
    ctx.beginPath();
    ctx.arc(VIEW_WIDTH - 292, y - 4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`${res.label}: ${inv[key]} ${res.unit}`, VIEW_WIDTH - 280, y);
  });

  // Bottom-left: discovery log.
  const logH = 34 + state.log.length * 20;
  panel(ctx, 16, VIEW_HEIGHT - 16 - logH, 470, logH);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('LOG PENEMUAN', 30, VIEW_HEIGHT - logH + 4);
  state.log.forEach((entry, i) => {
    const y = VIEW_HEIGHT - logH + 26 + i * 20;
    ctx.fillStyle = entry.kind === 'find' ? '#8ef7ff' : entry.kind === 'warn' ? '#ff9d7a' : 'rgba(255,255,255,0.85)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(entry.text, 30, y);
  });
  if (state.log.length === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Belum ada penemuan. Terbanglah ke planet terdekat dan tekan E.', 30, VIEW_HEIGHT - logH + 26);
  }

  // Bottom-right: controls reminder + scan hint.
  panel(ctx, VIEW_WIDTH - 316, VIEW_HEIGHT - 92, 300, 76);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.font = '13px system-ui, sans-serif';
  const near = nearestPlanetHint(state);
  ctx.fillText('WASD / Panah: kendali kapal', VIEW_WIDTH - 300, VIEW_HEIGHT - 68);
  ctx.fillText('Klik: tetapkan waypoint • E: pindai', VIEW_WIDTH - 300, VIEW_HEIGHT - 48);
  ctx.fillStyle = near ? '#8ef7ff' : 'rgba(255,255,255,0.6)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(near || 'Cari planet terdekat di peta…', VIEW_WIDTH - 300, VIEW_HEIGHT - 28);

  // Minimap, below the inventory panel.
  drawMinimap(ctx, state, 14 + 30 + entries.length * 22 + 12 + 12);
}

function nearestPlanetHint(state) {
  for (const p of state.planets) {
    if (p.scanned) continue;
    if (distanceToPlanet(state, p) <= 170) return `${p.name} dalam jangkauan — tekan E!`;
  }
  return null;
}

function drawMinimap(ctx, state, topY) {
  const w = 190;
  const h = 138;
  const x = VIEW_WIDTH - w - 16;
  const y = topY;
  panel(ctx, x, y, w, h);
  const sx = (wx) => x + 10 + (wx / 3600) * (w - 20);
  const sy = (wy) => y + 10 + (wy / 2600) * (h - 20);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(x + 10, y + 10, w - 20, h - 20);
  for (const p of state.planets) {
    ctx.fillStyle = p.scanned ? '#8ef7ff' : `hsl(${p.hue}, 70%, 65%)`;
    ctx.beginPath();
    ctx.arc(sx(p.x), sy(p.y), p.scanned ? 4 : 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(sx(state.ship.x), sy(state.ship.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.beginPath();
  ctx.arc(sx(state.ship.x), sy(state.ship.y), 6.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PETA GUGUS', x + 12, y + h - 8);
}

function drawTitle(ctx, state, t) {
  // Deep-space backdrop with a hero planet and the ship parked beside it.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  g.addColorStop(0, '#0a1230');
  g.addColorStop(0.6, '#0d1b3d');
  g.addColorStop(1, '#050914');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawStars(ctx, state, { x: 200 + 20 * Math.sin(t * 0.1), y: 100 }, t);
  // Hero planet, bottom right: drawn through the same camera math as the
  // game, with the camera placed so it sits at stage (1020, 620).
  const hero = { x: 1020, y: 620, radius: 210, hue: 205, ring: true, craters: false, id: -1, scanned: false, name: '' };
  drawPlanet(ctx, hero, { x: 640, y: 360 }, t, null);
  // Small ship silhouette drifting near the title.
  ctx.save();
  ctx.translate(880 + 14 * Math.sin(t * 0.7), 250 + 8 * Math.cos(t * 0.5));
  ctx.rotate(0.5 + 0.08 * Math.sin(t * 0.4));
  ctx.scale(1.6, 1.6);
  ctx.fillStyle = '#eef3fb';
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(9, -6);
  ctx.lineTo(9, 10);
  ctx.lineTo(4, 15);
  ctx.lineTo(-4, 15);
  ctx.lineTo(-9, 10);
  ctx.lineTo(-9, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2f7fc9';
  ctx.beginPath();
  ctx.ellipse(0, -10, 4.5, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('KAPAL SURVEI NUSANTARA-1  •  GUGUS BINTANG NUSANTARA', VIEW_WIDTH / 2, 108);
  ctx.fillStyle = '#fff';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText('LANGIT NUSANTARA', VIEW_WIDTH / 2, 180);
  ctx.font = '600 30px system-ui, sans-serif';
  ctx.fillStyle = '#cdd8ea';
  ctx.fillText('— Ekspedisi Bintang —', VIEW_WIDTH / 2, 224);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#e8ecf5';
  ctx.fillText('Jelajahi delapan planet, pindai sumber dayanya, dan pulang sebelum', VIEW_WIDTH / 2, 300);
  ctx.fillText('bahan bakar dan waktu ekspedisi habis. Semakin jauh kau pergi,', VIEW_WIDTH / 2, 326);
  ctx.fillText('semakin langka yang kau temukan.', VIEW_WIDTH / 2, 352);

  panel(ctx, VIEW_WIDTH / 2 - 330, 388, 660, 132);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('W / Atas — dorong mesin        A D / Kiri Kanan — putar kapal', VIEW_WIDTH / 2 - 300, 424);
  ctx.fillText('Klik planet — tetapkan waypoint & pindai dari dekat', VIEW_WIDTH / 2 - 300, 452);
  ctx.fillText('E — pindai planet dalam jangkauan', VIEW_WIDTH / 2 - 300, 480);
  ctx.fillStyle = GOLD;
  ctx.fillText('Bahan bakar 100%  •  Waktu 05:00  •  8 planet menunggu', VIEW_WIDTH / 2 - 300, 508);

  const pulse = 0.65 + 0.35 * Math.sin(t * 3);
  ctx.globalAlpha = pulse;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText('TEKAN ENTER ATAU KLIK UNTUK BERANGKAT', VIEW_WIDTH / 2, 580);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Game orisinal galih90  •  Semua gambar & suara dibuat dari kode — tanpa aset eksternal', VIEW_WIDTH / 2, 690);
}

function drawOver(ctx, state, t) {
  ctx.fillStyle = 'rgba(4, 8, 20, 0.82)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  panel(ctx, VIEW_WIDTH / 2 - 380, 70, 760, 580);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('EKSPEDISI SELESAI', VIEW_WIDTH / 2, 118);
  ctx.fillStyle = '#fff';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText('MISI SELESAI', VIEW_WIDTH / 2, 172);
  ctx.fillStyle = '#cdd8ea';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(state.overReason, VIEW_WIDTH / 2, 206);

  ctx.fillStyle = '#fff';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(`Skor akhir: ${state.score}`, VIEW_WIDTH / 2, 256);
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText(`Planet dipindai: ${state.discoveries} dari 8   •   Waktu dipakai: ${formatTime(TIME_LIMIT - state.timeLeft)}   •   Bahan bakar sisa: ${Math.round((state.fuel / FUEL_MAX) * 100)}%`, VIEW_WIDTH / 2, 288);

  // Discovery table.
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('RINGKASAN PENEMUAN', VIEW_WIDTH / 2 - 330, 330);
  ctx.strokeStyle = PANEL_LINE;
  ctx.beginPath();
  ctx.moveTo(VIEW_WIDTH / 2 - 330, 342);
  ctx.lineTo(VIEW_WIDTH / 2 + 330, 342);
  ctx.stroke();
  let y = 368;
  const found = state.planets.filter((p) => p.scanned);
  if (found.length === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Tidak ada planet yang berhasil dipindai pada ekspedisi ini.', VIEW_WIDTH / 2 - 330, y);
  }
  for (const p of found) {
    const res = RESOURCES[p.kind];
    ctx.fillStyle = res.color;
    ctx.beginPath();
    ctx.arc(VIEW_WIDTH / 2 - 322, y - 5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`${p.name} — ${p.amount} ${res.unit} ${res.label}  (${p.amount * res.value} poin)`, VIEW_WIDTH / 2 - 308, y);
    y += 26;
  }
  const missing = state.planets.filter((p) => !p.scanned);
  if (missing.length > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`Belum dijelajahi: ${missing.map((p) => p.name).join(', ')}`, VIEW_WIDTH / 2 - 330, y + 6);
  }

  ctx.textAlign = 'center';
  const pulse = 0.65 + 0.35 * Math.sin(t * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#fff';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('TEKAN R UNTUK EKSPEDISI BARU', VIEW_WIDTH / 2, 610);
  ctx.globalAlpha = 1;
}

/** Draw the whole frame for `screen` over `state`. */
export function drawFrame(ctx, state, screen, t, scale, offsetX, offsetY) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#050914';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);
  // Clip to the stage so HUD panels never spill past the letterbox.
  ctx.beginPath();
  ctx.rect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.clip();

  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, state, t);
  } else if (screen === SCREEN_OVER) {
    const camera = cameraFor(state);
    drawBackdrop(ctx, state, camera, t);
    for (const p of state.planets) drawPlanet(ctx, p, camera, t, null);
    drawShip(ctx, state.ship, t);
    drawOver(ctx, state, t);
  } else {
    const camera = cameraFor(state);
    drawBackdrop(ctx, state, camera, t);
    drawWaypoint(ctx, state, camera, t);
    for (const p of state.planets) drawPlanet(ctx, p, camera, t, state.scanning);
    drawShip(ctx, state.ship, t);
    drawHud(ctx, state, t);
  }
  ctx.restore();
}

function drawBackdrop(ctx, state, camera, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  g.addColorStop(0, '#070d24');
  g.addColorStop(0.6, '#0a1430');
  g.addColorStop(1, '#04060f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawNebulae(ctx, state, camera);
  drawStars(ctx, state, camera, t);
  // Survey-area boundary.
  ctx.strokeStyle = 'rgba(232, 194, 104, 0.25)';
  ctx.setLineDash([10, 10]);
  ctx.lineWidth = 2;
  ctx.strokeRect(-camera.x + VIEW_WIDTH / 2, -camera.y + VIEW_HEIGHT / 2, 3600, 2600);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(232, 194, 104, 0.6)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BATAS AREA SURVEI', -camera.x + VIEW_WIDTH / 2 + 14, -camera.y + VIEW_HEIGHT / 2 + 24);
}
