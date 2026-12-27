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

/** Thick upward shockwave dome emitted directly from the programmer */
export interface ShockwaveRing {
  x: number;
  y: number;
  maxRadius: number;
  color: string;
  rgb: string;
  startedAt: number;
  durationMs: number;
  intensity: number;
}

/** Crisp shatter burst flash right on each brick caught by the shockwave */
export interface BrickImpactFlash {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  rgb: string;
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
  impacts: readonly BrickImpactFlash[];
  popups: readonly ScorePopup[];
  particles: ShardParticle[];
  motes: AmbientMote[];
  /** True on the Title screen background preview */
  previewMode?: boolean;
}

export function createAmbientMotes(width: number, height: number, count = 24): AmbientMote[] {
  const motes: AmbientMote[] = [];
  for (let i = 0; i < count; i++) {
    motes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: 12 + Math.random() * 20,
      size: 1.3 + Math.random() * 1.9,
      alpha: 0.1 + Math.random() * 0.2,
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
  const count = Math.round(14 + intensity * 5);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 95 + Math.random() * (215 + intensity * 38);
    // Mix dark black-brick masonry chunks with bright neon energy sparks!
    const chunkColor =
      i % 5 === 0 ? '#FFFFFF' : i % 2 === 0 ? '#1A1F2B' : color;
    particles.push({
      x: cx + (Math.random() - 0.5) * 56,
      y: cy + (Math.random() - 0.5) * 26,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 75,
      w: 5 + Math.random() * 7,
      h: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 12,
      color: chunkColor,
      life: 0,
      maxLife: 0.42 + Math.random() * 0.3,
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

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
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

/**
 * Cozy night study bedroom backdrop with sloped attic roofs & timber rafters on the
 * left and right, bedroom window, floating bookshelf, and warm study lamp glow.
 */
function drawStudyRoomBackdrop(
  ctx: CanvasRenderingContext2D,
  layout: ArenaLayout,
  nowMs: number,
  beatPulse: number,
  accentHex: string,
  accentRgb: string,
  dangerRatio: number
): void {
  const { width, height, deskFloorY } = layout;

  // 1. Deep Night Bedroom Wall Base
  const wallGrad = ctx.createLinearGradient(0, 0, 0, height);
  wallGrad.addColorStop(0, '#070911');
  wallGrad.addColorStop(0.55, '#0C101C');
  wallGrad.addColorStop(1, '#121826');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(-10, -10, width + 20, height + 20);

  // Subtle vertical bedroom wallpaper / plaster stripes (very low contrast)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.012)';
  for (let sx = 0; sx < width; sx += 44) {
    ctx.fillRect(sx, 0, 20, height);
  }

  // 2. Bedroom Floor & Warm Dark-Wood Wainscoting / Baseboard behind programmer
  const floorTopY = height - 46;
  ctx.fillStyle = '#0A0D16';
  ctx.fillRect(0, floorTopY, width, height - floorTopY + 10);

  // Wainscoting lower wall panel
  const wainscotTop = deskFloorY + 6;
  const wainscotGrad = ctx.createLinearGradient(0, wainscotTop, 0, floorTopY);
  wainscotGrad.addColorStop(0, '#131927');
  wainscotGrad.addColorStop(1, '#0E131F');
  ctx.fillStyle = wainscotGrad;
  ctx.fillRect(0, wainscotTop, width, Math.max(0, floorTopY - wainscotTop));

  // Subtle wood molding trim line
  ctx.fillStyle = '#1E263A';
  ctx.fillRect(0, wainscotTop, width, 3);
  ctx.fillStyle = '#263047';
  ctx.fillRect(0, floorTopY - 3, width, 3);

  // 3. Left & Right Sloped Attic Roof Eaves with Timber Rafters Texture
  const sideSpan = Math.max(90, Math.min(230, layout.playLeft + 42));
  const roofBottomY = Math.min(deskFloorY - 22, height * 0.62);

  // Helper to draw a sloped attic roof flank (side = -1 left, +1 right)
  const drawRoofSlope = (isLeft: boolean) => {
    ctx.save();
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(0, 0);
      ctx.lineTo(sideSpan * 1.15, 0);
      ctx.lineTo(0, roofBottomY);
    } else {
      ctx.moveTo(width, 0);
      ctx.lineTo(width - sideSpan * 1.15, 0);
      ctx.lineTo(width, roofBottomY);
    }
    ctx.closePath();

    // Rich dark timber attic roof fill
    const roofGrad = ctx.createLinearGradient(
      isLeft ? 0 : width,
      0,
      isLeft ? sideSpan : width - sideSpan,
      roofBottomY * 0.55
    );
    roofGrad.addColorStop(0, '#1B1820');
    roofGrad.addColorStop(0.6, '#141520');
    roofGrad.addColorStop(1, '#0E1019');
    ctx.fillStyle = roofGrad;
    ctx.fill();

    // Clip to roof triangle and draw diagonal roof wooden planks & shingle/rafter ribs
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 224, 185, 0.07)';
    ctx.lineWidth = 2;
    const step = 22;
    for (let offset = -roofBottomY; offset < sideSpan * 1.5; offset += step) {
      ctx.beginPath();
      if (isLeft) {
        ctx.moveTo(offset, 0);
        ctx.lineTo(offset - roofBottomY * 0.52, roofBottomY);
      } else {
        ctx.moveTo(width - offset, 0);
        ctx.lineTo(width - offset + roofBottomY * 0.52, roofBottomY);
      }
      ctx.stroke();
    }

    // Horizontal roof purlin cross-beams
    ctx.strokeStyle = 'rgba(8, 10, 16, 0.65)';
    ctx.lineWidth = 3;
    for (let ry = 42; ry < roofBottomY; ry += 56) {
      ctx.beginPath();
      ctx.moveTo(isLeft ? 0 : width - sideSpan * 1.2, ry);
      ctx.lineTo(isLeft ? sideSpan * 1.2 : width, ry);
      ctx.stroke();
    }
    ctx.restore();

    // Bold inner attic roof beam (rafter border framing the study room!)
    ctx.save();
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(sideSpan * 1.15, -4);
      ctx.lineTo(-4, roofBottomY);
    } else {
      ctx.moveTo(width - sideSpan * 1.15, -4);
      ctx.lineTo(width + 4, roofBottomY);
    }
    ctx.strokeStyle = '#2B2428';
    ctx.lineWidth = 10;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(253, 224, 171, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  };

  drawRoofSlope(true);
  drawRoofSlope(false);

  // 4. Cozy Bedroom Side Props (shown cleanly when viewport has room beside the desk)
  const roomMargin = Math.max(0, (width - 260) / 2);
  if (roomMargin >= 130) {
    // --- LEFT WALL: Cozy Night Bedroom Window with Moonlight & Framed Poster ---
    const winW = Math.min(84, Math.max(54, roomMargin * 0.36));
    const winH = 92;
    const winX = Math.max(18, Math.min(layout.playLeft * 0.45, width * 0.06));
    const winY = Math.max(roofBottomY - 12, deskFloorY - 96);

    if (winY + winH < floorTopY - 8) {
      // Soft moonlight wash on bedroom wall
      const moonWash = ctx.createRadialGradient(
        winX + winW / 2,
        winY + winH / 2,
        10,
        winX + winW / 2,
        winY + winH / 2,
        130
      );
      moonWash.addColorStop(0, 'rgba(96, 165, 250, 0.12)');
      moonWash.addColorStop(1, 'rgba(96, 165, 250, 0)');
      ctx.fillStyle = moonWash;
      ctx.fillRect(winX - 70, winY - 40, winW + 140, winH + 100);

      // Night sky window glass
      drawRoundedRect(ctx, winX, winY, winW, winH, 4);
      const skyGrad = ctx.createLinearGradient(winX, winY, winX, winY + winH);
      skyGrad.addColorStop(0, '#0C1730');
      skyGrad.addColorStop(1, '#182848');
      ctx.fillStyle = skyGrad;
      ctx.fill();

      // Tiny crescent moon & twinkling stars outside
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(winX + winW * 0.72, winY + 22, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F1C36';
      ctx.beginPath();
      ctx.arc(winX + winW * 0.72 + 3.2, winY + 20.5, 5.5, 0, Math.PI * 2);
      ctx.fill();

      const twinkle = 0.45 + 0.45 * Math.sin(nowMs * 0.003);
      ctx.fillStyle = `rgba(226, 232, 240, ${twinkle})`;
      ctx.fillRect(winX + 14, winY + 18, 2, 2);
      ctx.fillRect(winX + 28, winY + 34, 1.8, 1.8);
      ctx.fillRect(winX + winW * 0.6, winY + 46, 1.8, 1.8);

      // Window panes & dark wood sill
      ctx.strokeStyle = '#252B3B';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(winX, winY, winW, winH);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(winX + winW / 2, winY);
      ctx.lineTo(winX + winW / 2, winY + winH);
      ctx.moveTo(winX, winY + winH * 0.54);
      ctx.lineTo(winX + winW, winY + winH * 0.54);
      ctx.stroke();

      // Sill ledge
      ctx.fillStyle = '#2D3446';
      ctx.fillRect(winX - 6, winY + winH, winW + 12, 6);
    }

    // --- RIGHT WALL: Floating Study Bookshelf + Potted Plant + Warm Study Lamp ---
    const shelfW = Math.min(92, Math.max(60, roomMargin * 0.4));
    const shelfX = width - shelfW - Math.max(18, Math.min(layout.playLeft * 0.45, width * 0.06));
    const shelfY = Math.max(roofBottomY + 26, deskFloorY - 54);

    if (shelfY < floorTopY - 24) {
      // Warm cozy study corner ambient glow
      const lampGlow = ctx.createRadialGradient(
        shelfX + shelfW * 0.5,
        shelfY + 42,
        6,
        shelfX + shelfW * 0.5,
        shelfY + 42,
        125
      );
      lampGlow.addColorStop(
        0,
        dangerRatio > 0.65
          ? `rgba(244, 63, 94, ${0.14 + beatPulse * 0.08})`
          : `rgba(251, 191, 36, ${0.12 + beatPulse * 0.04})`
      );
      lampGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = lampGlow;
      ctx.fillRect(shelfX - 70, shelfY - 50, shelfW + 140, 175);

      // Wooden wall shelf plank
      ctx.fillStyle = '#362D2A';
      ctx.fillRect(shelfX, shelfY, shelfW, 6);
      ctx.fillStyle = '#221C1C';
      ctx.fillRect(shelfX + 10, shelfY + 6, 4, 10);
      ctx.fillRect(shelfX + shelfW - 14, shelfY + 6, 4, 10);

      // Row of stacked study books on shelf
      const books = [
        { w: 9, h: 26, c: '#334155' },
        { w: 7, h: 22, c: '#475569' },
        { w: 10, h: 28, c: '#1E3A5F' },
        { w: 8, h: 20, c: '#4C1D95' },
        { w: 9, h: 25, c: '#3F3F46' },
      ];
      let bx = shelfX + 6;
      for (const bk of books) {
        if (bx + bk.w > shelfX + shelfW - 22) break;
        ctx.fillStyle = bk.c;
        ctx.fillRect(bx, shelfY - bk.h, bk.w, bk.h);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(bx + 1, shelfY - bk.h + 4, bk.w - 2, 2);
        bx += bk.w + 2;
      }

      // Cute tiny potted plant on the right end of shelf
      const potX = shelfX + shelfW - 18;
      ctx.fillStyle = '#7C2D12';
      ctx.fillRect(potX, shelfY - 12, 12, 12);
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.ellipse(potX + 6, shelfY - 16, 7, 5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.ellipse(potX + 8, shelfY - 19, 4, 6, 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Subtle LED bias strip glow below shelf synced gently to beat
      ctx.fillStyle = `rgba(${accentRgb}, ${0.22 + beatPulse * 0.2})`;
      ctx.fillRect(shelfX + 4, shelfY + 6, shelfW - 8, 2);
    }
  }

  // Subtle ambient warm study lamp standing near right side of programmer desk
  const deskLampX = layout.programmerX + 122;
  const deskLampBaseY = height - 46;
  if (deskLampX + 24 < width) {
    ctx.save();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(deskLampX, deskLampBaseY);
    ctx.lineTo(deskLampX + 4, deskLampBaseY - 46);
    ctx.lineTo(deskLampX - 10, deskLampBaseY - 62);
    ctx.stroke();

    // Lamp shade
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.moveTo(deskLampX - 18, deskLampBaseY - 62);
    ctx.lineTo(deskLampX - 4, deskLampBaseY - 68);
    ctx.lineTo(deskLampX - 2, deskLampBaseY - 56);
    ctx.closePath();
    ctx.fill();

    // Warm cone of study light over desk
    const coneGrad = ctx.createRadialGradient(
      deskLampX - 16,
      deskLampBaseY - 52,
      2,
      deskLampX - 24,
      deskLampBaseY - 34,
      68
    );
    coneGrad.addColorStop(0, 'rgba(253, 224, 71, 0.22)');
    coneGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.arc(deskLampX - 18, deskLampBaseY - 48, 64, 0, Math.PI * 2);
    ctx.fill();

    // Lamp base
    ctx.fillStyle = '#475569';
    ctx.fillRect(deskLampX - 9, deskLampBaseY - 3, 18, 4);
    ctx.restore();
  }

  // Unused parameter guard: subtly reflect pack accent on desk edge aura
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.04;
  ctx.fillRect(0, floorTopY, width, 2);
  ctx.globalAlpha = 1;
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

  // Floor radial glow beneath the study desk
  const glowGrad = ctx.createRadialGradient(cx, deskY + 8, 12, cx, deskY + 8, 185);
  glowGrad.addColorStop(
    0,
    strikeFlash > 0
      ? `rgba(34, 211, 238, ${0.46 * strikeFlash + 0.2})`
      : dangerRatio > 0.6
        ? `rgba(244, 63, 94, ${0.24 + beatPulse * 0.14})`
        : `rgba(${accentRgb}, ${0.18 + beatPulse * 0.1})`
  );
  glowGrad.addColorStop(1, 'rgba(8, 11, 18, 0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(cx - 200, deskY - 80, 400, 140);

  // Desk tabletop & legs
  const deskW = 196;
  drawRoundedRect(ctx, cx - deskW / 2, deskY, deskW, 12, 3);
  ctx.fillStyle = '#241E1D';
  ctx.fill();
  ctx.strokeStyle = strikeFlash > 0 ? '#67E8F9' : '#3E3330';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Desk side legs
  ctx.fillStyle = '#141720';
  ctx.fillRect(cx - deskW / 2 + 12, deskY + 12, 10, floorY - (deskY + 12));
  ctx.fillRect(cx + deskW / 2 - 22, deskY + 12, 10, floorY - (deskY + 12));

  // Dual glowing studio monitors on the desk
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

  // Programmer Character (hoodie + headphones + animated typing hands)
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

  ctx.fillStyle = accentHex;
  ctx.fillRect(cx - 2, bodyY + 8, 4, 14);

  // Head
  const headY = bodyY - 14;
  ctx.beginPath();
  ctx.arc(cx, headY, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#FDE68A';
  ctx.fill();

  // Dark hair silhouette
  ctx.beginPath();
  ctx.arc(cx, headY - 2, 15.5, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fillStyle = '#0F172A';
  ctx.fill();

  // Cyber Glasses / Visor
  drawRoundedRect(ctx, cx - 10, headY - 3, 8.5, 5.5, 2);
  drawRoundedRect(ctx, cx + 1.5, headY - 3, 8.5, 5.5, 2);
  ctx.fillStyle = dangerRatio > 0.68 ? '#FB7185' : '#38BDF8';
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Headphones
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, headY - 1, 17, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();

  for (const dir of [-1, 1]) {
    drawRoundedRect(ctx, cx + dir * 15 - 3, headY - 6, 6, 12, 3);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Animated Typing Hands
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

  // Sweat drop in danger zone
  if (dangerRatio > 0.65 && !crushed) {
    const dropY = headY - 12 + ((nowMs * 0.04) % 10);
    ctx.beginPath();
    ctx.arc(cx + 22, dropY, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#38BDF8';
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Renders one solid, opaque, dark-black real masonry brick with chiseled mortar outline,
 * subtle stone grain texture, and high-contrast crisp keycap + action label.
 */
function drawSolidBlackBrick(
  ctx: CanvasRenderingContext2D,
  brick: BrickEntity,
  rect: { x: number; y: number; w: number; h: number; cx: number; cy: number; bottomY: number },
  state: ArenaRenderState,
  beatPulse: number
): void {
  const { layout, nowMs, os, emulateMacCmdOnWin, heldMods } = state;
  const theme = LANE_THEMES[brick.shortcut.lane];
  const distToFloor = layout.deskFloorY - rect.bottomY;
  const isThreat = !state.previewMode && distToFloor < 120;
  const modMatched =
    !state.previewMode && brickMatchesHeldMod(brick, os, emulateMacCmdOnWin, heldMods);

  // Subtle deterministic stone shade variance per brick (looks like real hand-laid masonry!)
  const seed = hashString(brick.uid);
  const shadeShift = (seed % 7) - 3; // -3..+3 lightness tweak

  const spawnAge = Math.min(1, Math.max(0, (nowMs - brick.spawnedAtMs) / 200));
  const easeScale = 0.92 + 0.08 * spawnAge;

  ctx.save();
  if (state.previewMode) {
    ctx.globalAlpha = 0.62;
  }
  ctx.translate(rect.cx, rect.cy);
  ctx.scale(easeScale, easeScale);
  ctx.translate(-rect.cx, -rect.cy);

  const x = Math.round(rect.x);
  const y = Math.round(rect.y);
  const w = Math.ceil(rect.w);
  const h = Math.ceil(rect.h);

  // 1. Solid Pitch-Black Mortar Backing (completely opaque — blocks anything behind!)
  ctx.fillStyle = '#030407';
  ctx.fillRect(x, y, w, h);

  // 2. Solid Opaque Matte-Black Masonry Brick Face (inset 2px for crisp real mortar seam!)
  const bx = x + 2;
  const by = y + 2;
  const bw = w - 4;
  const bh = h - 4;

  const rTop = Math.max(8, (modMatched ? 22 : 16) + shadeShift);
  const gTop = Math.max(9, (modMatched ? 26 : 18) + shadeShift);
  const bTop = Math.max(12, (modMatched ? 34 : 23) + shadeShift);

  const faceGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
  faceGrad.addColorStop(0, `rgb(${rTop}, ${gTop}, ${bTop})`);
  faceGrad.addColorStop(0.55, `rgb(${Math.max(5, rTop - 5)}, ${Math.max(6, gTop - 5)}, ${Math.max(8, bTop - 5)})`);
  faceGrad.addColorStop(1, '#06070B');
  ctx.fillStyle = faceGrad;
  ctx.fillRect(bx, by, bw, bh);

  // 3. Subtle Procedural Stone / Masonry Grain Texture (non-flickering, seeded per brick)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.028)';
  for (let i = 0; i < 6; i++) {
    const gx = bx + 6 + (((seed >>> (i * 4)) * 19 + i * 29) % Math.max(10, bw - 14));
    const gy = by + 5 + (((seed >>> (i * 3 + 2)) * 13 + i * 17) % Math.max(8, bh - 10));
    const gw = 4 + ((seed >>> i) % 8);
    ctx.fillRect(gx, gy, gw, 1.5);
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  for (let i = 0; i < 4; i++) {
    const px = bx + 8 + (((seed >>> (i * 5 + 1)) * 23 + i * 31) % Math.max(10, bw - 16));
    const py = by + 6 + (((seed >>> (i * 4 + 3)) * 11 + i * 19) % Math.max(8, bh - 12));
    ctx.fillRect(px, py, 3, 2);
  }

  // 4. Chiseled Masonry 3D Bevel Edges (top/left catch faint light, bottom/right deep shadow)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.fillRect(bx, by, bw, 2); // top edge
  ctx.fillRect(bx, by, 2, bh); // left edge

  ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.fillRect(bx, by + bh - 3, bw, 3); // bottom shadow lip
  ctx.fillRect(bx + bw - 2, by, 2, bh); // right shadow lip

  // 5. Brick Outline & Subtle Category/Threat Rim
  ctx.strokeStyle = isThreat
    ? beatPulse > 0.35
      ? '#FB7185'
      : '#E11D48'
    : modMatched
      ? '#FFFFFF'
      : `rgba(${theme.rgb}, 0.55)`;
  ctx.lineWidth = isThreat || modMatched ? 2 : 1.25;
  ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

  // Thin crisp top category strip (keeps brick unmistakably dark black while signaling lane color)
  ctx.fillStyle = isThreat ? '#FB7185' : theme.hex;
  ctx.fillRect(bx + 8, by + 2, bw - 16, 2.5);

  // 6. CRISP HIGH-CONTRAST KEYCAP PILLS ON JET-BLACK BRICK
  const combo = getComboForOS(brick.shortcut, os);
  const tokens = formatComboTokens(combo, os);

  const baseFontSize = w < 125 ? 11.5 : 13.5;
  ctx.font = `800 ${baseFontSize}px "JetBrains Mono", monospace`;

  const padX = w < 125 ? 6 : 8;
  const pillH = w < 125 ? 22 : 25;
  const gap = 5;
  const pillWidths = tokens.map((tok) => Math.max(24, ctx.measureText(tok).width + padX * 2));
  const totalW = pillWidths.reduce((s, pw) => s + pw, 0) + gap * Math.max(0, tokens.length - 1);

  const maxInnerW = bw - 12;
  const fit = totalW > maxInnerW ? maxInnerW / totalW : 1;
  const finalPillH = Math.round(pillH * fit);
  const finalGap = Math.max(3, gap * fit);
  const finalWidths = pillWidths.map((pw) => pw * fit);
  const finalTotalW =
    finalWidths.reduce((s, pw) => s + pw, 0) + finalGap * Math.max(0, tokens.length - 1);

  ctx.font = `800 ${Math.max(10, Math.round(baseFontSize * fit))}px "JetBrains Mono", monospace`;

  let cursorX = rect.cx - finalTotalW / 2;
  const pillY = by + 9;

  tokens.forEach((tok, idx) => {
    const pw = finalWidths[idx];
    const isMain = idx === tokens.length - 1;

    drawRoundedRect(ctx, cursorX, pillY, pw, finalPillH, 5);
    ctx.fillStyle = isMain ? `rgba(${theme.rgb}, 0.28)` : '#1C2230';
    ctx.fill();

    ctx.strokeStyle = isMain ? theme.hex : '#64748B';
    ctx.lineWidth = isMain ? 1.6 : 1.2;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tok, cursorX + pw / 2, pillY + finalPillH / 2 + 0.5);

    cursorX += pw + finalGap;
  });

  // 7. CRISP HIGH-CONTRAST ACTION LABEL
  const labelSize = w < 125 ? 10.5 : 12.5;
  ctx.font = `700 ${labelSize}px "Space Grotesk", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let label = brick.shortcut.action;
  const maxLabelW = bw - 10;
  while (label.length > 5 && ctx.measureText(label).width > maxLabelW) {
    label = `${label.slice(0, -2)}…`;
  }

  const labelY = by + bh - 12;
  ctx.fillStyle = '#000000';
  ctx.fillText(label, rect.cx, labelY + 1);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText(label, rect.cx, labelY);

  ctx.restore();
}

/**
 * Renders the THICK upward-expanding Programmer Shockwave Dome/Arc!
 * Originates directly from the programmer and sweeps upward across the masonry wall.
 */
function drawProgrammerShockwave(
  ctx: CanvasRenderingContext2D,
  sw: ShockwaveRing,
  nowMs: number
): void {
  const age = nowMs - sw.startedAt;
  if (age > sw.durationMs) return;
  const t = age / sw.durationMs;
  const eased = 1 - Math.pow(1 - t, 3);
  const r = Math.max(24, sw.maxRadius * eased);
  const alpha = Math.pow(1 - t, 1.15);

  const thickBase = 16 + Math.min(14, (sw.intensity - 1) * 5);
  const arcStart = Math.PI * 1.03; // Left floor edge sweeping over the top dome
  const arcEnd = Math.PI * 1.97;   // Right floor edge

  ctx.save();

  // 1. Wide luminous energy trail filling behind the expanding dome wavefront
  const bandInner = Math.max(8, r - thickBase * 3.4);
  const trailGrad = ctx.createRadialGradient(sw.x, sw.y, bandInner, sw.x, sw.y, r + 6);
  trailGrad.addColorStop(0, `rgba(${sw.rgb}, 0)`);
  trailGrad.addColorStop(0.55, `rgba(${sw.rgb}, ${alpha * 0.24})`);
  trailGrad.addColorStop(0.88, `rgba(${sw.rgb}, ${alpha * 0.56})`);
  trailGrad.addColorStop(1, `rgba(255, 255, 255, ${alpha * 0.18})`);

  ctx.fillStyle = trailGrad;
  ctx.beginPath();
  ctx.arc(sw.x, sw.y, r + 4, arcStart, arcEnd, false);
  ctx.arc(sw.x, sw.y, bandInner, arcEnd, arcStart, true);
  ctx.closePath();
  ctx.fill();

  // 2. Thick Glowing Primary Shockwave Arc (heavy DAR! wave front)
  ctx.lineCap = 'round';
  ctx.shadowColor = sw.color;
  ctx.shadowBlur = 26;
  ctx.strokeStyle = sw.color;
  ctx.globalAlpha = alpha * 0.96;
  ctx.lineWidth = thickBase * (1 - t * 0.35);
  ctx.beginPath();
  ctx.arc(sw.x, sw.y, r, arcStart, arcEnd);
  ctx.stroke();

  // 3. Blazing White-Hot Energy Core right along the leading crest
  ctx.shadowBlur = 12;
  ctx.shadowColor = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';
  ctx.globalAlpha = alpha * 0.88;
  ctx.lineWidth = Math.max(2.5, thickBase * 0.32 * (1 - t * 0.4));
  ctx.beginPath();
  ctx.arc(sw.x, sw.y, r + 1.5, arcStart + 0.04, arcEnd - 0.04);
  ctx.stroke();

  // 4. Secondary trailing compression ripple arc behind the main shockwave
  if (r > 70) {
    ctx.shadowBlur = 0;
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = alpha * 0.48;
    ctx.lineWidth = Math.max(2, thickBase * 0.28 * (1 - t * 0.45));
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, r * 0.84, arcStart + 0.05, arcEnd - 0.05);
    ctx.stroke();
  }

  ctx.restore();
}

export function renderArena(
  ctx: CanvasRenderingContext2D,
  state: ArenaRenderState,
  dtSeconds: number
): void {
  const { layout, nowMs, beatPhase, bricks, wallOffsetY } = state;
  const { width, height } = layout;
  const beatPulse = Math.pow(1 - beatPhase, 3.2);
  const strikeFlash = Math.max(0, 1 - (nowMs - state.strikeGlowAt) / 260);

  ctx.save();

  // Camera micro-shake on heavy shockwave impacts
  if (nowMs < state.shakeUntilMs) {
    const shakeMag = ((state.shakeUntilMs - nowMs) / 200) * 6.5;
    ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
  }

  // 1. Cozy Night Bedroom / Attic Study Backdrop (NO columns!)
  drawStudyRoomBackdrop(
    ctx,
    layout,
    nowMs,
    beatPulse,
    state.accentHex,
    state.accentRgb,
    state.dangerRatio
  );

  // 2. Subtle Floating Ambient Motes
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

  // 3. Danger Floor Line right above the programmer's study desk
  if (!state.previewMode) {
    const isDanger = state.dangerRatio > 0.5;
    const lineColor = isDanger
      ? `rgba(244, 63, 94, ${0.6 + beatPulse * 0.4})`
      : `rgba(${state.accentRgb}, ${0.26 + beatPulse * 0.16})`;

    if (state.dangerRatio > 0.35) {
      const warnGrad = ctx.createLinearGradient(0, layout.deskFloorY - 90, 0, layout.deskFloorY);
      warnGrad.addColorStop(0, 'rgba(244, 63, 94, 0)');
      warnGrad.addColorStop(1, `rgba(244, 63, 94, ${state.dangerRatio * 0.24})`);
      ctx.fillStyle = warnGrad;
      ctx.fillRect(layout.playLeft, layout.deskFloorY - 90, layout.playWidth, 90);
    }

    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = isDanger ? 2.2 : 1.4;
    ctx.beginPath();
    ctx.moveTo(layout.playLeft, layout.deskFloorY);
    ctx.lineTo(layout.playLeft + layout.playWidth, layout.deskFloorY);
    ctx.stroke();
    ctx.restore();

    if (isDanger) {
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillStyle = '#FDA4AF';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('DANGER LINE', layout.playLeft + layout.playWidth, layout.deskFloorY - 5);
    }
  }

  // 4. Solid Opaque Staggered Black Masonry Brick Wall (5-4 alternating, touching edge-to-edge!)
  for (const brick of bricks) {
    if (brick.state !== 'active') continue;
    const rect = getBrickRect(brick, wallOffsetY, layout);
    if (rect.bottomY < -20 || rect.y > height + 20) continue;
    drawSolidBlackBrick(ctx, brick, rect, state, beatPulse);
  }

  // 5. Shattered Brick Impact Flashes
  for (const imp of state.impacts) {
    const age = nowMs - imp.startedAt;
    if (age < 0 || age > imp.durationMs) continue;
    const t = age / imp.durationMs;
    const alpha = 1 - t;

    ctx.save();
    ctx.globalAlpha = alpha * 0.85;
    ctx.fillStyle = `rgba(${imp.rgb}, ${alpha * 0.45})`;
    const expand = t * 14;
    ctx.fillRect(
      imp.x - expand / 2,
      imp.y - expand / 2,
      imp.w + expand,
      imp.h + expand
    );
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5 * alpha;
    ctx.strokeRect(
      imp.x - expand / 2,
      imp.y - expand / 2,
      imp.w + expand,
      imp.h + expand
    );
    ctx.restore();
  }

  // 6. THICK Upward Programmer Shockwave Arcs ("DAR!") — ZERO laser beams!
  for (const sw of state.shockwaves) {
    drawProgrammerShockwave(ctx, sw, nowMs);
  }

  // 7. Black Brick Masonry Chunks & Energy Shard Particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life += dtSeconds;
    if (p.life >= p.maxLife) {
      state.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dtSeconds;
    p.y += p.vy * dtSeconds;
    p.vy += 490 * dtSeconds;
    p.rot += p.vrot * dtSeconds;

    const alpha = 1 - p.life / p.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.color !== '#1A1F2B') {
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
    }
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }

  // 8. Animated Programmer Character Studying at Desk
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

  // 9. Floating Score Popups ("+450 · DAR! x3 SHOCKWAVE")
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
