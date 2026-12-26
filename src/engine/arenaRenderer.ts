import { LANE_THEMES } from '../data/packs';
import type {
  ArenaLayout,
  BrickEntity,
  HeldModifiers,
  PlatformOS,
} from '../types/game';
import { getBrickRect } from './brickEngine';
import { formatComboTokens, getComboForOS } from './shortcutMatcher';

export interface ShardParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vrot: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  maxRadius: number;
  color: string;
  rgb: string;
  startedAt: number;
  durationMs: number;
}

export interface EnergyBolt {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  startedAt: number;
  durationMs: number;
}

export interface ScorePopup {
  x: number;
  y: number;
  text: string;
  subtext: string;
  color: string;
  startedAt: number;
}

export interface AmbientMote {
  x: number;
  y: number;
  vy: number;
  size: number;
  alpha: number;
}

export interface ArenaRenderState {
  layout: ArenaLayout;
  nowMs: number;
  beatPhase: number;
  bricks: readonly BrickEntity[];
  wallOffsetY: number;
  os: PlatformOS;
  emulateMacCmdOnWin: boolean;
  heldMods: HeldModifiers;
  dangerRatio: number;
  crushed: boolean;
  accentHex: string;
  accentRgb: string;
  strikeGlowAt: number;
  shakeUntilMs: number;
  shockwaves: readonly ShockwaveRing[];
  bolts: readonly EnergyBolt[];
  popups: readonly ScorePopup[];
  particles: ShardParticle[];
  motes: AmbientMote[];
  /** True on the Title screen background preview */
  previewMode?: boolean;
}

export function createAmbientMotes(width: number, height: number, count = 28): AmbientMote[] {
  const motes: AmbientMote[] = [];
  for (let i = 0; i < count; i++) {
    motes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: 14 + Math.random() * 26,
      size: 1.5 + Math.random() * 2.2,
      alpha: 0.14 + Math.random() * 0.28,
    });
  }
  return motes;
}

