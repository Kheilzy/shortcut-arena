import { LANE_THEMES } from '../data/packs';
import type {
  ArenaLayout,
  BrickEntity,
  DifficultyStage,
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
  stageId: DifficultyStage;
  /** Smoothly interpolated sky state: 0 = EASY sunset, 1 = NORMAL night, 2 = HARDCORE bright-moon midnight */
  skyProgress: number;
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

type RgbTuple = readonly [number, number, number];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function mixRgb(a: RgbTuple, b: RgbTuple, t: number): RgbTuple {
  const k = clamp01(t);
  return [
    Math.round(lerp(a[0], b[0], k)),
    Math.round(lerp(a[1], b[1], k)),
    Math.round(lerp(a[2], b[2], k)),
  ];
}

function mixThreeStageRgb(
  easy: RgbTuple,
  normal: RgbTuple,
  hardcore: RgbTuple,
  skyProgress: number
): RgbTuple {
  if (skyProgress <= 1) {
    return mixRgb(easy, normal, skyProgress);
  }
  return mixRgb(normal, hardcore, skyProgress - 1);
}

function rgbStr(c: RgbTuple, alpha = 1): string {
  return alpha >= 1
    ? `rgb(${c[0]}, ${c[1]}, ${c[2]})`
    : `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha})`;
}

/** Deterministic night star positions across normalized sky coordinates (x in 0..1, y in 0..1) */
const SKY_STARS: readonly { x: number; y: number; r: number; phase: number; bright: boolean }[] =
  Array.from({ length: 46 }, (_, i) => {
    const h1 = hashString(`star-x-${i}`);
    const h2 = hashString(`star-y-${i}`);
    return {
      x: (h1 % 1000) / 1000,
      y: 0.04 + ((h2 % 880) / 1000),
      r: i % 5 === 0 ? 1.85 : i % 2 === 0 ? 1.3 : 0.95,
      phase: (i * 1.37) % (Math.PI * 2),
      bright: i % 4 === 0,
    };
  });

/**
 * Open-top house cutaway with dynamic 3-stage sky above the horizon blend line:
 * - EASY (0): Warm sunset dusk sky (sore hari) with soft setting sun & clouds
 * - NORMAL (1): Calm starry night sky (malam hari) with crescent moon
 * - HARDCORE (2): Intense midnight sky (tengah malam) with large bright full moon & moonbeams
 * Compact lower roof eaves frame the outer left/right flanks, while the bedroom window
 * and study bookshelf sit cleanly inside the slim room walls flanking the programmer.
 */
function drawStudyRoomBackdrop(
  ctx: CanvasRenderingContext2D,
  layout: ArenaLayout,
  nowMs: number,
  beatPulse: number,
  accentHex: string,
  accentRgb: string,
  dangerRatio: number,
  skyProgress: number
): void {
  const { width, height, deskFloorY } = layout;
  const horizonY = Math.round(height * 0.46);
  const floorTopY = height - 44;

  // Slim vertical house interior boundaries snug around the brick arena
  const roomLeft = Math.max(12, Math.round(layout.playLeft - 8));
  const roomRight = Math.min(width - 12, Math.round(layout.playLeft + layout.playWidth + 8));
  const roomWidth = roomRight - roomLeft;

  const sunsetWeight = clamp01(1 - skyProgress); // 1 on EASY -> 0 on NORMAL
  const nightWeight = clamp01(skyProgress); // 0 on EASY -> 1 on NORMAL/HARDCORE
  const hardcoreWeight = clamp01(skyProgress - 1); // 0 on EASY/NORMAL -> 1 on HARDCORE

  // Sky palettes per stage: EASY (Sore), NORMAL (Malam), HARDCORE (Tengah Malam Bulan Terang)
  const skyTop = mixThreeStageRgb([28, 24, 58], [6, 11, 26], [3, 6, 16], skyProgress);
  const skyMid = mixThreeStageRgb([98, 47, 74], [13, 25, 54], [9, 17, 39], skyProgress);
  const skyHorizon = mixThreeStageRgb([188, 96, 68], [22, 39, 74], [24, 39, 78], skyProgress);
  const roomWallTop = mixThreeStageRgb([24, 21, 34], [14, 19, 32], [11, 16, 30], skyProgress);
  const roomWallBottom = mixThreeStageRgb([15, 16, 26], [11, 15, 25], [9, 13, 24], skyProgress);

  // 1. FULL-WIDTH OPEN SKY BASE (fills top & outer flanks all the way down to horizon/floor)
  const outerSkyGrad = ctx.createLinearGradient(0, 0, 0, floorTopY);
  outerSkyGrad.addColorStop(0, rgbStr(skyTop));
  outerSkyGrad.addColorStop(0.32, rgbStr(skyMid));
  outerSkyGrad.addColorStop(0.54, rgbStr(skyHorizon));
  outerSkyGrad.addColorStop(0.84, rgbStr(roomWallTop));
  outerSkyGrad.addColorStop(1, rgbStr(roomWallBottom));
  ctx.fillStyle = outerSkyGrad;
  ctx.fillRect(-10, -10, width + 20, height + 20);

  // 2. CELESTIAL SKY ELEMENTS (Open sky above horizonY, positioned clearly in side sky & upper air)
  const leftSkyCx = roomLeft > 72 ? roomLeft * 0.5 : width * 0.1;
  const rightSkyCx = width - roomRight > 72 ? roomRight + (width - roomRight) * 0.5 : width * 0.9;

  // --- EASY (Sore Hari): Warm low setting sun glow + drifting soft dusk clouds ---
  if (sunsetWeight > 0.02) {
    ctx.save();
    ctx.globalAlpha = sunsetWeight;

    const sunX = leftSkyCx;
    const sunY = Math.max(66, horizonY * 0.66);

    // Wide warm horizon sunset wash across the open sky
    const duskWash = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, Math.max(260, width * 0.36));
    duskWash.addColorStop(0, 'rgba(253, 186, 116, 0.42)');
    duskWash.addColorStop(0.35, 'rgba(234, 118, 84, 0.24)');
    duskWash.addColorStop(1, 'rgba(188, 96, 68, 0)');
    ctx.fillStyle = duskWash;
    ctx.fillRect(0, 0, width, horizonY + 90);

    // Soft glowing setting sun orb
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, 22);
    sunGrad.addColorStop(0, 'rgba(255, 243, 210, 0.95)');
    sunGrad.addColorStop(0.55, 'rgba(251, 146, 60, 0.78)');
    sunGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
    ctx.fill();

    // Gentle drifting warm dusk clouds in upper sky
    const drift = (nowMs * 0.008) % (width + 240);
    ctx.fillStyle = 'rgba(253, 186, 152, 0.14)';
    for (let c = 0; c < 4; c++) {
      const cx = ((c * 310 + drift) % (width + 220)) - 110;
      const cy = 38 + (c % 3) * 44;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 56 + (c % 2) * 18, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 28, cy - 6, 36, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // --- NORMAL & HARDCORE (Malam & Tengah Malam): Twinkling Stars ---
  if (nightWeight > 0.05) {
    ctx.save();
    for (const star of SKY_STARS) {
      const sx = star.x * width;
      const sy = star.y * (horizonY + 24);
      const twinkle = 0.45 + 0.55 * Math.sin(nowMs * 0.0028 + star.phase);
      const starBoost = hardcoreWeight > 0 ? 1 + hardcoreWeight * 0.35 : 1;
      const alpha = clamp01(nightWeight * twinkle * (star.bright ? 0.92 : 0.58) * starBoost);
      ctx.fillStyle = star.bright
        ? `rgba(224, 242, 254, ${alpha})`
        : `rgba(203, 213, 225, ${alpha})`;
      ctx.beginPath();
      ctx.arc(sx, sy, star.r * (1 + hardcoreWeight * 0.15), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // --- NORMAL (Malam Hari): Crisp Delicate Crescent Moon ---
  const normalMoonAlpha = clamp01(skyProgress) * clamp01(1 - hardcoreWeight);
  if (normalMoonAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = normalMoonAlpha;
    const mx = rightSkyCx;
    const my = Math.max(54, horizonY * 0.34);

    // Gentle cool night moon halo
    const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 76);
    halo.addColorStop(0, 'rgba(186, 230, 253, 0.28)');
    halo.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(mx, my, 76, 0, Math.PI * 2);
    ctx.fill();

    // Crescent silhouette
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(mx, my, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgbStr(skyMid);
    ctx.beginPath();
    ctx.arc(mx + 6.5, my - 3.5, 13.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // --- HARDCORE (Tengah Malam): Large Radiant Bright Full Moon + Silver Moonbeams! ---
  if (hardcoreWeight > 0.02) {
    ctx.save();
    ctx.globalAlpha = hardcoreWeight;
    const mx = rightSkyCx;
    const my = Math.max(60, horizonY * 0.34);
    const moonR = 26 + beatPulse * 1.8;

    // Dramatic bright moonlight beams sweeping diagonally down into the open sky
    const beamGrad = ctx.createLinearGradient(mx, my, mx - 240, horizonY + 120);
    beamGrad.addColorStop(0, 'rgba(224, 242, 254, 0.22)');
    beamGrad.addColorStop(0.55, 'rgba(147, 197, 253, 0.09)');
    beamGrad.addColorStop(1, 'rgba(147, 197, 253, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(mx - 12, my - 12);
    ctx.lineTo(mx + 22, my + 16);
    ctx.lineTo(mx - 170, horizonY + 110);
    ctx.lineTo(mx - 310, horizonY + 60);
    ctx.closePath();
    ctx.fill();

    // Wide luminous silver-blue full-moon halo
    const bigHalo = ctx.createRadialGradient(mx, my, moonR * 0.6, mx, my, 168);
    bigHalo.addColorStop(0, 'rgba(248, 250, 252, 0.72)');
    bigHalo.addColorStop(0.24, 'rgba(191, 219, 254, 0.38)');
    bigHalo.addColorStop(0.6, 'rgba(96, 165, 250, 0.14)');
    bigHalo.addColorStop(1, 'rgba(96, 165, 250, 0)');
    ctx.fillStyle = bigHalo;
    ctx.beginPath();
    ctx.arc(mx, my, 168, 0, Math.PI * 2);
    ctx.fill();

    // Bright Full Moon Disc
    ctx.shadowColor = '#E0F2FE';
    ctx.shadowBlur = 28;
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(mx, my, moonR, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Subtle soft lunar craters so the bright moon feels detailed and crisp
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.beginPath();
    ctx.arc(mx - 8, my - 5, 5.2, 0, Math.PI * 2);
    ctx.arc(mx + 7, my + 6, 6.4, 0, Math.PI * 2);
    ctx.arc(mx + 3, my - 10, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // 3. OPEN-TOP BEDROOM INTERIOR WALL (smooth vertical gradient starting cleanly across horizonY!)
  const interiorGrad = ctx.createLinearGradient(0, horizonY - 46, 0, floorTopY);
  interiorGrad.addColorStop(0, rgbStr(roomWallTop, 0));
  interiorGrad.addColorStop(0.24, rgbStr(roomWallTop, 0.78));
  interiorGrad.addColorStop(0.46, rgbStr(roomWallTop, 0.96));
  interiorGrad.addColorStop(1, rgbStr(roomWallBottom, 1));
  ctx.fillStyle = interiorGrad;
  ctx.fillRect(roomLeft, horizonY - 46, roomWidth, floorTopY - (horizonY - 46));

  // Subtle vertical bedroom wall texture inside the lower room (faded softly upward into sky!)
  ctx.save();
  ctx.beginPath();
  ctx.rect(roomLeft, horizonY + 8, roomWidth, Math.max(0, floorTopY - (horizonY + 8)));
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.014)';
  for (let sx = roomLeft + 16; sx < roomRight; sx += 42) {
    ctx.fillRect(sx, horizonY + 8, 18, floorTopY - (horizonY + 8));
  }
  ctx.restore();

  // Bedroom floor & lower wooden baseboard inside the house
  ctx.fillStyle = '#0A0D16';
  ctx.fillRect(0, floorTopY, width, height - floorTopY + 10);

  const wainscotTop = deskFloorY + 6;
  const wainscotGrad = ctx.createLinearGradient(0, wainscotTop, 0, floorTopY);
  wainscotGrad.addColorStop(0, '#161C2C');
  wainscotGrad.addColorStop(1, '#0F1421');
  ctx.fillStyle = wainscotGrad;
  ctx.fillRect(roomLeft, wainscotTop, roomWidth, Math.max(0, floorTopY - wainscotTop));

  ctx.fillStyle = '#242D42';
  ctx.fillRect(roomLeft, wainscotTop, roomWidth, 2.5);
  ctx.fillStyle = '#2B354D';
  ctx.fillRect(0, floorTopY - 3, width, 3);

  // 4. SLIM VERTICAL ROOM SIDE WALLS (only in the lower bedroom zone — open sky above!)
  const wallFadeTop = horizonY - 22;
  for (const wallX of [roomLeft, roomRight]) {
    const beamGrad = ctx.createLinearGradient(0, wallFadeTop, 0, floorTopY);
    beamGrad.addColorStop(0, 'rgba(43, 39, 48, 0)');
    beamGrad.addColorStop(0.24, 'rgba(43, 39, 48, 0.85)');
    beamGrad.addColorStop(1, 'rgba(31, 29, 38, 1)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(wallX - 3, wallFadeTop, 6, floorTopY - wallFadeTop);

    const rimGrad = ctx.createLinearGradient(0, wallFadeTop, 0, floorTopY);
    rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    rimGrad.addColorStop(0.3, hardcoreWeight > 0.3 ? 'rgba(186, 230, 253, 0.22)' : 'rgba(253, 224, 171, 0.14)');
    rimGrad.addColorStop(1, 'rgba(255, 255, 255, 0.06)');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(wallX === roomLeft ? wallX + 2 : wallX - 3, wallFadeTop, 1.5, floorTopY - wallFadeTop);
  }

  // 5. COMPACT LOWER SLOPED HOUSE ROOF EAVES (outside left & right room walls — neat & small!)
  const eaveTopY = Math.max(horizonY + 34, floorTopY - 142);
  const eaveBottomY = floorTopY - 3;

  const drawCompactRoofEave = (isLeft: boolean) => {
    const availableOut = isLeft ? roomLeft : width - roomRight;
    if (availableOut < 28) return;
    const eaveSpan = Math.min(availableOut, 185);
    const innerX = isLeft ? roomLeft : roomRight;
    const outerX = isLeft ? Math.max(0, roomLeft - eaveSpan) : Math.min(width, roomRight + eaveSpan);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(innerX, eaveTopY);
    ctx.lineTo(outerX, eaveBottomY);
    ctx.lineTo(innerX, eaveBottomY);
    ctx.closePath();

    // Rich dark-timber house roof slope
    const roofGrad = ctx.createLinearGradient(innerX, eaveTopY, outerX, eaveBottomY);
    roofGrad.addColorStop(0, '#272026');
    roofGrad.addColorStop(0.55, '#1B1822');
    roofGrad.addColorStop(1, '#12131C');
    ctx.fillStyle = roofGrad;
    ctx.fill();

    // Clip to triangle and draw neat horizontal roof shingle / tile courses
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 230, 200, 0.08)';
    ctx.lineWidth = 1.5;
    for (let ry = eaveTopY + 14; ry < eaveBottomY; ry += 14) {
      ctx.beginPath();
      ctx.moveTo(Math.min(innerX, outerX), ry);
      ctx.lineTo(Math.max(innerX, outerX), ry);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(6, 8, 14, 0.55)';
    ctx.lineWidth = 1.5;
    for (let rx = Math.min(innerX, outerX) + 18; rx < Math.max(innerX, outerX); rx += 22) {
      ctx.beginPath();
      ctx.moveTo(rx, eaveTopY);
      ctx.lineTo(rx, eaveBottomY);
      ctx.stroke();
    }
    ctx.restore();

    // Crisp sloped wooden fascia / roof edge catching subtle sky light
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(innerX, eaveTopY);
    ctx.lineTo(outerX, eaveBottomY);
    ctx.strokeStyle = '#3B2F30';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.strokeStyle =
      sunsetWeight > 0.35
        ? `rgba(253, 186, 116, ${0.28 * sunsetWeight})`
        : hardcoreWeight > 0.35
          ? `rgba(224, 242, 254, ${0.3 * hardcoreWeight})`
          : 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  };

  drawCompactRoofEave(true);
  drawCompactRoofEave(false);

  // 6. NEATLY ARRANGED INTERIOR BEDROOM PROPS INSIDE [roomLeft..roomRight] FLANKING PROGRAMMER
  const deskHalfW = 104;
  const leftZoneLeft = roomLeft + 14;
  const leftZoneRight = layout.programmerX - deskHalfW - 14;
  const leftZoneW = leftZoneRight - leftZoneLeft;

  // --- LEFT INTERIOR: Clean 4-Pane Bedroom Window (reflects live Sunset / Night / Full Moon sky!) ---
  if (leftZoneW >= 78) {
    const winW = Math.min(92, Math.max(66, Math.round(leftZoneW * 0.44)));
    const winH = Math.min(86, Math.max(66, Math.round(winW * 0.94)));
    // Positioned neatly closer to the programmer (clean, slim interior framing)
    const winX = Math.round(leftZoneLeft + (leftZoneW - winW) * 0.58);
    const winY = Math.max(horizonY + 24, deskFloorY - winH + 14);

    if (winY + winH < floorTopY - 4) {
      // Soft window light wash matching current time-of-day sky
      const washColor =
        sunsetWeight > 0.4
          ? `rgba(251, 146, 60, ${0.14 * sunsetWeight})`
          : hardcoreWeight > 0.4
            ? `rgba(186, 230, 253, ${0.18 * hardcoreWeight})`
            : 'rgba(96, 165, 250, 0.12)';
      const winWash = ctx.createRadialGradient(
        winX + winW / 2,
        winY + winH / 2,
        10,
        winX + winW / 2,
        winY + winH / 2,
        118
      );
      winWash.addColorStop(0, washColor);
      winWash.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = winWash;
      ctx.fillRect(winX - 50, winY - 35, winW + 100, winH + 80);

      // Window sky glass matching current live sky stage
      drawRoundedRect(ctx, winX, winY, winW, winH, 3);
      const glassGrad = ctx.createLinearGradient(winX, winY, winX, winY + winH);
      glassGrad.addColorStop(0, rgbStr(skyTop));
      glassGrad.addColorStop(0.55, rgbStr(skyMid));
      glassGrad.addColorStop(1, rgbStr(skyHorizon));
      ctx.fillStyle = glassGrad;
      ctx.fill();

      // Tiny celestial detail inside the window panes
      if (sunsetWeight > 0.3) {
        ctx.fillStyle = `rgba(253, 224, 71, ${0.55 * sunsetWeight})`;
        ctx.beginPath();
        ctx.arc(winX + winW * 0.3, winY + winH * 0.7, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      if (nightWeight > 0.25) {
        ctx.fillStyle = `rgba(248, 250, 252, ${0.85 * nightWeight})`;
        ctx.beginPath();
        ctx.arc(winX + winW * 0.72, winY + 19, hardcoreWeight > 0.5 ? 7 : 5, 0, Math.PI * 2);
        ctx.fill();
        if (hardcoreWeight < 0.6) {
          ctx.fillStyle = rgbStr(skyTop);
          ctx.beginPath();
          ctx.arc(winX + winW * 0.72 + 2.6, winY + 17.5, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(226, 232, 240, ${0.6 * nightWeight})`;
        ctx.fillRect(winX + 14, winY + 16, 1.8, 1.8);
        ctx.fillRect(winX + 26, winY + 34, 1.6, 1.6);
      }

      // Clean 4-pane window mullion cross & dark wood frame
      ctx.strokeStyle = '#2B3347';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(winX, winY, winW, winH);

      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(winX + winW / 2, winY);
      ctx.lineTo(winX + winW / 2, winY + winH);
      ctx.moveTo(winX, winY + winH / 2);
      ctx.lineTo(winX + winW, winY + winH / 2);
      ctx.stroke();

      // Neat wooden window sill
      ctx.fillStyle = '#363E54';
      ctx.fillRect(winX - 6, winY + winH, winW + 12, 5);
    }
  }

  // --- RIGHT INTERIOR: Neat Study Bookshelf + Potted Plant (symmetric to window!) ---
  const rightZoneLeft = layout.programmerX + deskHalfW + 34; // clears standing desk lamp cleanly
  const rightZoneRight = roomRight - 14;
  const rightZoneW = rightZoneRight - rightZoneLeft;

  if (rightZoneW >= 84) {
    const shelfW = Math.min(108, Math.max(76, Math.round(rightZoneW * 0.52)));
    const shelfX = Math.round(rightZoneLeft + (rightZoneW - shelfW) * 0.42);
    const shelfY = Math.max(horizonY + 62, deskFloorY - 8);

    if (shelfY < floorTopY - 18) {
      // Soft cozy study corner ambient highlight
      const shelfGlow = ctx.createRadialGradient(
        shelfX + shelfW * 0.5,
        shelfY - 8,
        6,
        shelfX + shelfW * 0.5,
        shelfY - 8,
        96
      );
      shelfGlow.addColorStop(
        0,
        dangerRatio > 0.65
          ? `rgba(244, 63, 94, ${0.14 + beatPulse * 0.08})`
          : `rgba(251, 191, 36, ${0.1 + beatPulse * 0.03})`
      );
      shelfGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = shelfGlow;
      ctx.fillRect(shelfX - 45, shelfY - 60, shelfW + 90, 110);

      // Clean floating wood shelf & brackets
      ctx.fillStyle = '#3B302C';
      ctx.fillRect(shelfX, shelfY, shelfW, 6);
      ctx.fillStyle = '#251F1E';
      ctx.fillRect(shelfX + 12, shelfY + 6, 4, 9);
      ctx.fillRect(shelfX + shelfW - 16, shelfY + 6, 4, 9);

      // Tidy neat books stacked upright
      const books = [
        { w: 11, h: 30, c: '#334155' },
        { w: 9, h: 24, c: '#475569' },
        { w: 12, h: 33, c: '#1E3A5F' },
        { w: 10, h: 26, c: '#4C1D95' },
        { w: 10, h: 29, c: '#3F3F46' },
      ];
      let bx = shelfX + 8;
      for (const bk of books) {
        if (bx + bk.w > shelfX + shelfW - 26) break;
        ctx.fillStyle = bk.c;
        ctx.fillRect(bx, shelfY - bk.h, bk.w, bk.h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(bx + 1.5, shelfY - bk.h + 5, bk.w - 3, 2);
        bx += bk.w + 2.5;
      }

      // Cute tiny potted succulent on the right end of shelf
      const potX = shelfX + shelfW - 20;
      ctx.fillStyle = '#853214';
      ctx.fillRect(potX, shelfY - 12, 13, 12);
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.ellipse(potX + 6.5, shelfY - 16, 7.5, 5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.ellipse(potX + 8.5, shelfY - 19.5, 4.2, 6.2, 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Subtle beat-synced LED strip under the shelf
      ctx.fillStyle = `rgba(${accentRgb}, ${0.22 + beatPulse * 0.18})`;
      ctx.fillRect(shelfX + 4, shelfY + 6, shelfW - 8, 2);
    }
  }

  // Cozy standing study desk lamp right beside the programmer desk
  const deskLampX = layout.programmerX + 118;
  const deskLampBaseY = floorTopY;
  if (deskLampX + 20 < roomRight) {
    ctx.save();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(deskLampX, deskLampBaseY);
    ctx.lineTo(deskLampX + 4, deskLampBaseY - 46);
    ctx.lineTo(deskLampX - 10, deskLampBaseY - 62);
    ctx.stroke();

    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.moveTo(deskLampX - 18, deskLampBaseY - 62);
    ctx.lineTo(deskLampX - 4, deskLampBaseY - 68);
    ctx.lineTo(deskLampX - 2, deskLampBaseY - 56);
    ctx.closePath();
    ctx.fill();

    const coneGrad = ctx.createRadialGradient(
      deskLampX - 16,
      deskLampBaseY - 52,
      2,
      deskLampX - 24,
      deskLampBaseY - 34,
      66
    );
    coneGrad.addColorStop(0, 'rgba(253, 224, 71, 0.22)');
    coneGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.arc(deskLampX - 18, deskLampBaseY - 48, 62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#475569';
    ctx.fillRect(deskLampX - 9, deskLampBaseY - 3, 18, 4);
    ctx.restore();
  }

  // Subtle floor accent highlight
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.04;
  ctx.fillRect(roomLeft, floorTopY, roomWidth, 2);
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

  // 1. Open-Top Bedroom Cutaway with Dynamic 3-Stage Sky (Sunset -> Night -> Bright-Moon Midnight)
  drawStudyRoomBackdrop(
    ctx,
    layout,
    nowMs,
    beatPulse,
    state.accentHex,
    state.accentRgb,
    state.dangerRatio,
    state.skyProgress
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
