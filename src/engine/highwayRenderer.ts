import { LANE_THEMES } from '../data/packs';
import type { ChartNote, Judgment, LaneIndex, PlatformOS } from '../types/game';
import { formatComboTokens, getComboForOS } from './shortcutMatcher';

export interface HighwayParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface LaneFlash {
  lane: LaneIndex;
  kind: Judgment | 'wrong';
  startedAt: number;
}

export interface FloatingCallout {
  lane: LaneIndex;
  text: string;
  subtext: string;
  color: string;
  startedAt: number;
}

export interface HighwayRenderState {
  width: number;
  height: number;
  nowMs: number;
  trackTime: number;
  secondsPerBeat: number;
  approachSeconds: number;
  notes: readonly ChartNote[];
  os: PlatformOS;
  combo: number;
  accentHex: string;
  accentRgb: string;
  flashes: readonly LaneFlash[];
  callouts: readonly FloatingCallout[];
  particles: HighwayParticle[];
}

const PERSPECTIVE_K = 1.5;

function projectProgress(progress: number): number {
  const clamped = Math.max(-0.08, Math.min(1.25, progress));
  const raw = 1 / (1 + (1 - clamped) * PERSPECTIVE_K);
  const minRaw = 1 / (1 + PERSPECTIVE_K);
  return (raw - minRaw) / (1 - minRaw);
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

export function getHighwayMetrics(width: number, height: number) {
  const topY = Math.max(24, height * 0.045);
  const hitY = height * 0.815;
  const bottomY = height;

  const hitWidth = Math.min(width * 0.9, 820);
  const topWidth = hitWidth * 0.44;
  const centerX = width / 2;

  const spanY = hitY - topY;
  const bottomFactor = (bottomY - topY) / spanY;
  const bottomWidth = topWidth + (hitWidth - topWidth) * bottomFactor;

  const widthAt = (normY: number) => topWidth + (hitWidth - topWidth) * normY;
  const yAt = (normY: number) => topY + spanY * normY;

  const laneCenterX = (lane: LaneIndex, normY: number) => {
    const w = widthAt(normY);
    const left = centerX - w / 2;
    return left + ((lane + 0.5) / 4) * w;
  };

  return {
    topY,
    hitY,
    bottomY,
    topWidth,
    hitWidth,
    bottomWidth,
    centerX,
    widthAt,
    yAt,
    laneCenterX,
  };
}

export function spawnHitParticles(
  particles: HighwayParticle[],
  width: number,
  height: number,
  lane: LaneIndex,
  kind: Exclude<Judgment, 'miss'>
): void {
  const metrics = getHighwayMetrics(width, height);
  const originX = metrics.laneCenterX(lane, 1);
  const originY = metrics.hitY;
  const theme = LANE_THEMES[lane];
  const count = kind === 'perfect' ? 20 : 11;

  for (let i = 0; i < count; i++) {
    const angle = -Math.PI * (0.12 + Math.random() * 0.76);
    const speed = (kind === 'perfect' ? 140 : 95) + Math.random() * 190;
    particles.push({
      x: originX + (Math.random() - 0.5) * 34,
      y: originY + (Math.random() - 0.5) * 10,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 35,
      size: kind === 'perfect' ? 2.5 + Math.random() * 3.5 : 2 + Math.random() * 2.5,
      color: i % 3 === 0 ? '#F8FAFC' : theme.hex,
      life: 0,
      maxLife: 0.34 + Math.random() * 0.22,
    });
  }
}

export function renderHighway(
  ctx: CanvasRenderingContext2D,
  state: HighwayRenderState,
  dtSeconds: number
): void {
  const { width, height, nowMs, trackTime, secondsPerBeat, approachSeconds, notes, os, combo } =
    state;
  const m = getHighwayMetrics(width, height);
  const isOverdrive = combo >= 18;

  // Beat pulse in [0, 1] where 1 hits exactly on each beat
  const beatPhase = ((trackTime / secondsPerBeat) % 1 + 1) % 1;
  const beatPulse = Math.pow(1 - beatPhase, 3.2);

  ctx.clearRect(0, 0, width, height);

  // 1. Subtle studio radial ambience behind the highway
  const ambientGrad = ctx.createRadialGradient(
    m.centerX,
    m.hitY * 0.85,
    40,
    m.centerX,
    m.hitY * 0.65,
    Math.max(width, height) * 0.62
  );
  ambientGrad.addColorStop(
    0,
    isOverdrive
      ? `rgba(251, 191, 36, ${0.14 + beatPulse * 0.08})`
      : `rgba(${state.accentRgb}, ${0.11 + beatPulse * 0.05})`
  );
  ambientGrad.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
  ambientGrad.addColorStop(1, 'rgba(9, 11, 16, 0)');
  ctx.fillStyle = ambientGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Trapezoid Highway Deck
  const topLeft = m.centerX - m.topWidth / 2;
  const topRight = m.centerX + m.topWidth / 2;
  const botLeft = m.centerX - m.bottomWidth / 2;
  const botRight = m.centerX + m.bottomWidth / 2;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(topLeft, m.topY);
  ctx.lineTo(topRight, m.topY);
  ctx.lineTo(botRight, m.bottomY);
  ctx.lineTo(botLeft, m.bottomY);
  ctx.closePath();

  const deckGrad = ctx.createLinearGradient(0, m.topY, 0, m.bottomY);
  deckGrad.addColorStop(0, 'rgba(10, 14, 24, 0.72)');
  deckGrad.addColorStop(0.35, 'rgba(13, 18, 30, 0.92)');
  deckGrad.addColorStop(0.85, 'rgba(15, 22, 36, 0.96)');
  deckGrad.addColorStop(1, 'rgba(9, 12, 20, 0.98)');
  ctx.fillStyle = deckGrad;
  ctx.fill();
  ctx.clip();

  // Subtle lane tinted columns
  for (let lane = 0; lane < 4; lane++) {
    const theme = LANE_THEMES[lane];
    const tL = topLeft + (lane / 4) * m.topWidth;
    const tR = topLeft + ((lane + 1) / 4) * m.topWidth;
    const bL = botLeft + (lane / 4) * m.bottomWidth;
    const bR = botLeft + ((lane + 1) / 4) * m.bottomWidth;

    // Check active flash for this lane
    const activeFlash = state.flashes.find(
      (f) => f.lane === lane && nowMs - f.startedAt < 280
    );
    const flashRatio = activeFlash ? 1 - (nowMs - activeFlash.startedAt) / 280 : 0;

    ctx.beginPath();
    ctx.moveTo(tL, m.topY);
    ctx.lineTo(tR, m.topY);
    ctx.lineTo(bR, m.bottomY);
    ctx.lineTo(bL, m.bottomY);
    ctx.closePath();

    const baseAlpha = lane % 2 === 0 ? 0.032 : 0.018;
    if (activeFlash && (activeFlash.kind === 'wrong' || activeFlash.kind === 'miss')) {
      ctx.fillStyle = `rgba(244, 63, 94, ${baseAlpha + flashRatio * 0.24})`;
    } else if (activeFlash) {
      ctx.fillStyle = `rgba(${theme.rgb}, ${baseAlpha + flashRatio * 0.28})`;
    } else {
      ctx.fillStyle = `rgba(${theme.rgb}, ${baseAlpha})`;
    }
    ctx.fill();
  }

  // 3. Synchronized Scrolling Beat Lines
  const firstVisibleBeat = Math.max(0, Math.floor((trackTime - 0.5) / secondsPerBeat));
  const lastVisibleBeat = Math.ceil((trackTime + approachSeconds + 0.5) / secondsPerBeat);

  for (let beat = firstVisibleBeat; beat <= lastVisibleBeat; beat++) {
    const beatTime = beat * secondsPerBeat;
    const timeRemaining = beatTime - trackTime;
    const progress = 1 - timeRemaining / approachSeconds;
    if (progress < -0.02 || progress > 1.18) continue;

    const normY = projectProgress(progress);
    const y = m.yAt(normY);
    const w = m.widthAt(normY);
    const isMeasureBar = beat % 4 === 0;

    const alpha = Math.min(1, progress * 1.5) * (isMeasureBar ? 0.24 : 0.09);
    ctx.strokeStyle = isMeasureBar
      ? `rgba(226, 232, 240, ${alpha})`
      : `rgba(148, 163, 184, ${alpha})`;
    ctx.lineWidth = isMeasureBar ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(m.centerX - w / 2, y);
    ctx.lineTo(m.centerX + w / 2, y);
    ctx.stroke();
  }

  // 4. Inner Lane Divider Rails
  for (let i = 1; i < 4; i++) {
    const tx = topLeft + (i / 4) * m.topWidth;
    const bx = botLeft + (i / 4) * m.bottomWidth;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tx, m.topY);
    ctx.lineTo(bx, m.bottomY);
    ctx.stroke();
  }

  // 5. Hit Zone Strike Bar & 4 Tactile Lane Receptors
  const hitLeft = m.centerX - m.hitWidth / 2;
  const hitRight = m.centerX + m.hitWidth / 2;

  // Glow band across the hit line
  const hitBandGrad = ctx.createLinearGradient(0, m.hitY - 26, 0, m.hitY + 26);
  hitBandGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
  hitBandGrad.addColorStop(
    0.5,
    isOverdrive
      ? `rgba(251, 191, 36, ${0.15 + beatPulse * 0.1})`
      : `rgba(${state.accentRgb}, ${0.12 + beatPulse * 0.08})`
  );
  hitBandGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = hitBandGrad;
  ctx.fillRect(hitLeft, m.hitY - 26, m.hitWidth, 52);

  // Crisp studio strike rail
  ctx.strokeStyle = isOverdrive
    ? `rgba(251, 191, 36, ${0.65 + beatPulse * 0.3})`
    : `rgba(226, 232, 240, ${0.38 + beatPulse * 0.2})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hitLeft, m.hitY);
  ctx.lineTo(hitRight, m.hitY);
  ctx.stroke();

  // Next pending note for target spotlighting
  const nextPending = notes.find((n) => n.status === 'pending');

  // Render 4 recessed tactile lane receptors at hitY
  const receptorWidth = m.hitWidth / 4 - 16;
  const receptorHeight = 46;
  for (let lane = 0; lane < 4; lane++) {
    const theme = LANE_THEMES[lane];
    const cx = m.laneCenterX(lane as LaneIndex, 1);
    const rx = cx - receptorWidth / 2;
    const ry = m.hitY - receptorHeight / 2;

    const activeFlash = state.flashes.find(
      (f) => f.lane === lane && nowMs - f.startedAt < 260
    );
    const flashRatio = activeFlash ? 1 - (nowMs - activeFlash.startedAt) / 260 : 0;
    const isNextTarget =
      nextPending?.lane === lane && nextPending.targetTime - trackTime < 0.85;

    drawRoundedRect(ctx, rx, ry, receptorWidth, receptorHeight, 11);
    ctx.fillStyle = activeFlash
      ? activeFlash.kind === 'wrong' || activeFlash.kind === 'miss'
        ? `rgba(244, 63, 94, ${0.28 * flashRatio + 0.12})`
        : `rgba(${theme.rgb}, ${0.32 * flashRatio + 0.14})`
      : isNextTarget
        ? `rgba(${theme.rgb}, 0.12)`
        : 'rgba(15, 23, 42, 0.72)';
    ctx.fill();

    ctx.strokeStyle = activeFlash
      ? activeFlash.kind === 'wrong' || activeFlash.kind === 'miss'
        ? '#FB7185'
        : '#F8FAFC'
      : isNextTarget
        ? theme.hex
        : `rgba(${theme.rgb}, 0.42)`;
    ctx.lineWidth = isNextTarget || activeFlash ? 2 : 1.25;
    ctx.stroke();

    // Expanding shockwave ring on hit
    if (activeFlash && activeFlash.kind !== 'miss' && activeFlash.kind !== 'wrong') {
      const expand = (1 - flashRatio) * 28;
      drawRoundedRect(
        ctx,
        rx - expand,
        ry - expand * 0.55,
        receptorWidth + expand * 2,
        receptorHeight + expand * 1.1,
        14
      );
      ctx.strokeStyle = `rgba(${theme.rgb}, ${flashRatio * 0.75})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Subtle receptor footer label below the hit bar
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isNextTarget ? theme.hex : `rgba(${theme.rgb}, 0.65)`;
    ctx.fillText(theme.shortName, cx, m.hitY + receptorHeight / 2 + 15);
  }

  // 6. Render Notes back-to-front (horizon -> player) so closer notes stay cleanly on top
  const visibleNotes = notes
    .filter((note) => {
      if (note.status === 'hit') return false;
      const timeRemaining = note.targetTime - trackTime;
      const progress = 1 - timeRemaining / approachSeconds;
      return progress >= -0.02 && progress <= 1.22;
    })
    .sort((a, b) => b.targetTime - a.targetTime);

  for (const note of visibleNotes) {
    const timeRemaining = note.targetTime - trackTime;
    const progress = 1 - timeRemaining / approachSeconds;
    const normY = projectProgress(progress);
    const scale = 0.48 + 0.52 * normY;

    const cx = m.laneCenterX(note.lane, normY);
    const cy = m.yAt(normY);
    const laneW = m.widthAt(normY) / 4;
    const theme = LANE_THEMES[note.lane];
    const isMissed = note.status === 'missed';
    const isImmediate = nextPending?.uid === note.uid && timeRemaining <= 0.75 && timeRemaining >= -0.22;

    const cardW = Math.min(laneW - 10 * scale, 184 * scale);
    const cardH = 66 * scale;
    const bevelDepth = 6 * scale;
    const x = cx - cardW / 2;
    const y = cy - cardH / 2;

    const fadeIn = Math.min(1, Math.max(0, progress * 3.8));
    const fadeOut = isMissed ? Math.max(0.15, 1 - (progress - 1) * 3.5) : 1;
    ctx.save();
    ctx.globalAlpha = fadeIn * fadeOut;

    // Luminous spotlight halo for the imminent target note
    if (isImmediate && !isMissed) {
      ctx.shadowColor = theme.hex;
      ctx.shadowBlur = 18 + beatPulse * 10;
    }

    // 3D Sculpted Plinth (Keycap Bottom Wall)
    drawRoundedRect(ctx, x, y + bevelDepth, cardW, cardH, 12 * scale);
    ctx.fillStyle = isMissed ? '#3F1D2B' : theme.dimHex;
    ctx.fill();

    // Main Sculpted Keycap Surface
    ctx.shadowBlur = 0;
    drawRoundedRect(ctx, x, y, cardW, cardH, 12 * scale);
    const cardGrad = ctx.createLinearGradient(x, y, x, y + cardH);
    if (isMissed) {
      cardGrad.addColorStop(0, '#2A1620');
      cardGrad.addColorStop(1, '#1B1016');
    } else {
      cardGrad.addColorStop(0, '#1D2538');
      cardGrad.addColorStop(1, '#121826');
    }
    ctx.fillStyle = cardGrad;
    ctx.fill();

    // Crisp Glowing Outer Rim
    ctx.strokeStyle = isMissed
      ? 'rgba(244, 63, 94, 0.55)'
      : isImmediate
        ? '#F8FAFC'
        : theme.hex;
    ctx.lineWidth = (isImmediate ? 2.2 : 1.6) * scale;
    ctx.stroke();

    // Top specular accent LED strip
    drawRoundedRect(ctx, x + 10 * scale, y + 3.5 * scale, cardW - 20 * scale, 3 * scale, 2 * scale);
    ctx.fillStyle = isMissed ? 'rgba(244, 63, 94, 0.5)' : theme.hex;
    ctx.fill();

    // Keycap pills row (modifier pills + main key pill)
    const comboObj = getComboForOS(note.shortcut, os);
    const tokens = formatComboTokens(comboObj, os);

    const fontSize = Math.max(9, Math.round(13.5 * scale));
    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;

    const padX = 7 * scale;
    const pillH = 24 * scale;
    const gap = 5 * scale;
    const pillWidths = tokens.map((tok) => Math.max(22 * scale, ctx.measureText(tok).width + padX * 2));
    const totalPillsW =
      pillWidths.reduce((sum, w) => sum + w, 0) + gap * Math.max(0, tokens.length - 1);

    // Shrink cleanly if a 3-key combo is wider than the card
    const maxPillsW = cardW - 14 * scale;
    const fitScale = totalPillsW > maxPillsW ? maxPillsW / totalPillsW : 1;
    const finalPillH = pillH * fitScale;
    const finalGap = gap * fitScale;
    const finalWidths = pillWidths.map((w) => w * fitScale);
    const finalTotalW =
      finalWidths.reduce((sum, w) => sum + w, 0) + finalGap * Math.max(0, tokens.length - 1);

    if (fitScale < 1) {
      ctx.font = `700 ${Math.max(8, Math.round(fontSize * fitScale))}px "JetBrains Mono", monospace`;
    }

    let cursorX = cx - finalTotalW / 2;
    const pillY = y + 12 * scale;

    tokens.forEach((tok, idx) => {
      const pw = finalWidths[idx];
      const isMainKey = idx === tokens.length - 1;

      drawRoundedRect(ctx, cursorX, pillY, pw, finalPillH, 6 * scale * fitScale);
      if (isMissed) {
        ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
      } else if (isMainKey) {
        ctx.fillStyle = `rgba(${theme.rgb}, 0.22)`;
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      }
      ctx.fill();

      ctx.strokeStyle = isMissed
        ? 'rgba(244, 63, 94, 0.45)'
        : isMainKey
          ? theme.hex
          : 'rgba(226, 232, 240, 0.28)';
      ctx.lineWidth = Math.max(0.8, 1.2 * scale * fitScale);
      ctx.stroke();

      ctx.fillStyle = isMissed ? '#FDA4AF' : isMainKey ? '#FFFFFF' : '#CBD5E1';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tok, cursorX + pw / 2, pillY + finalPillH / 2 + 0.5);

      cursorX += pw + finalGap;
    });

    // Action label below keycaps
    const labelFontSize = Math.max(8.5, Math.round(11 * scale));
    ctx.font = `600 ${labelFontSize}px "Space Grotesk", system-ui, sans-serif`;
    ctx.fillStyle = isMissed ? '#FDA4AF' : '#E2E8F0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let actionText = note.shortcut.action;
    const maxLabelW = cardW - 14 * scale;
    while (actionText.length > 5 && ctx.measureText(actionText).width > maxLabelW) {
      actionText = `${actionText.slice(0, -2)}…`;
    }
    ctx.fillText(actionText, cx, y + cardH - 13 * scale);

    ctx.restore();
  }

  ctx.restore(); // End highway clip

  // 7. Outer Glowing Perspective Frame Rails
  ctx.save();
  ctx.strokeStyle = isOverdrive
    ? `rgba(251, 191, 36, ${0.58 + beatPulse * 0.3})`
    : `rgba(${state.accentRgb}, ${0.36 + beatPulse * 0.22})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(topLeft, m.topY);
  ctx.lineTo(botLeft, m.bottomY);
  ctx.moveTo(topRight, m.topY);
  ctx.lineTo(botRight, m.bottomY);
  ctx.stroke();
  ctx.restore();

  // 8. Update & Draw Hit Sparks
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life += dtSeconds;
    if (p.life >= p.maxLife) {
      state.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dtSeconds;
    p.y += p.vy * dtSeconds;
    p.vy += 420 * dtSeconds; // light gravity

    const alpha = 1 - p.life / p.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    ctx.restore();
  }

  // 9. Floating Timing Callouts (PERFECT / GOOD / MISS / WRONG)
  for (const callout of state.callouts) {
    const age = nowMs - callout.startedAt;
    if (age > 650) continue;
    const t = age / 650;
    const alpha = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
    const cx = m.laneCenterX(callout.lane, 1);
    const cy = m.hitY - 52 - t * 38;

    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '800 16px "JetBrains Mono", monospace';
    ctx.shadowColor = callout.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = callout.color;
    ctx.fillText(callout.text, cx, cy);

    if (callout.subtext) {
      ctx.shadowBlur = 0;
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(callout.subtext, cx, cy + 17);
    }
    ctx.restore();
  }
}