export function spawnBrickExplosion(
  particles: ShardParticle[],
  cx: number,
  cy: number,
  color: string,
  intensity = 1
): void {
  const count = Math.round(14 + intensity * 6);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 90 + Math.random() * (210 + intensity * 40);
    particles.push({
      x: cx + (Math.random() - 0.5) * 44,
      y: cy + (Math.random() - 0.5) * 20,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 65,
      w: 4 + Math.random() * 6,
      h: 3 + Math.random() * 4,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 11,
      color: i % 4 === 0 ? '#FFFFFF' : color,
      life: 0,
      maxLife: 0.42 + Math.random() * 0.28,
    });
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function brickMatchesHeldMod(
  brick: BrickEntity,
  os: PlatformOS,
  emulateMacCmdOnWin: boolean,
  held: HeldModifiers
): boolean {
  const anyHeld = held.ctrl || held.meta || held.alt || held.shift;
  if (!anyHeld) return false;
  const combo = getComboForOS(brick.shortcut, os);
  if (held.shift && !combo.shift) return false;
  if (held.alt && !combo.alt) return false;
  if (os === 'mac' && emulateMacCmdOnWin) {
    if ((held.ctrl || held.meta) && !(combo.meta || combo.ctrl)) return false;
  } else {
    if (held.ctrl && !combo.ctrl) return false;
    if (held.meta && !combo.meta) return false;
  }
  return true;
}

function drawProgrammer(
  ctx: CanvasRenderingContext2D,
  layout: ArenaLayout,
  nowMs: number,
  beatPulse: number,
  dangerRatio: number,
  strikeFlash: number,
  crushed: boolean,
  accentHex: string,
  accentRgb: string
): void {
  const cx = layout.programmerX;
  const floorY = layout.height - 14;
  const deskY = layout.height - 54;
  const bob = crushed ? 6 : Math.sin(nowMs * 0.009) * 2.2 - beatPulse * 3;
  const typingWave = Math.sin(nowMs * 0.028);

  ctx.save();

  // Floor radial glow beneath the cyber desk
  const glowGrad = ctx.createRadialGradient(cx, deskY + 8, 12, cx, deskY + 8, 175);
  glowGrad.addColorStop(
    0,
    strikeFlash > 0
      ? `rgba(34, 211, 238, ${0.38 * strikeFlash + 0.18})`
      : dangerRatio > 0.6
        ? `rgba(244, 63, 94, ${0.22 + beatPulse * 0.14})`
        : `rgba(${accentRgb}, ${0.18 + beatPulse * 0.1})`
  );
  glowGrad.addColorStop(1, 'rgba(8, 11, 18, 0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(cx - 190, deskY - 70, 380, 125);

  // Desk tabletop & legs
  const deskW = 192;
  drawRoundedRect(ctx, cx - deskW / 2, deskY, deskW, 12, 4);
  ctx.fillStyle = '#1E293B';
  ctx.fill();
  ctx.strokeStyle = strikeFlash > 0 ? '#67E8F9' : `rgba(${accentRgb}, 0.55)`;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Desk side legs
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(cx - deskW / 2 + 12, deskY + 12, 10, floorY - (deskY + 12));
  ctx.fillRect(cx + deskW / 2 - 22, deskY + 12, 10, floorY - (deskY + 12));

  // Dual glowing studio monitors on the desk (left & right angled glow)
  const monW = 54;
  const monH = 34;
  const monY = deskY - monH - 5;

  for (const dir of [-1, 1]) {
    const mx = cx + dir * 56 - monW / 2;
    drawRoundedRect(ctx, mx, monY, monW, monH, 5);
    ctx.fillStyle = '#0D1526';
    ctx.fill();
    ctx.strokeStyle =
      dangerRatio > 0.68
        ? '#FB7185'
        : strikeFlash > 0
          ? '#67E8F9'
          : 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Animated scrolling code lines on monitor screen
    const scrollPhase = Math.floor(nowMs / 180) % 4;
    for (let line = 0; line < 4; line++) {
      const ly = monY + 7 + line * 6.5;
      const lineLen = 14 + (((line + scrollPhase) * 17 + (dir > 0 ? 9 : 0)) % 26);
      ctx.fillStyle =
        dangerRatio > 0.68
          ? 'rgba(251, 113, 133, 0.78)'
          : line === 1
            ? accentHex
            : 'rgba(148, 163, 184, 0.58)';
      ctx.fillRect(mx + 6, ly, lineLen, 2.5);
    }

    // Monitor stand
    ctx.fillStyle = '#334155';
    ctx.fillRect(mx + monW / 2 - 3, monY + monH, 6, 6);
  }

  // Glowing backlit mechanical keyboard at center of desk
  const kbW = 52;
  const kbH = 8;
  drawRoundedRect(ctx, cx - kbW / 2, deskY - kbH + 1, kbW, kbH, 3);
  ctx.fillStyle = strikeFlash > 0 ? '#67E8F9' : '#1E293B';
  ctx.fill();
  ctx.strokeStyle = strikeFlash > 0 ? '#FFFFFF' : accentHex;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Keyboard shockwave emitter flare when firing
  if (strikeFlash > 0) {
    ctx.save();
    ctx.globalAlpha = strikeFlash * 0.85;
    ctx.beginPath();
    ctx.arc(cx, deskY - 6, 14 + (1 - strikeFlash) * 26, 0, Math.PI * 2);
    ctx.strokeStyle = '#67E8F9';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  // Programmer Character (Seated center, hoodie + headphones + animated typing arms)
  const bodyY = deskY - 22 + bob;

  // Hoodie Torso
  drawRoundedRect(ctx, cx - 22, bodyY, 44, 34, 14);
  const hoodieGrad = ctx.createLinearGradient(cx, bodyY, cx, bodyY + 34);
  hoodieGrad.addColorStop(0, '#334155');
  hoodieGrad.addColorStop(1, '#1E293B');
  ctx.fillStyle = hoodieGrad;
  ctx.fill();
  ctx.strokeStyle = strikeFlash > 0 ? '#67E8F9' : 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Hoodie accent chest stripe
  ctx.fillStyle = accentHex;
  ctx.fillRect(cx - 2, bodyY + 8, 4, 14);

  // Head
  const headY = bodyY - 14;
  ctx.beginPath();
  ctx.arc(cx, headY, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#FDE68A';
  ctx.fill();

  // Stylish dark hair / cap silhouette
  ctx.beginPath();
  ctx.arc(cx, headY - 2, 15.5, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fillStyle = '#0F172A';
  ctx.fill();

  // Cyber Glasses / Visor reflecting monitor glow
  drawRoundedRect(ctx, cx - 10, headY - 3, 8.5, 5.5, 2);
  drawRoundedRect(ctx, cx + 1.5, headY - 3, 8.5, 5.5, 2);
  ctx.fillStyle = dangerRatio > 0.68 ? '#FB7185' : '#38BDF8';
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Glowing Studio Headphones
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, headY - 1, 17, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();

  // Ear cups with neon LED ring
  for (const dir of [-1, 1]) {
    drawRoundedRect(ctx, cx + dir * 15 - 3, headY - 6, 6, 12, 3);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Animated Typing Hands tapping on keyboard
  const leftHandY = deskY - 6 + (typingWave > 0 ? -3 : 0) - strikeFlash * 4;
  const rightHandY = deskY - 6 + (typingWave <= 0 ? -3 : 0) - strikeFlash * 4;
  for (const [hx, hy] of [
    [cx - 14, leftHandY],
    [cx + 14, rightHandY],
  ]) {
    ctx.beginPath();
    ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FDE68A';
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Nervous sweat drop when bricks are dangerously close
  if (dangerRatio > 0.65 && !crushed) {
    const dropY = headY - 12 + ((nowMs * 0.04) % 10);
    ctx.beginPath();
    ctx.arc(cx + 22, dropY, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#38BDF8';
    ctx.fill();
  }

  ctx.restore();
}

export function renderArena(
  ctx: CanvasRenderingContext2D,
  state: ArenaRenderState,
  dtSeconds: number
): void {
  const { layout, nowMs, beatPhase, bricks, wallOffsetY, os, emulateMacCmdOnWin, heldMods } = state;
  const { width, height } = layout;
  const beatPulse = Math.pow(1 - beatPhase, 3.2);
  const strikeFlash = Math.max(0, 1 - (nowMs - state.strikeGlowAt) / 240);

  ctx.save();

  // Subtle camera micro-shake on big shockwave impacts
  if (nowMs < state.shakeUntilMs) {
    const shakeMag = ((state.shakeUntilMs - nowMs) / 180) * 5.5;
    ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
  }

  // 1. Deep Obsidian Sky Backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#070A12');
  bgGrad.addColorStop(0.7, '#0B101D');
  bgGrad.addColorStop(1, '#0F1627');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(-10, -10, width + 20, height + 20);

  // Subtle beat-synced vertical playfield frame & column guides
  ctx.fillStyle = 'rgba(13, 19, 34, 0.52)';
  ctx.fillRect(layout.playLeft - 10, 0, layout.playWidth + 20, layout.deskFloorY);

  for (let c = 0; c <= layout.cols; c++) {
    const gx =
      c === 0
        ? layout.playLeft - 10
        : c === layout.cols
          ? layout.playLeft + layout.playWidth + 10
          : layout.playLeft + c * (layout.brickWidth + layout.gap) - layout.gap / 2;
    ctx.strokeStyle =
      c === 0 || c === layout.cols
        ? `rgba(${state.accentRgb}, ${0.24 + beatPulse * 0.14})`
        : 'rgba(148, 163, 184, 0.07)';
    ctx.lineWidth = c === 0 || c === layout.cols ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, layout.deskFloorY);
    ctx.stroke();
  }

  // 2. Living Ambient Floating Sparks (always moving so the screen feels alive!)
  for (const mote of state.motes) {
    mote.y -= mote.vy * dtSeconds;
    if (mote.y < -8) {
      mote.y = height + 8;
      mote.x = Math.random() * width;
    }
    ctx.fillStyle = `rgba(${state.accentRgb}, ${mote.alpha})`;
    ctx.beginPath();
    ctx.arc(mote.x, mote.y, mote.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Danger Floor Laser Line right above the programmer's desk
  if (!state.previewMode) {
    const isDanger = state.dangerRatio > 0.5;
    const lineColor = isDanger
      ? `rgba(244, 63, 94, ${0.55 + beatPulse * 0.4})`
      : `rgba(${state.accentRgb}, ${0.28 + beatPulse * 0.18})`;

    if (state.dangerRatio > 0.35) {
      const warnGrad = ctx.createLinearGradient(0, layout.deskFloorY - 90, 0, layout.deskFloorY);
      warnGrad.addColorStop(0, 'rgba(244, 63, 94, 0)');
      warnGrad.addColorStop(1, `rgba(244, 63, 94, ${state.dangerRatio * 0.22})`);
      ctx.fillStyle = warnGrad;
      ctx.fillRect(layout.playLeft - 10, layout.deskFloorY - 90, layout.playWidth + 20, 90);
    }

    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = isDanger ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(layout.playLeft - 10, layout.deskFloorY);
    ctx.lineTo(layout.playLeft + layout.playWidth + 10, layout.deskFloorY);
    ctx.stroke();
    ctx.restore();

    if (isDanger) {
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillStyle = '#FDA4AF';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('DANGER LINE', layout.playLeft + layout.playWidth + 4, layout.deskFloorY - 5);
    }
  }

  // 4. Stacked 3D High-Contrast Shortcut Bricks
  for (const brick of bricks) {
    if (brick.state !== 'active') continue;
    const rect = getBrickRect(brick, wallOffsetY, layout);
    if (rect.bottomY < -20 || rect.y > height + 20) continue;

    const theme = LANE_THEMES[brick.shortcut.lane];
    const distToFloor = layout.deskFloorY - rect.bottomY;
    const isThreat = !state.previewMode && distToFloor < 125;
    const modMatched = !state.previewMode && brickMatchesHeldMod(brick, os, emulateMacCmdOnWin, heldMods);

    // Smooth pop-in scale for newly spawned rows
    const spawnAge = Math.min(1, Math.max(0, (nowMs - brick.spawnedAtMs) / 220));
    const easeScale = 0.88 + 0.12 * spawnAge;

    ctx.save();
    if (state.previewMode) {
      ctx.globalAlpha = 0.42;
    }
    ctx.translate(rect.cx, rect.cy);
    ctx.scale(easeScale, easeScale);
    ctx.translate(-rect.cx, -rect.cy);

    const x = rect.x;
    const y = rect.y;
    const w = rect.w;
    const h = rect.h;
    const bevel = 5;

    // 3D Bottom Brick Wall Bevel
    drawRoundedRect(ctx, x, y + bevel, w, h, 10);
    ctx.fillStyle = isThreat ? '#7F1D1D' : theme.dimHex;
    ctx.fill();

    // Solid High-Contrast Brick Face (never faint or muddy!)
    drawRoundedRect(ctx, x, y, w, h, 10);
    const faceGrad = ctx.createLinearGradient(x, y, x, y + h);
    faceGrad.addColorStop(0, modMatched ? '#1F2C47' : '#172033');
    faceGrad.addColorStop(1, '#101726');
    ctx.fillStyle = faceGrad;
    ctx.fill();

    // Crisp Glowing Outer Rim
    if (modMatched) {
      ctx.shadowColor = theme.hex;
      ctx.shadowBlur = 12;
    }
    ctx.strokeStyle = isThreat
      ? beatPulse > 0.35
        ? '#FB7185'
        : '#F43F5E'
      : modMatched
        ? '#FFFFFF'
        : theme.hex;
    ctx.lineWidth = isThreat || modMatched ? 2.2 : 1.75;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Vivid Top Accent LED Bar
    drawRoundedRect(ctx, x + 10, y + 3, w - 20, 3, 1.5);
    ctx.fillStyle = isThreat ? '#FB7185' : theme.hex;
    ctx.fill();

    // --- CRISP HIGH-CONTRAST KEYCAP PILLS ---
    const combo = getComboForOS(brick.shortcut, os);
    const tokens = formatComboTokens(combo, os);

    const baseFontSize = w < 125 ? 11.5 : 13.5;
    ctx.font = `800 ${baseFontSize}px "JetBrains Mono", monospace`;

    const padX = w < 125 ? 6 : 8;
    const pillH = w < 125 ? 22 : 26;
    const gap = 5;
    const pillWidths = tokens.map((tok) => Math.max(24, ctx.measureText(tok).width + padX * 2));
    const totalW = pillWidths.reduce((s, pw) => s + pw, 0) + gap * Math.max(0, tokens.length - 1);

    const maxInnerW = w - 14;
    const fit = totalW > maxInnerW ? maxInnerW / totalW : 1;
    const finalPillH = Math.round(pillH * fit);
    const finalGap = Math.max(3, gap * fit);
    const finalWidths = pillWidths.map((pw) => pw * fit);
    const finalTotalW =
      finalWidths.reduce((s, pw) => s + pw, 0) + finalGap * Math.max(0, tokens.length - 1);

    ctx.font = `800 ${Math.max(10, Math.round(baseFontSize * fit))}px "JetBrains Mono", monospace`;

    let cursorX = rect.cx - finalTotalW / 2;
    const pillY = y + 11;

    tokens.forEach((tok, idx) => {
      const pw = finalWidths[idx];
      const isMain = idx === tokens.length - 1;

      drawRoundedRect(ctx, cursorX, pillY, pw, finalPillH, 6);
      ctx.fillStyle = isMain ? `rgba(${theme.rgb}, 0.34)` : '#26334D';
      ctx.fill();

      ctx.strokeStyle = isMain ? theme.hex : '#94A3B8';
      ctx.lineWidth = isMain ? 1.7 : 1.25;
      ctx.stroke();

      // Pure crisp white keycap legend — zero faintness!
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tok, cursorX + pw / 2, pillY + finalPillH / 2 + 0.5);

      cursorX += pw + finalGap;
    });

    // --- CRISP HIGH-CONTRAST ACTION LABEL ---
    const labelSize = w < 125 ? 10.5 : 12.5;
    ctx.font = `700 ${labelSize}px "Space Grotesk", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let label = brick.shortcut.action;
    const maxLabelW = w - 12;
    while (label.length > 5 && ctx.measureText(label).width > maxLabelW) {
      label = `${label.slice(0, -2)}…`;
    }

    const labelY = y + h - 13;
    ctx.fillStyle = 'rgba(6, 9, 17, 0.85)';
    ctx.fillText(label, rect.cx, labelY + 1);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(label, rect.cx, labelY);

    ctx.restore();
  }

  // 5. Expanding Neon Shockwave Rings ("DAR!")
  for (const sw of state.shockwaves) {
    const age = nowMs - sw.startedAt;
    if (age > sw.durationMs) continue;
    const t = age / sw.durationMs;
    const eased = 1 - Math.pow(1 - t, 3);
    const r = Math.max(12, sw.maxRadius * eased);
    const alpha = 1 - t;

    ctx.save();
    // Translucent blast wave body
    const blastGrad = ctx.createRadialGradient(sw.x, sw.y, r * 0.25, sw.x, sw.y, r);
    blastGrad.addColorStop(0, `rgba(${sw.rgb}, 0)`);
    blastGrad.addColorStop(0.75, `rgba(${sw.rgb}, ${alpha * 0.22})`);
    blastGrad.addColorStop(1, `rgba(${sw.rgb}, ${alpha * 0.45})`);
    ctx.fillStyle = blastGrad;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
    ctx.fill();

    // Bright outer shockwave wavefront ring
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = alpha * 0.95;
    ctx.lineWidth = 4 * (1 - t * 0.5);
    ctx.shadowColor = sw.color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp white inner echo ring
    ctx.strokeStyle = '#FFFFFF';
    ctx.globalAlpha = alpha * 0.7;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, r * 0.86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Programmer-to-Brick Energy Bolts
  for (const bolt of state.bolts) {
    const age = nowMs - bolt.startedAt;
    if (age > bolt.durationMs) continue;
    const alpha = 1 - age / bolt.durationMs;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.shadowColor = bolt.color;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = bolt.color;
    ctx.lineWidth = 6 * alpha + 2;
    ctx.beginPath();
    ctx.moveTo(bolt.fromX, bolt.fromY);
    ctx.lineTo(bolt.toX, bolt.toY);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.2 * alpha + 1;
    ctx.stroke();
    ctx.restore();
  }

  // 7. Brick Shard Particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life += dtSeconds;
    if (p.life >= p.maxLife) {
      state.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dtSeconds;
    p.y += p.vy * dtSeconds;
    p.vy += 460 * dtSeconds;
    p.rot += p.vrot * dtSeconds;

    const alpha = 1 - p.life / p.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }

  // 8. Animated Programmer Character at Bottom Floor
  drawProgrammer(
    ctx,
    layout,
    nowMs,
    beatPulse,
    state.dangerRatio,
    strikeFlash,
    state.crushed,
    state.accentHex,
    state.accentRgb
  );

  // 9. Floating Score Popups ("+450 · x3 SHOCKWAVE!")
  for (const pop of state.popups) {
    const age = nowMs - pop.startedAt;
    if (age > 850) continue;
    const t = age / 850;
    const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
    const py = pop.y - t * 48;

    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '800 20px "JetBrains Mono", monospace';
    ctx.shadowColor = pop.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(pop.text, pop.x, py);

    if (pop.subtext) {
      ctx.shadowBlur = 0;
      ctx.font = '800 11px "JetBrains Mono", monospace';
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.subtext, pop.x, py + 19);
    }
    ctx.restore();
  }

  ctx.restore();
}
