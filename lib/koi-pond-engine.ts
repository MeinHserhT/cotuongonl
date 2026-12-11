// Pure simulation and pixel-art rasterizer for the Koi Pond background.
// Visually inspired by Nagomi by Mayank Kadam
// https://github.com/msk1039/nagomi?tab=License-1-ov-file
// Runs identically on HTMLCanvasElement (main thread) and OffscreenCanvas (Web Worker).

import type { PerfTier } from './perf-tier';

export type PondColorMode = 'dark' | 'light';
export type TimeOfDayPeriod = 'morning' | 'noon' | 'afternoon' | 'night';

export interface OccludeRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface NormalizedOccludeRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export type PondCanvasTarget = HTMLCanvasElement | OffscreenCanvas;
export type PondCanvas2DContext =
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D;

export interface KoiPondEngineOptions {
  width: number;
  height: number;
  colorMode: PondColorMode;
  perfTier: PerfTier;
  reducedMotion: boolean;
}

type RGB = readonly [number, number, number];

interface PondPalette {
  waterDeep: RGB;
  waterMid: RGB;
  waterShallow: RGB;
  beamPeak: RGB;
  caustic: RGB;
  causticAlphaBase: number;
  causticAlphaBeam: number;
  speckDark: RGB;
  speckLight: RGB;
  shadow: RGB;
  shadowAlpha: number;
  rippleCrest: RGB;
  rippleTrough: RGB;
  padBody: RGB;
  padRim: RGB;
  padVein: RGB;
  duckweed: readonly [RGB, RGB, RGB];
  lotusOuter: RGB;
  lotusInner: RGB;
  lotusGold: RGB;
  koiCream: RGB;
  koiCreamShade: RGB;
  koiRed: RGB;
  koiSumi: RGB;
  koiOgon: RGB;
  koiOgonHi: RGB;
  koiFin: RGB;
  koiEye: RGB;
  minnowGold: RGB;
  minnowCoral: RGB;
}

interface PackedPaletteColors {
  duckweed0: number;
  duckweed1: number;
  duckweed2: number;
  minnowGold: number;
  minnowCoral: number;
  koiEye: number;
}

const LIGHT_PALETTE: PondPalette = {
  waterDeep: [40, 96, 79],
  waterMid: [69, 136, 112],
  waterShallow: [112, 186, 158],
  beamPeak: [154, 224, 196],
  caustic: [208, 250, 236],
  causticAlphaBase: 44,
  causticAlphaBeam: 108,
  speckDark: [30, 70, 56],
  speckLight: [96, 164, 138],
  shadow: [16, 48, 39],
  shadowAlpha: 112,
  rippleCrest: [232, 255, 246],
  rippleTrough: [34, 88, 72],
  padBody: [26, 78, 48],
  padRim: [46, 114, 70],
  padVein: [15, 50, 31],
  duckweed: [
    [58, 138, 66],
    [96, 180, 88],
    [38, 102, 54],
  ],
  lotusOuter: [228, 112, 146],
  lotusInner: [255, 192, 212],
  lotusGold: [248, 204, 72],
  koiCream: [241, 234, 219],
  koiCreamShade: [212, 204, 188],
  koiRed: [220, 75, 47],
  koiSumi: [39, 37, 31],
  koiOgon: [228, 126, 36],
  koiOgonHi: [248, 178, 68],
  koiFin: [232, 224, 206],
  koiEye: [22, 20, 18],
  minnowGold: [245, 192, 74],
  minnowCoral: [236, 136, 150],
};

const DARK_PALETTE: PondPalette = {
  waterDeep: [9, 24, 23],
  waterMid: [16, 44, 41],
  waterShallow: [25, 68, 62],
  beamPeak: [37, 92, 84],
  caustic: [96, 182, 168],
  causticAlphaBase: 26,
  causticAlphaBeam: 74,
  speckDark: [6, 16, 15],
  speckLight: [23, 58, 53],
  shadow: [4, 11, 11],
  shadowAlpha: 145,
  rippleCrest: [138, 222, 208],
  rippleTrough: [7, 22, 21],
  padBody: [14, 46, 35],
  padRim: [27, 72, 55],
  padVein: [8, 28, 21],
  duckweed: [
    [28, 78, 54],
    [46, 108, 72],
    [18, 54, 39],
  ],
  lotusOuter: [168, 80, 110],
  lotusInner: [214, 142, 166],
  lotusGold: [222, 176, 70],
  koiCream: [204, 200, 188],
  koiCreamShade: [152, 158, 150],
  koiRed: [198, 74, 50],
  koiSumi: [26, 26, 24],
  koiOgon: [204, 122, 44],
  koiOgonHi: [232, 168, 72],
  koiFin: [170, 178, 170],
  koiEye: [14, 16, 16],
  minnowGold: [198, 154, 68],
  minnowCoral: [182, 104, 120],
};

type WaterThemeFields = Pick<
  PondPalette,
  | 'waterDeep'
  | 'waterMid'
  | 'waterShallow'
  | 'beamPeak'
  | 'caustic'
  | 'causticAlphaBase'
  | 'causticAlphaBeam'
  | 'speckDark'
  | 'speckLight'
  | 'shadow'
  | 'shadowAlpha'
  | 'rippleCrest'
  | 'rippleTrough'
>;

const LIGHT_TIME_OVERRIDES: Record<TimeOfDayPeriod, Partial<WaterThemeFields>> = {
  // Sáng (05:00 - 10:59): xanh ngọc sương sớm mát lành
  morning: {
    waterDeep: [38, 98, 96],
    waterMid: [68, 144, 138],
    waterShallow: [118, 194, 184],
    beamPeak: [176, 232, 218],
    caustic: [224, 252, 244],
    causticAlphaBase: 42,
    causticAlphaBeam: 100,
    speckDark: [28, 74, 72],
    speckLight: [98, 170, 162],
    shadow: [16, 48, 50],
    shadowAlpha: 108,
    rippleCrest: [236, 255, 250],
    rippleTrough: [32, 86, 84],
  },
  // Trưa (11:00 - 15:59): xanh ngọc bích trong vắt dưới nắng trưa
  noon: {},
  // Chiều (16:00 - 18:59): xanh rêu pha nắng vàng hoàng hôn ấm
  afternoon: {
    waterDeep: [54, 84, 74],
    waterMid: [92, 128, 108],
    waterShallow: [148, 174, 138],
    beamPeak: [224, 206, 152],
    caustic: [255, 234, 186],
    causticAlphaBase: 42,
    causticAlphaBeam: 106,
    speckDark: [40, 62, 54],
    speckLight: [128, 154, 122],
    shadow: [26, 42, 38],
    shadowAlpha: 116,
    rippleCrest: [255, 242, 208],
    rippleTrough: [44, 72, 64],
  },
  // Tối (19:00 - 04:59): xanh lam trầm ánh trăng dịu
  night: {
    waterDeep: [24, 54, 74],
    waterMid: [42, 82, 108],
    waterShallow: [70, 118, 148],
    beamPeak: [114, 166, 198],
    caustic: [176, 222, 248],
    causticAlphaBase: 32,
    causticAlphaBeam: 84,
    speckDark: [16, 38, 54],
    speckLight: [56, 98, 126],
    shadow: [10, 24, 38],
    shadowAlpha: 132,
    rippleCrest: [202, 234, 252],
    rippleTrough: [18, 44, 62],
  },
};

const DARK_TIME_OVERRIDES: Record<TimeOfDayPeriod, Partial<WaterThemeFields>> = {
  // Sáng (05:00 - 10:59): xanh ngọc lam sương sớm trầm
  morning: {
    waterDeep: [10, 28, 30],
    waterMid: [18, 50, 52],
    waterShallow: [30, 78, 80],
    beamPeak: [52, 114, 112],
    caustic: [122, 202, 198],
    causticAlphaBase: 26,
    causticAlphaBeam: 74,
    speckDark: [6, 18, 20],
    speckLight: [26, 66, 68],
    shadow: [4, 12, 14],
    shadowAlpha: 140,
    rippleCrest: [158, 228, 224],
    rippleTrough: [8, 24, 26],
  },
  // Trưa (11:00 - 15:59): xanh ngọc đậm đặc trưng
  noon: {},
  // Chiều (16:00 - 18:59): mặt hồ trầm ấm ánh hoàng hôn
  afternoon: {
    waterDeep: [20, 24, 22],
    waterMid: [38, 44, 36],
    waterShallow: [64, 68, 52],
    beamPeak: [108, 96, 66],
    caustic: [198, 170, 118],
    causticAlphaBase: 24,
    causticAlphaBeam: 72,
    speckDark: [12, 16, 14],
    speckLight: [52, 56, 44],
    shadow: [10, 12, 11],
    shadowAlpha: 148,
    rippleCrest: [224, 198, 148],
    rippleTrough: [16, 20, 18],
  },
  // Tối (19:00 - 04:59): xanh lam đêm sâu ánh trăng bạc
  night: {
    waterDeep: [7, 15, 28],
    waterMid: [13, 28, 48],
    waterShallow: [22, 46, 74],
    beamPeak: [38, 72, 110],
    caustic: [108, 162, 214],
    causticAlphaBase: 22,
    causticAlphaBeam: 68,
    speckDark: [4, 10, 20],
    speckLight: [18, 38, 62],
    shadow: [3, 7, 15],
    shadowAlpha: 152,
    rippleCrest: [148, 198, 242],
    rippleTrough: [5, 13, 24],
  },
};

export function getTimeOfDayPeriod(date: Date = new Date()): TimeOfDayPeriod {
  const hour = date.getHours();
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 16) return 'noon';
  if (hour >= 16 && hour < 19) return 'afternoon';
  return 'night';
}

function resolvePondPalette(
  colorMode: PondColorMode,
  period: TimeOfDayPeriod
): PondPalette {
  const base = colorMode === 'light' ? LIGHT_PALETTE : DARK_PALETTE;
  const overrides =
    colorMode === 'light'
      ? LIGHT_TIME_OVERRIDES[period]
      : DARK_TIME_OVERRIDES[period];
  return { ...base, ...overrides };
}

function packPaletteColors(palette: PondPalette): PackedPaletteColors {
  return {
    duckweed0: packRGBA(
      palette.duckweed[0][0],
      palette.duckweed[0][1],
      palette.duckweed[0][2],
      255
    ),
    duckweed1: packRGBA(
      palette.duckweed[1][0],
      palette.duckweed[1][1],
      palette.duckweed[1][2],
      255
    ),
    duckweed2: packRGBA(
      palette.duckweed[2][0],
      palette.duckweed[2][1],
      palette.duckweed[2][2],
      255
    ),
    minnowGold: packRGBA(
      palette.minnowGold[0],
      palette.minnowGold[1],
      palette.minnowGold[2],
      255
    ),
    minnowCoral: packRGBA(
      palette.minnowCoral[0],
      palette.minnowCoral[1],
      palette.minnowCoral[2],
      255
    ),
    koiEye: packRGBA(
      palette.koiEye[0],
      palette.koiEye[1],
      palette.koiEye[2],
      255
    ),
  };
}

interface QualityConfig {
  koiCount: number;
  minnowCount: number;
  frameIntervalMs: number;
  minW: number;
  minH: number;
  maxW: number;
  maxH: number;
  getPixelSize: (cssW: number) => number;
}

const QUALITY_CONFIGS: Record<PerfTier, QualityConfig> = {
  low: {
    koiCount: 6,
    minnowCount: 10,
    frameIntervalMs: 45,
    minW: 96,
    minH: 96,
    maxW: 360,
    maxH: 260,
    getPixelSize: (cssW) => (cssW < 640 ? 4.8 : 5.2),
  },
  balanced: {
    koiCount: 8,
    minnowCount: 14,
    frameIntervalMs: 38,
    minW: 120,
    minH: 120,
    maxW: 420,
    maxH: 310,
    getPixelSize: (cssW) => (cssW < 640 ? 3.8 : 4.4),
  },
  high: {
    koiCount: 10,
    minnowCount: 20,
    frameIntervalMs: 33,
    minW: 140,
    minH: 140,
    maxW: 480,
    maxH: 360,
    getPixelSize: (cssW) => (cssW < 640 ? 2.8 : cssW < 1280 ? 3.4 : 3.8),
  },
};

type KoiVariety = 'kohaku' | 'sanke' | 'showa' | 'ogon';

interface KoiSpot {
  u: number;
  v: number;
  invRu: number;
  invRv: number;
  kind: 'red' | 'sumi';
}

interface KoiFish {
  variety: KoiVariety;
  length: number;
  maxRadius: number;
  spineX: Float32Array;
  spineY: Float32Array;
  renderSpineX: Float32Array;
  renderSpineY: Float32Array;
  heading: number;
  baseSpeed: number;
  speed: number;
  swimPhase: number;
  turnNoiseOffset: number;
  depth: number;
  targetDepth: number;
  spots: KoiSpot[];
  attractX: number;
  attractY: number;
  attractTimer: number;
  scatterTimer: number;
  mouthRippleCooldown: number;
}

interface Minnow {
  x: number;
  y: number;
  vx: number;
  vy: number;
  schoolId: 0 | 1;
  phase: number;
}

interface LilyPad {
  nx: number;
  ny: number;
  radius: number;
  notchAngle: number;
  hasLotus: boolean;
  lotusAngle: number;
  bobPhase: number;
}

interface BakedPadSprite {
  size: number;
  half: number;
  colorData: Uint32Array;
  colorMask: Uint8Array;
  shadowMask: Uint8Array;
}

interface DuckweedDot {
  nx: number;
  ny: number;
  size: 1 | 2;
  shadeIdx: 0 | 1 | 2;
  phase: number;
}

interface WaterRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  speed: number;
  strength: number;
  delay: number;
}

const SPINE_COUNT = 10;
const CAUSTIC_SIZE = 128;
const CAUSTIC_MASK = CAUSTIC_SIZE - 1;
const FRAME_EMA_BUDGET_MS = 18;
const FRAME_EMA_OVER_LIMIT = 20;

const IS_LITTLE_ENDIAN = (() => {
  const buf = new ArrayBuffer(4);
  new Uint32Array(buf)[0] = 0x0a0b0c0d;
  return new Uint8Array(buf)[0] === 0x0d;
})();

function packRGBA(r: number, g: number, b: number, a = 255): number {
  return IS_LITTLE_ENDIAN
    ? ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)
    : ((r & 255) << 24) | ((g & 255) << 16) | ((b & 255) << 8) | (a & 255);
}

function packTintedRGBA(col: RGB, waterMid: RGB, waterTint: number): number {
  const inv = 1 - waterTint;
  const r = (col[0] * inv + waterMid[0] * waterTint + 0.5) | 0;
  const g = (col[1] * inv + waterMid[1] * waterTint + 0.5) | 0;
  const b = (col[2] * inv + waterMid[2] * waterTint + 0.5) | 0;
  return packRGBA(r, g, b, 255);
}

function blendPixel(
  buf: Uint32Array,
  idx: number,
  sr: number,
  sg: number,
  sb: number,
  alpha: number
): void {
  if (alpha <= 0) return;
  if (alpha >= 255) {
    buf[idx] = packRGBA(sr, sg, sb, 255);
    return;
  }
  const dst = buf[idx];
  const inv = 255 - alpha;
  if (IS_LITTLE_ENDIAN) {
    const dr = dst & 255;
    const dg = (dst >>> 8) & 255;
    const db = (dst >>> 16) & 255;
    const rr = (sr * alpha + dr * inv + 127) >> 8;
    const rg = (sg * alpha + dg * inv + 127) >> 8;
    const rb = (sb * alpha + db * inv + 127) >> 8;
    buf[idx] = (255 << 24) | (rb << 16) | (rg << 8) | rr;
  } else {
    const dr = (dst >>> 24) & 255;
    const dg = (dst >>> 16) & 255;
    const db = (dst >>> 8) & 255;
    const rr = (sr * alpha + dr * inv + 127) >> 8;
    const rg = (sg * alpha + dg * inv + 127) >> 8;
    const rb = (sb * alpha + db * inv + 127) >> 8;
    buf[idx] = (rr << 24) | (rg << 16) | (rb << 8) | 255;
  }
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildCausticLUT(): Uint8Array {
  const rand = mulberry32(84213);
  const pointCount = 20;
  const ptsX = new Float32Array(pointCount);
  const ptsY = new Float32Array(pointCount);
  for (let i = 0; i < pointCount; i++) {
    ptsX[i] = rand() * CAUSTIC_SIZE;
    ptsY[i] = rand() * CAUSTIC_SIZE;
  }

  const lut = new Uint8Array(CAUSTIC_SIZE * CAUSTIC_SIZE);
  const half = CAUSTIC_SIZE * 0.5;
  for (let y = 0; y < CAUSTIC_SIZE; y++) {
    const rowOffset = y * CAUSTIC_SIZE;
    for (let x = 0; x < CAUSTIC_SIZE; x++) {
      let d1 = 1e9;
      let d2 = 1e9;
      for (let i = 0; i < pointCount; i++) {
        let dx = Math.abs(x - ptsX[i]);
        let dy = Math.abs(y - ptsY[i]);
        if (dx > half) dx = CAUSTIC_SIZE - dx;
        if (dy > half) dy = CAUSTIC_SIZE - dy;
        const dist = Math.hypot(dx, dy);
        if (dist < d1) {
          d2 = d1;
          d1 = dist;
        } else if (dist < d2) {
          d2 = dist;
        }
      }
      const ridge = d2 - d1;
      const intensity = ridge < 4.2 ? Math.pow(1 - ridge / 4.2, 2.3) : 0;
      lut[rowOffset + x] = Math.min(255, Math.round(intensity * 255));
    }
  }
  return lut;
}

let cachedCausticLUT: Uint8Array | null = null;
function getCausticLUT(): Uint8Array {
  if (!cachedCausticLUT) {
    cachedCausticLUT = buildCausticLUT();
  }
  return cachedCausticLUT;
}

function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function makeSpot(
  u: number,
  v: number,
  ru: number,
  rv: number,
  kind: 'red' | 'sumi'
): KoiSpot {
  return {
    u,
    v,
    invRu: 1 / ru,
    invRv: 1 / rv,
    kind,
  };
}

const COMPACT_KOI_VARIETIES: readonly KoiVariety[] = [
  'kohaku',
  'sanke',
  'ogon',
  'kohaku',
  'showa',
  'ogon',
];

const FULL_KOI_VARIETIES: readonly KoiVariety[] = [
  'kohaku',
  'sanke',
  'kohaku',
  'ogon',
  'showa',
  'kohaku',
  'sanke',
  'ogon',
  'kohaku',
  'showa',
];

function createKoiList(w: number, h: number, targetCount: number): KoiFish[] {
  const rand = mulberry32(202607);
  const isCompact = w < 220;
  const count = Math.max(1, isCompact ? Math.min(targetCount, 6) : targetCount);
  const paletteSource =
    count <= 6 ? COMPACT_KOI_VARIETIES : FULL_KOI_VARIETIES;

  const list: KoiFish[] = [];
  for (let i = 0; i < count; i++) {
    const variety = paletteSource[i % paletteSource.length];
    const sizeTier = i < 3 ? 1.12 : i < 7 ? 0.92 : 0.74;
    const length = Math.round((isCompact ? 20 : 25) * sizeTier + rand() * 3);
    const maxRadius = Math.max(2.6, length * 0.145);

    // Distribute initial positions favoring the visible outer margins around the central board
    const angle = (i / count) * Math.PI * 2 + rand() * 0.4;
    const ringX = Math.cos(angle) * (0.34 + rand() * 0.12);
    const ringY = Math.sin(angle) * (0.34 + rand() * 0.12);
    const startX = (0.5 + ringX) * w;
    const startY = (0.5 + ringY) * h;
    const heading = angle + Math.PI * 0.5 + (rand() - 0.5) * 0.7;

    const spineX = new Float32Array(SPINE_COUNT);
    const spineY = new Float32Array(SPINE_COUNT);
    const renderSpineX = new Float32Array(SPINE_COUNT);
    const renderSpineY = new Float32Array(SPINE_COUNT);
    const segLen = length / (SPINE_COUNT - 1);
    for (let s = 0; s < SPINE_COUNT; s++) {
      const sx = startX - Math.cos(heading) * s * segLen;
      const sy = startY - Math.sin(heading) * s * segLen;
      spineX[s] = sx;
      spineY[s] = sy;
      renderSpineX[s] = sx;
      renderSpineY[s] = sy;
    }

    const spots: KoiSpot[] = [];
    if (variety === 'kohaku') {
      spots.push(
        makeSpot(
          0.18 + rand() * 0.12,
          (rand() - 0.5) * 0.35,
          0.16 + rand() * 0.08,
          0.65 + rand() * 0.25,
          'red'
        )
      );
      spots.push(
        makeSpot(
          0.52 + rand() * 0.12,
          (rand() - 0.5) * 0.4,
          0.15 + rand() * 0.08,
          0.65 + rand() * 0.25,
          'red'
        )
      );
      if (rand() > 0.45) {
        spots.push(
          makeSpot(0.76 + rand() * 0.08, (rand() - 0.5) * 0.3, 0.11, 0.55, 'red')
        );
      }
    } else if (variety === 'sanke') {
      spots.push(
        makeSpot(
          0.2 + rand() * 0.1,
          (rand() - 0.5) * 0.3,
          0.15 + rand() * 0.06,
          0.65,
          'red'
        )
      );
      spots.push(
        makeSpot(
          0.54 + rand() * 0.1,
          (rand() - 0.5) * 0.35,
          0.14,
          0.62,
          'red'
        )
      );
      spots.push(
        makeSpot(
          0.38 + rand() * 0.1,
          0.28 * (rand() > 0.5 ? 1 : -1),
          0.09,
          0.48,
          'sumi'
        )
      );
      spots.push(makeSpot(0.68 + rand() * 0.08, -0.22, 0.08, 0.45, 'sumi'));
    } else if (variety === 'showa') {
      spots.push(
        makeSpot(
          0.24 + rand() * 0.1,
          (rand() - 0.5) * 0.35,
          0.15,
          0.68,
          'sumi'
        )
      );
      spots.push(
        makeSpot(
          0.58 + rand() * 0.12,
          (rand() - 0.5) * 0.35,
          0.14,
          0.65,
          'sumi'
        )
      );
      if (rand() > 0.4) {
        spots.push(makeSpot(0.15, 0, 0.1, 0.5, 'red'));
      }
    }

    const baseSpeed = (isCompact ? 13.5 : 17.5) + rand() * 7.5;
    const depth = rand() * 0.35;
    list.push({
      variety,
      length,
      maxRadius,
      spineX,
      spineY,
      renderSpineX,
      renderSpineY,
      heading,
      baseSpeed,
      speed: baseSpeed,
      swimPhase: rand() * Math.PI * 2,
      turnNoiseOffset: rand() * 100,
      depth,
      targetDepth: depth,
      spots,
      attractX: 0,
      attractY: 0,
      attractTimer: 0,
      scatterTimer: 0,
      mouthRippleCooldown: 2 + rand() * 6,
    });
  }
  return list;
}

function createMinnows(w: number, h: number, totalCount: number): Minnow[] {
  const rand = mulberry32(99117);
  const rawPerSchool = Math.max(1, Math.round(totalCount / 2));
  const perSchool = w < 220 ? Math.min(rawPerSchool, 7) : rawPerSchool;
  const schools: { cx: number; cy: number; id: 0 | 1 }[] = [
    { cx: w * 0.16, cy: h * 0.56, id: 0 },
    { cx: w * 0.84, cy: h * 0.36, id: 1 },
  ];
  const minnows: Minnow[] = [];
  for (const s of schools) {
    for (let i = 0; i < perSchool; i++) {
      const a = rand() * Math.PI * 2;
      minnows.push({
        x: s.cx + (rand() - 0.5) * 26,
        y: s.cy + (rand() - 0.5) * 26,
        vx: Math.cos(a) * 18,
        vy: Math.sin(a) * 18,
        schoolId: s.id,
        phase: rand() * Math.PI * 2,
      });
    }
  }
  return minnows;
}

function createEdgeFlora(isPortrait: boolean): {
  pads: LilyPad[];
  duckweed: DuckweedDot[];
} {
  const rand = mulberry32(445566);
  const padSpecs: Array<[number, number, number, number, boolean]> = isPortrait
    ? [
        [0.08, 0.08, 13, 0.7, true],
        [0.24, 0.03, 9, 1.8, false],
        [0.92, 0.07, 12, 2.5, false],
        [0.05, 0.48, 10, -0.3, false],
        [0.95, 0.54, 11, 3.0, false],
        [0.09, 0.92, 13, -0.9, false],
        [0.9, 0.9, 14, -2.3, true],
        [0.77, 0.96, 9, -1.6, false],
      ]
    : [
        [0.08, 0.14, 18, 0.85, true],
        [0.18, 0.05, 13, 1.9, false],
        [0.02, 0.04, 12, 0.35, false],
        [0.04, 0.86, 15, -0.75, false],
        [0.14, 0.95, 11, -1.35, false],
        [0.93, 0.14, 16, 2.6, false],
        [0.84, 0.04, 12, 2.1, true],
        [0.97, 0.44, 14, 3.1, false],
        [0.91, 0.82, 17, -2.45, true],
        [0.97, 0.93, 13, -2.85, false],
        [0.79, 0.94, 11, -1.8, false],
      ];

  const pads: LilyPad[] = padSpecs.map(
    ([nx, ny, radius, notchAngle, hasLotus], idx) => ({
      nx,
      ny,
      radius,
      notchAngle,
      hasLotus,
      lotusAngle: idx * 1.1,
      bobPhase: rand() * Math.PI * 2,
    })
  );

  const duckweed: DuckweedDot[] = [];
  const clusterCenters = isPortrait
    ? [
        [0.05, 0.18],
        [0.94, 0.18],
        [0.06, 0.82],
        [0.93, 0.8],
      ]
    : [
        [0.04, 0.28],
        [0.06, 0.68],
        [0.13, 0.11],
        [0.92, 0.27],
        [0.94, 0.65],
        [0.86, 0.1],
        [0.85, 0.92],
      ];

  for (const [cx, cy] of clusterCenters) {
    const count = isPortrait ? 12 : 16;
    for (let i = 0; i < count; i++) {
      const spreadX = (rand() - 0.5) * (isPortrait ? 0.14 : 0.09);
      const spreadY = (rand() - 0.5) * 0.16;
      duckweed.push({
        nx: Math.max(0.005, Math.min(0.995, cx + spreadX)),
        ny: Math.max(0.005, Math.min(0.995, cy + spreadY)),
        size: rand() > 0.7 ? 2 : 1,
        shadeIdx: Math.floor(rand() * 3) as 0 | 1 | 2,
        phase: rand() * Math.PI * 2,
      });
    }
  }

  return { pads, duckweed };
}

function bakePondFloor(
  w: number,
  h: number,
  palette: PondPalette
): { baseBuffer: Uint32Array; beamMask: Uint8Array } {
  const total = w * h;
  const baseBuffer = new Uint32Array(total);
  const beamMask = new Uint8Array(total);
  const rand = mulberry32(13379);

  for (let y = 0; y < h; y++) {
    const ny = y / h;
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const nx = x / w;

      // Radial vignette darkening toward edges + gentle shallow top-left slope
      const dx = (nx - 0.5) * 2;
      const dy = (ny - 0.5) * 2;
      const edgeDist = Math.min(1, Math.hypot(dx * 0.88, dy * 0.95));
      const vignette = Math.pow(edgeDist, 1.85);

      // Soft diagonal sun/moon shafts slanting top-left -> bottom-right
      const diag = nx * 0.78 + ny * 0.62;
      const cross = nx * 0.62 - ny * 0.78;
      const beam1 = Math.exp(-Math.pow((cross - 0.08) * 3.1, 2));
      const beam2 = Math.exp(-Math.pow((cross + 0.34) * 3.8, 2)) * 0.68;
      const beam3 = Math.exp(-Math.pow((cross - 0.48) * 4.2, 2)) * 0.55;
      const diagFade = Math.max(0, 1 - Math.max(0, diag - 0.55) * 0.9);
      const beam = Math.min(
        1,
        (beam1 + beam2 + beam3) * diagFade * (1 - vignette * 0.45)
      );
      beamMask[rowOff + x] = Math.round(beam * 255);

      const shallowT = Math.max(
        0,
        Math.min(1, (1 - vignette) * 0.75 + beam * 0.45)
      );
      let r: number;
      let g: number;
      let b: number;
      if (shallowT < 0.5) {
        const t = shallowT * 2;
        r = lerp(palette.waterDeep[0], palette.waterMid[0], t);
        g = lerp(palette.waterDeep[1], palette.waterMid[1], t);
        b = lerp(palette.waterDeep[2], palette.waterMid[2], t);
      } else {
        const t = (shallowT - 0.5) * 2;
        r = lerp(palette.waterMid[0], palette.waterShallow[0], t);
        g = lerp(palette.waterMid[1], palette.waterShallow[1], t);
        b = lerp(palette.waterMid[2], palette.waterShallow[2], t);
      }

      if (beam > 0.15) {
        const bt = (beam - 0.15) * 0.52;
        r = lerp(r, palette.beamPeak[0], bt);
        g = lerp(g, palette.beamPeak[1], bt);
        b = lerp(b, palette.beamPeak[2], bt);
      }

      // Deterministic subtle bed pebble/grain texture
      const grain = rand();
      if (grain < 0.08) {
        r = lerp(r, palette.speckDark[0], 0.36);
        g = lerp(g, palette.speckDark[1], 0.36);
        b = lerp(b, palette.speckDark[2], 0.36);
      } else if (grain > 0.93) {
        r = lerp(r, palette.speckLight[0], 0.25);
        g = lerp(g, palette.speckLight[1], 0.25);
        b = lerp(b, palette.speckLight[2], 0.25);
      }

      baseBuffer[rowOff + x] = packRGBA(
        Math.round(r),
        Math.round(g),
        Math.round(b),
        255
      );
    }
  }

  return { baseBuffer, beamMask };
}

function bakePadSprite(
  pad: LilyPad,
  palette: PondPalette,
  radiusScale: number
): BakedPadSprite {
  const radius = Math.max(5, pad.radius * radiusScale);
  const ir = Math.ceil(radius);
  const lotusReach = pad.hasLotus ? 7 : 0;
  const half = Math.max(ir, lotusReach) + 1;
  const size = half * 2 + 1;
  const total = size * size;

  const colorData = new Uint32Array(total);
  const colorMask = new Uint8Array(total);
  const shadowMask = new Uint8Array(total);

  const r2 = radius * radius;
  const rimInner = Math.max(0, radius - 1.3);
  const rimInner2 = rimInner * rimInner;

  const bodyCol = packRGBA(
    palette.padBody[0],
    palette.padBody[1],
    palette.padBody[2],
    255
  );
  const rimCol = packRGBA(
    palette.padRim[0],
    palette.padRim[1],
    palette.padRim[2],
    255
  );
  const veinCol = packRGBA(
    palette.padVein[0],
    palette.padVein[1],
    palette.padVein[2],
    255
  );

  for (let sy = 0; sy < size; sy++) {
    const dy = sy - half;
    const dy2 = dy * dy;
    const row = sy * size;
    for (let sx = 0; sx < size; sx++) {
      const dx = sx - half;
      const d2 = dx * dx + dy2;
      if (d2 > r2) continue;
      const ang = Math.atan2(dy, dx);
      if (d2 > 2 && Math.abs(angleDiff(ang, pad.notchAngle)) < 0.34) continue;

      const idx = row + sx;
      shadowMask[idx] = 1;
      colorMask[idx] = 1;

      if (d2 >= rimInner2 && dx + dy < 2) {
        colorData[idx] = rimCol;
        continue;
      }

      // 6 radial leaf veins
      const dist = Math.sqrt(d2);
      const relAng = ang - pad.notchAngle;
      const veinWave = Math.abs(Math.sin(relAng * 3));
      if (dist > 1.5 && dist < radius - 1.8 && veinWave * dist < 0.55) {
        colorData[idx] = veinCol;
      } else {
        colorData[idx] = bodyCol;
      }
    }
  }

  if (pad.hasLotus) {
    const outerCol = packRGBA(
      palette.lotusOuter[0],
      palette.lotusOuter[1],
      palette.lotusOuter[2],
      255
    );
    const innerCol = packRGBA(
      palette.lotusInner[0],
      palette.lotusInner[1],
      palette.lotusInner[2],
      255
    );
    const goldCol = packRGBA(
      palette.lotusGold[0],
      palette.lotusGold[1],
      palette.lotusGold[2],
      255
    );

    // Outer 8 pointed pixel petals
    const petalCount = 8;
    for (let i = 0; i < petalCount; i++) {
      const a = pad.lotusAngle + (i / petalCount) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = -sa;
      const py = ca;
      for (let step = 2; step <= 6; step++) {
        const spread = step <= 4 ? 1 : 0;
        const bx = half + ca * step;
        const by = half + sa * step;
        for (let s = -spread; s <= spread; s++) {
          const ix = Math.round(bx + px * s);
          const iy = Math.round(by + py * s);
          if (ix >= 0 && ix < size && iy >= 0 && iy < size) {
            const idx = iy * size + ix;
            colorData[idx] = step <= 3 ? innerCol : outerCol;
            colorMask[idx] = 1;
          }
        }
      }
    }

    // Inner bright petal halo
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dy * dy <= 5) {
          const ix = half + dx;
          const iy = half + dy;
          if (ix >= 0 && ix < size && iy >= 0 && iy < size) {
            const idx = iy * size + ix;
            colorData[idx] = innerCol;
            colorMask[idx] = 1;
          }
        }
      }
    }

    // Golden stamen center
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dy) <= 1) {
          const ix = half + dx;
          const iy = half + dy;
          if (ix >= 0 && ix < size && iy >= 0 && iy < size) {
            const idx = iy * size + ix;
            colorData[idx] = goldCol;
            colorMask[idx] = 1;
          }
        }
      }
    }
  }

  return { size, half, colorData, colorMask, shadowMask };
}

function blitPadShadow(
  buf: Uint32Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  sprite: BakedPadSprite,
  sr: number,
  sg: number,
  sb: number,
  alpha: number
): void {
  const size = sprite.size;
  const dstX0 = Math.round(cx) + 6 - sprite.half;
  const dstY0 = Math.round(cy) + 7 - sprite.half;
  const xStart = dstX0 < 0 ? -dstX0 : 0;
  const yStart = dstY0 < 0 ? -dstY0 : 0;
  const xEnd = dstX0 + size > w ? w - dstX0 : size;
  const yEnd = dstY0 + size > h ? h - dstY0 : size;
  if (xStart >= xEnd || yStart >= yEnd) return;

  const mask = sprite.shadowMask;
  for (let sy = yStart; sy < yEnd; sy++) {
    const srcRow = sy * size;
    const dstRow = (dstY0 + sy) * w + dstX0;
    for (let sx = xStart; sx < xEnd; sx++) {
      if (mask[srcRow + sx]) {
        blendPixel(buf, dstRow + sx, sr, sg, sb, alpha);
      }
    }
  }
}

function blitPadSprite(
  buf: Uint32Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  sprite: BakedPadSprite
): void {
  const size = sprite.size;
  const dstX0 = Math.round(cx) - sprite.half;
  const dstY0 = Math.round(cy) - sprite.half;
  const xStart = dstX0 < 0 ? -dstX0 : 0;
  const yStart = dstY0 < 0 ? -dstY0 : 0;
  const xEnd = dstX0 + size > w ? w - dstX0 : size;
  const yEnd = dstY0 + size > h ? h - dstY0 : size;
  if (xStart >= xEnd || yStart >= yEnd) return;

  const mask = sprite.colorMask;
  const data = sprite.colorData;
  for (let sy = yStart; sy < yEnd; sy++) {
    const srcRow = sy * size;
    const dstRow = (dstY0 + sy) * w + dstX0;
    for (let sx = xStart; sx < xEnd; sx++) {
      const srcIdx = srcRow + sx;
      if (mask[srcIdx]) {
        buf[dstRow + sx] = data[srcIdx];
      }
    }
  }
}

function drawFilledDiskBlend(
  buf: Uint32Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  radius: number,
  r: number,
  g: number,
  b: number,
  alpha: number
): void {
  const ir = Math.ceil(radius);
  const icx = Math.round(cx);
  const icy = Math.round(cy);
  const r2 = radius * radius;
  const yMin = icy - ir > 0 ? icy - ir : 0;
  const yMax = icy + ir < h - 1 ? icy + ir : h - 1;
  const xMin = icx - ir > 0 ? icx - ir : 0;
  const xMax = icx + ir < w - 1 ? icx + ir : w - 1;

  for (let y = yMin; y <= yMax; y++) {
    const dy = y - cy;
    const dy2 = dy * dy;
    const row = y * w;
    for (let x = xMin; x <= xMax; x++) {
      const dx = x - cx;
      if (dx * dx + dy2 <= r2) {
        blendPixel(buf, row + x, r, g, b, alpha);
      }
    }
  }
}

function koiHalfWidth(u: number, maxR: number): number {
  if (u < 0.22) {
    const t = u / 0.22;
    return maxR * (0.48 + 0.52 * Math.sin(t * Math.PI * 0.5));
  }
  const t = (u - 0.22) / 0.78;
  return maxR * Math.max(0.14, Math.pow(1 - t, 1.38));
}

function computeRenderSpine(fish: KoiFish): void {
  const lenScale = fish.length / 26;
  const spineX = fish.spineX;
  const spineY = fish.spineY;
  const outX = fish.renderSpineX;
  const outY = fish.renderSpineY;
  const swimPhase = fish.swimPhase;

  for (let i = 0; i < SPINE_COUNT; i++) {
    const u = i / (SPINE_COUNT - 1);
    const prevIdx = i > 0 ? i - 1 : 0;
    const nextIdx = i < SPINE_COUNT - 1 ? i + 1 : SPINE_COUNT - 1;
    const tx = spineX[prevIdx] - spineX[nextIdx];
    const ty = spineY[prevIdx] - spineY[nextIdx];
    const norm = Math.hypot(tx, ty) || 1;
    const nx = -ty / norm;
    const ny = tx / norm;

    const amp = (0.2 + u * u * 2.45) * lenScale;
    const sway = Math.sin(swimPhase - u * 4.8) * amp;
    outX[i] = spineX[i] + nx * sway;
    outY[i] = spineY[i] + ny * sway;
  }
}

function isFishOccluded(
  fish: KoiFish,
  occX0: number,
  occY0: number,
  occX1: number,
  occY1: number
): boolean {
  const rx = fish.renderSpineX;
  const ry = fish.renderSpineY;
  const pad = fish.maxRadius * 2.2 + Math.max(5, fish.length * 0.28) + 8;
  for (let i = 0; i < SPINE_COUNT; i++) {
    const x = rx[i];
    const y = ry[i];
    if (
      x - pad < occX0 ||
      x + pad > occX1 ||
      y - pad < occY0 ||
      y + pad > occY1
    ) {
      return false;
    }
  }
  return true;
}

function drawKoiShadow(
  buf: Uint32Array,
  w: number,
  h: number,
  fish: KoiFish,
  sr: number,
  sg: number,
  sb: number,
  shadowAlphaBase: number
): void {
  const rx = fish.renderSpineX;
  const ry = fish.renderSpineY;
  const depthScale = 1 - fish.depth * 0.45;
  const ox = 5.5 * depthScale;
  const oy = 6.5 * depthScale;
  const alpha = Math.round(shadowAlphaBase * (0.85 - fish.depth * 0.35));

  for (let i = 0; i < SPINE_COUNT - 1; i++) {
    const x0 = rx[i] + ox;
    const y0 = ry[i] + oy;
    const x1 = rx[i + 1] + ox;
    const y1 = ry[i + 1] + oy;
    const u = i / (SPINE_COUNT - 1);
    const rad = koiHalfWidth(u, fish.maxRadius) * 0.92;
    drawFilledDiskBlend(
      buf,
      w,
      h,
      (x0 + x1) * 0.5,
      (y0 + y1) * 0.5,
      rad,
      sr,
      sg,
      sb,
      alpha
    );
  }
}

function drawFinPair(
  buf: Uint32Array,
  w: number,
  h: number,
  fish: KoiFish,
  segIdx: number,
  span: number,
  sweepBack: number,
  width: number,
  finR: number,
  finG: number,
  finB: number,
  finAlpha: number
): void {
  const rx = fish.renderSpineX;
  const ry = fish.renderSpineY;
  const sx = rx[segIdx];
  const sy = ry[segIdx];
  const tx = rx[segIdx - 1] - rx[segIdx + 1];
  const ty = ry[segIdx - 1] - ry[segIdx + 1];
  const len = Math.hypot(tx, ty) || 1;
  const fx = tx / len;
  const fy = ty / len;
  const nx = -fy;
  const ny = fx;
  const flutter = Math.sin(fish.swimPhase + segIdx * 0.7) * 0.48;
  const baseOffset = fish.maxRadius * 0.6;

  for (let side = -1; side <= 1; side += 2) {
    for (let step = 1; step <= span; step++) {
      const t = step / span;
      const back = t * sweepBack + flutter * side * 1.6 * t;
      const px = sx + nx * side * (baseOffset + step) - fx * back;
      const py = sy + ny * side * (baseOffset + step) - fy * back;
      drawFilledDiskBlend(
        buf,
        w,
        h,
        px,
        py,
        width * (1 - t * 0.45),
        finR,
        finG,
        finB,
        finAlpha
      );
    }
  }
}

function drawKoiFish(
  buf: Uint32Array,
  w: number,
  h: number,
  fish: KoiFish,
  palette: PondPalette,
  packedColors: PackedPaletteColors
): void {
  const rx = fish.renderSpineX;
  const ry = fish.renderSpineY;
  const waterTint = fish.depth * 0.38;
  const invTint = 1 - waterTint;
  const waterMid = palette.waterMid;

  const finR = (palette.koiFin[0] * invTint + waterMid[0] * waterTint + 0.5) | 0;
  const finG = (palette.koiFin[1] * invTint + waterMid[1] * waterTint + 0.5) | 0;
  const finB = (palette.koiFin[2] * invTint + waterMid[2] * waterTint + 0.5) | 0;
  const finAlpha = Math.round(150 * (1 - fish.depth * 0.3));

  // 1. Pectoral fins (segment 2) & smaller pelvic fins (segment 5)
  drawFinPair(
    buf,
    w,
    h,
    fish,
    2,
    Math.max(2, Math.round(fish.maxRadius * 1.15)),
    fish.maxRadius * 1.1,
    1.05,
    finR,
    finG,
    finB,
    finAlpha
  );
  drawFinPair(
    buf,
    w,
    h,
    fish,
    5,
    Math.max(1, Math.round(fish.maxRadius * 0.65)),
    fish.maxRadius * 0.7,
    0.85,
    finR,
    finG,
    finB,
    finAlpha
  );

  // 2. Caudal (forked/fan) tail fin extending past the last spine joint
  const tailBaseX = rx[SPINE_COUNT - 1];
  const tailBaseY = ry[SPINE_COUNT - 1];
  const prevX = rx[SPINE_COUNT - 2];
  const prevY = ry[SPINE_COUNT - 2];
  const tdx = tailBaseX - prevX;
  const tdy = tailBaseY - prevY;
  const tlen = Math.hypot(tdx, tdy) || 1;
  const dirX = tdx / tlen;
  const dirY = tdy / tlen;
  const perpX = -dirY;
  const perpY = dirX;
  const tailLen = Math.max(5, Math.round(fish.length * 0.25));
  const tailSway = Math.sin(fish.swimPhase - 5.4) * 2.4;
  const depthAlphaFactor = 1 - fish.depth * 0.25;

  for (let s = 1; s <= tailLen; s++) {
    const f = s / tailLen;
    const halfSpread = f * fish.maxRadius * 0.98;
    const cx = tailBaseX + dirX * s + perpX * tailSway * f;
    const cy = tailBaseY + dirY * s + perpY * tailSway * f;
    const stepAlpha = Math.round(lerp(190, 90, f) * depthAlphaFactor);

    if (s >= tailLen - 1) {
      const ixL = Math.round(cx - perpX * halfSpread);
      const iyL = Math.round(cy - perpY * halfSpread);
      if (ixL >= 0 && ixL < w && iyL >= 0 && iyL < h) {
        blendPixel(buf, iyL * w + ixL, finR, finG, finB, stepAlpha);
      }
      const ixR = Math.round(cx + perpX * halfSpread);
      const iyR = Math.round(cy + perpY * halfSpread);
      if (ixR >= 0 && ixR < w && iyR >= 0 && iyR < h) {
        blendPixel(buf, iyR * w + ixR, finR, finG, finB, stepAlpha);
      }
    } else {
      const steps = Math.max(1, Math.ceil(halfSpread * 2));
      const invSteps = halfSpread / steps;
      for (let k = -steps; k <= steps; k++) {
        const off = k * invSteps;
        const ix = Math.round(cx + perpX * off);
        const iy = Math.round(cy + perpY * off);
        if (ix >= 0 && ix < w && iy >= 0 && iy < h) {
          blendPixel(buf, iy * w + ix, finR, finG, finB, stepAlpha);
        }
      }
    }
  }

  // 3. Articulated body + locked skin markings (pre-packed Uint32 colors, zero allocations)
  const isOgon = fish.variety === 'ogon';
  const baseCol = packTintedRGBA(
    isOgon ? palette.koiOgon : palette.koiCream,
    waterMid,
    waterTint
  );
  const hiCol = packTintedRGBA(
    isOgon ? palette.koiOgonHi : palette.koiCream,
    waterMid,
    waterTint
  );
  const shadeCol = packTintedRGBA(
    isOgon ? palette.koiOgon : palette.koiCreamShade,
    waterMid,
    waterTint
  );
  const redCol = packTintedRGBA(palette.koiRed, waterMid, waterTint);
  const sumiCol = packTintedRGBA(palette.koiSumi, waterMid, waterTint);

  const spots = fish.spots;
  const spotCount = spots.length;
  const subSteps = 2;
  const totalSteps = (SPINE_COUNT - 1) * subSteps;

  for (let step = totalSteps; step >= 0; step--) {
    const fIdx = step / subSteps;
    const i0 = fIdx < SPINE_COUNT - 2 ? Math.floor(fIdx) : SPINE_COUNT - 2;
    const frac = fIdx - i0;
    const cx = lerp(rx[i0], rx[i0 + 1], frac);
    const cy = lerp(ry[i0], ry[i0 + 1], frac);

    const tx = rx[i0] - rx[i0 + 1];
    const ty = ry[i0] - ry[i0 + 1];
    const tNorm = Math.hypot(tx, ty) || 1;
    const nx = -ty / tNorm;
    const ny = tx / tNorm;

    const u = step / totalSteps;
    const rad = koiHalfWidth(u, fish.maxRadius);
    const ir = Math.ceil(rad);
    const r2 = rad * rad;
    const invRad = rad > 0.1 ? 1 / rad : 0;
    const nxOverRad = nx * invRad;
    const nyOverRad = ny * invRad;

    const yMin = Math.max(0, Math.floor(cy - ir));
    const yMax = Math.min(h - 1, Math.ceil(cy + ir));
    const xMin = Math.max(0, Math.floor(cx - ir));
    const xMax = Math.min(w - 1, Math.ceil(cx + ir));

    for (let py = yMin; py <= yMax; py++) {
      const dy = py - cy;
      const dy2 = dy * dy;
      const dyPart = dy * nyOverRad;
      const row = py * w;
      for (let px = xMin; px <= xMax; px++) {
        const dx = px - cx;
        if (dx * dx + dy2 > r2) continue;

        const v = dx * nxOverRad + dyPart;
        const absV = v < 0 ? -v : v;
        let col = absV > 0.68 ? shadeCol : absV < 0.3 ? hiCol : baseCol;

        if (spotCount > 0) {
          for (let s = 0; s < spotCount; s++) {
            const spot = spots[s];
            const du = (u - spot.u) * spot.invRu;
            const dv = (v - spot.v) * spot.invRv;
            if (du * du + dv * dv <= 1) {
              col = spot.kind === 'red' ? redCol : sumiCol;
            }
          }
        }

        buf[row + px] = col;
      }
    }
  }

  // 4. Tiny crisp eyes near the snout
  const headX = rx[0];
  const headY = ry[0];
  const hdx = rx[0] - rx[1];
  const hdy = ry[0] - ry[1];
  const hLen = Math.hypot(hdx, hdy) || 1;
  const hfx = hdx / hLen;
  const hfy = hdy / hLen;
  const hnx = -hfy;
  const hny = hfx;
  const eyeCol = packedColors.koiEye;
  const eyeOffset = Math.max(1.2, fish.maxRadius * 0.56);

  for (let side = -1; side <= 1; side += 2) {
    const ex = Math.round(headX - hfx * 1.1 + hnx * side * eyeOffset);
    const ey = Math.round(headY - hfy * 1.1 + hny * side * eyeOffset);
    if (ex >= 0 && ex < w && ey >= 0 && ey < h) {
      buf[ey * w + ex] = eyeCol;
    }
  }
}

function drawMinnows(
  buf: Uint32Array,
  w: number,
  h: number,
  minnows: Minnow[],
  palette: PondPalette,
  packedColors: PackedPaletteColors
): void {
  const sr = palette.shadow[0];
  const sg = palette.shadow[1];
  const sb = palette.shadow[2];
  const shadowAlpha = Math.round(palette.shadowAlpha * 0.6);

  for (let i = 0; i < minnows.length; i++) {
    const m = minnows[i];
    const speed = Math.hypot(m.vx, m.vy) || 1;
    const fx = m.vx / speed;
    const fy = m.vy / speed;
    const isGold = m.schoolId === 0;
    const col = isGold ? palette.minnowGold : palette.minnowCoral;
    const packed = isGold ? packedColors.minnowGold : packedColors.minnowCoral;

    const sx = Math.round(m.x + 3);
    const sy = Math.round(m.y + 4);
    if (sx >= 0 && sx < w && sy >= 0 && sy < h) {
      blendPixel(buf, sy * w + sx, sr, sg, sb, shadowAlpha);
    }

    const hx = Math.round(m.x);
    const hy = Math.round(m.y);
    if (hx >= 0 && hx < w && hy >= 0 && hy < h) {
      buf[hy * w + hx] = packed;
    }
    const tx = Math.round(m.x - fx * 1.4);
    const ty = Math.round(m.y - fy * 1.4);
    if (tx >= 0 && tx < w && ty >= 0 && ty < h) {
      blendPixel(buf, ty * w + tx, col[0], col[1], col[2], 190);
    }
  }
}

function drawRipples(
  buf: Uint32Array,
  w: number,
  h: number,
  ripples: WaterRipple[],
  palette: PondPalette
): void {
  const cr = palette.rippleCrest[0];
  const cg = palette.rippleCrest[1];
  const cb = palette.rippleCrest[2];
  const tr = palette.rippleTrough[0];
  const tg = palette.rippleTrough[1];
  const tb = palette.rippleTrough[2];

  for (let i = 0; i < ripples.length; i++) {
    const rip = ripples[i];
    if (rip.delay > 0) continue;
    const progress = rip.radius / rip.maxRadius;
    if (progress >= 1) continue;

    const fade = Math.pow(1 - progress, 1.35) * rip.strength;
    const crestAlpha = Math.round(145 * fade);
    const troughAlpha = Math.round(70 * fade);
    if (crestAlpha < 6) continue;

    const outer = rip.radius + 1.2;
    const inner = Math.max(0, rip.radius - 2.6);
    const outer2 = outer * outer;
    const inner2 = inner * inner;
    const yMin = Math.max(0, Math.floor(rip.y - outer));
    const yMax = Math.min(h - 1, Math.ceil(rip.y + outer));
    const xMin = Math.max(0, Math.floor(rip.x - outer));
    const xMax = Math.min(w - 1, Math.ceil(rip.x + outer));

    for (let y = yMin; y <= yMax; y++) {
      const dy = y - rip.y;
      const dy2 = dy * dy;
      const row = y * w;
      for (let x = xMin; x <= xMax; x++) {
        const dx = x - rip.x;
        const d2 = dx * dx + dy2;
        if (d2 > outer2 || d2 < inner2) continue;
        const dist = Math.sqrt(d2);
        const delta = dist - rip.radius;
        if (delta <= 0.85 && delta >= -0.85) {
          blendPixel(buf, row + x, cr, cg, cb, crestAlpha);
        } else if (delta < -0.85 && delta > -2.3) {
          blendPixel(buf, row + x, tr, tg, tb, troughAlpha);
        }
      }
    }
  }
}

export class KoiPondEngine {
  private readonly canvas: PondCanvasTarget;
  private readonly ctx: PondCanvas2DContext;
  private readonly causticLUT: Uint8Array;

  private cssW = 1;
  private cssH = 1;
  private bufW = 0;
  private bufH = 0;
  private imageData: ImageData | null = null;
  private pixels: Uint32Array | null = null;
  private baseBuffer: Uint32Array | null = null;
  private beamMask: Uint8Array | null = null;

  private koiList: KoiFish[] = [];
  private sortedKoiOrder: KoiFish[] = [];
  private minnows: Minnow[] = [];
  private pads: LilyPad[] = [];
  private padSprites: BakedPadSprite[] = [];
  private duckweed: DuckweedDot[] = [];
  private readonly ripples: WaterRipple[] = [];

  private colorMode: PondColorMode;
  private timeOfDay: TimeOfDayPeriod;
  private palette: PondPalette;
  private packedColors: PackedPaletteColors;

  private perfTier: PerfTier;
  private reducedMotion: boolean;
  private simTime = 0;

  private occludeRect: OccludeRect | null = null;
  private normalizedOccludeRect: NormalizedOccludeRect | null = null;

  private renderTimeEma = 0;
  private overBudgetFrames = 0;
  private hasSteppedDown = false;

  constructor(
    canvas: PondCanvasTarget,
    ctx: PondCanvas2DContext,
    options: KoiPondEngineOptions
  ) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.causticLUT = getCausticLUT();
    this.colorMode = options.colorMode;
    this.perfTier = options.perfTier;
    this.reducedMotion = options.reducedMotion;
    this.timeOfDay = getTimeOfDayPeriod();
    this.palette = resolvePondPalette(this.colorMode, this.timeOfDay);
    this.packedColors = packPaletteColors(this.palette);

    this.resize(options.width, options.height, true);
  }

  public getFrameIntervalMs(): number {
    return QUALITY_CONFIGS[this.perfTier].frameIntervalMs;
  }

  public getPerfTier(): PerfTier {
    return this.perfTier;
  }

  public isReducedMotion(): boolean {
    return this.reducedMotion;
  }

  public hasActiveRipples(): boolean {
    return this.ripples.length > 0;
  }

  public getBufferSize(): { width: number; height: number } {
    return { width: this.bufW, height: this.bufH };
  }

  public setReducedMotion(reducedMotion: boolean): void {
    this.reducedMotion = reducedMotion;
  }

  public setOccludeRect(rect: OccludeRect | null): void {
    this.occludeRect = rect
      ? { x0: rect.x0, y0: rect.y0, x1: rect.x1, y1: rect.y1 }
      : null;
    if (rect && this.bufW > 0 && this.bufH > 0) {
      this.normalizedOccludeRect = {
        x0: rect.x0 / this.bufW,
        y0: rect.y0 / this.bufH,
        x1: rect.x1 / this.bufW,
        y1: rect.y1 / this.bufH,
      };
    } else if (!rect) {
      this.normalizedOccludeRect = null;
    }
  }

  public setNormalizedOccludeRect(rect: NormalizedOccludeRect | null): void {
    this.normalizedOccludeRect = rect
      ? { x0: rect.x0, y0: rect.y0, x1: rect.x1, y1: rect.y1 }
      : null;
    this.projectOccludeRect();
  }

  private projectOccludeRect(): void {
    if (!this.normalizedOccludeRect || this.bufW <= 0 || this.bufH <= 0) {
      this.occludeRect = null;
      return;
    }
    const n = this.normalizedOccludeRect;
    this.occludeRect = {
      x0: n.x0 * this.bufW,
      y0: n.y0 * this.bufH,
      x1: n.x1 * this.bufW,
      y1: n.y1 * this.bufH,
    };
  }

  public setColorMode(colorMode: PondColorMode): boolean {
    if (this.colorMode === colorMode) return false;
    this.colorMode = colorMode;
    this.rebakePaletteAssets();
    return true;
  }

  public syncTimeOfDay(): boolean {
    const nextPeriod = getTimeOfDayPeriod();
    if (nextPeriod === this.timeOfDay) return false;
    this.timeOfDay = nextPeriod;
    this.rebakePaletteAssets();
    return true;
  }

  private rebakePaletteAssets(): void {
    this.palette = resolvePondPalette(this.colorMode, this.timeOfDay);
    this.packedColors = packPaletteColors(this.palette);
    if (this.bufW <= 0 || this.bufH <= 0) return;

    const baked = bakePondFloor(this.bufW, this.bufH, this.palette);
    this.baseBuffer = baked.baseBuffer;
    this.beamMask = baked.beamMask;
    this.rebakePadSprites();
  }

  private rebakePadSprites(): void {
    const radiusScale = this.bufW < 120 ? this.bufW / 120 : 1;
    const sprites: BakedPadSprite[] = new Array(this.pads.length);
    for (let i = 0; i < this.pads.length; i++) {
      sprites[i] = bakePadSprite(this.pads[i], this.palette, radiusScale);
    }
    this.padSprites = sprites;
  }

  public resize(
    cssWidth: number,
    cssHeight: number,
    force = false,
    adjustPopulation = false
  ): void {
    const cssW = Math.max(1, Math.round(cssWidth));
    const cssH = Math.max(1, Math.round(cssHeight));
    this.cssW = cssW;
    this.cssH = cssH;

    const cfg = QUALITY_CONFIGS[this.perfTier];
    const pixelSize = cfg.getPixelSize(cssW);
    const nextW = Math.max(
      cfg.minW,
      Math.min(cfg.maxW, Math.round(cssW / pixelSize))
    );
    const nextH = Math.max(
      cfg.minH,
      Math.min(cfg.maxH, Math.round(cssH / pixelSize))
    );

    const prevW = this.bufW;
    const prevH = this.bufH;
    const sizeChanged = nextW !== this.bufW || nextH !== this.bufH;

    if (sizeChanged) {
      this.bufW = nextW;
      this.bufH = nextH;
      this.canvas.width = nextW;
      this.canvas.height = nextH;
      this.imageData = this.ctx.createImageData(nextW, nextH);
      this.pixels = new Uint32Array(this.imageData.data.buffer);
      this.projectOccludeRect();
    }

    if (force || sizeChanged) {
      const baked = bakePondFloor(this.bufW, this.bufH, this.palette);
      this.baseBuffer = baked.baseBuffer;
      this.beamMask = baked.beamMask;

      const isPortrait = cssH > cssW;
      const flora = createEdgeFlora(isPortrait);
      this.pads = flora.pads;
      this.duckweed = flora.duckweed;
      this.rebakePadSprites();
    }

    if (force || this.koiList.length === 0) {
      this.koiList = createKoiList(this.bufW, this.bufH, cfg.koiCount);
      this.sortedKoiOrder = this.koiList.slice();
      this.minnows = createMinnows(this.bufW, this.bufH, cfg.minnowCount);
    } else if (sizeChanged && prevW > 0 && prevH > 0) {
      const sx = this.bufW / prevW;
      const sy = this.bufH / prevH;
      const geomScale = Math.sqrt(sx * sy);

      for (let i = 0; i < this.koiList.length; i++) {
        const fish = this.koiList[i];
        for (let s = 0; s < SPINE_COUNT; s++) {
          fish.spineX[s] *= sx;
          fish.spineY[s] *= sy;
        }
        if (adjustPopulation) {
          fish.length = Math.max(14, fish.length * geomScale);
          fish.maxRadius = Math.max(2.2, fish.maxRadius * geomScale);
          fish.baseSpeed *= geomScale;
          fish.speed *= geomScale;
        }
      }

      for (let i = 0; i < this.minnows.length; i++) {
        const m = this.minnows[i];
        m.x *= sx;
        m.y *= sy;
      }

      const rScale = Math.min(sx, sy);
      for (let i = 0; i < this.ripples.length; i++) {
        const rip = this.ripples[i];
        rip.x *= sx;
        rip.y *= sy;
        rip.radius *= rScale;
        rip.maxRadius *= rScale;
      }

      if (adjustPopulation) {
        const targetKoi =
          this.bufW < 220 ? Math.min(cfg.koiCount, 6) : cfg.koiCount;
        if (this.koiList.length > targetKoi) {
          this.koiList.length = targetKoi;
          this.sortedKoiOrder = this.koiList.slice();
        }

        const rawPerSchool = Math.max(1, Math.round(cfg.minnowCount / 2));
        const targetPerSchool =
          this.bufW < 220 ? Math.min(rawPerSchool, 7) : rawPerSchool;
        let c0 = 0;
        let c1 = 0;
        const kept: Minnow[] = [];
        for (let i = 0; i < this.minnows.length; i++) {
          const m = this.minnows[i];
          if (m.schoolId === 0 && c0 < targetPerSchool) {
            kept.push(m);
            c0++;
          } else if (m.schoolId === 1 && c1 < targetPerSchool) {
            kept.push(m);
            c1++;
          }
        }
        this.minnows = kept;
      }
    }
  }

  private stepDownQualityTier(): void {
    if (this.hasSteppedDown || this.perfTier === 'low') return;
    this.hasSteppedDown = true;
    this.perfTier = this.perfTier === 'high' ? 'balanced' : 'low';
    this.overBudgetFrames = 0;
    this.renderTimeEma = 0;
    this.resize(this.cssW, this.cssH, false, true);
  }

  public tick(dt: number): void {
    if (this.reducedMotion) {
      if (this.ripples.length > 0) {
        this.updateRipplesOnly(dt, 0.55);
        this.renderFrame(this.simTime);
      }
      return;
    }

    this.simTime += dt;
    this.updateSimulation(dt, this.simTime, 1);

    const renderStart = performance.now();
    this.renderFrame(this.simTime);
    const renderMs = performance.now() - renderStart;

    if (!this.hasSteppedDown && this.perfTier !== 'low') {
      this.renderTimeEma =
        this.renderTimeEma === 0
          ? renderMs
          : this.renderTimeEma * 0.85 + renderMs * 0.15;

      if (this.renderTimeEma > FRAME_EMA_BUDGET_MS) {
        this.overBudgetFrames++;
        if (this.overBudgetFrames >= FRAME_EMA_OVER_LIMIT) {
          this.stepDownQualityTier();
        }
      } else {
        this.overBudgetFrames = 0;
      }
    }
  }

  public renderCurrentFrame(): void {
    this.renderFrame(this.simTime);
  }

  public spawnClickRippleNormalized(nx: number, ny: number): void {
    if (this.bufW <= 0 || this.bufH <= 0) return;
    const ptX = nx * this.bufW;
    const ptY = ny * this.bufH;

    if (this.ripples.length > 14) this.ripples.shift();

    const minDim = Math.min(this.bufW, this.bufH);
    this.ripples.push({
      x: ptX,
      y: ptY,
      radius: 2,
      maxRadius: minDim * 0.24,
      speed: 36,
      strength: 1,
      delay: 0,
    });
    this.ripples.push({
      x: ptX,
      y: ptY,
      radius: 2,
      maxRadius: minDim * 0.17,
      speed: 30,
      strength: 0.72,
      delay: 0.16,
    });

    if (this.reducedMotion) return;

    // Gently attract up to 4 nearest koi toward the ripple
    const maxRange = Math.max(this.bufW, this.bufH) * 0.55;
    const candidates = this.koiList
      .map((fish) => ({
        fish,
        dist: Math.hypot(fish.spineX[0] - ptX, fish.spineY[0] - ptY),
      }))
      .filter((item) => item.dist < maxRange)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 4);

    for (const { fish } of candidates) {
      fish.attractX = ptX;
      fish.attractY = ptY;
      fish.attractTimer = 3.8;
      fish.scatterTimer = 0;
    }
  }

  public triggerBoardEventNormalized(
    type: 'capture' | 'check',
    ncx: number,
    ncy: number,
    boardHalfWFraction: number | null
  ): void {
    if (this.bufW <= 0 || this.bufH <= 0) return;
    const cx = ncx * this.bufW;
    const cy = ncy * this.bufH;
    const minDim = Math.min(this.bufW, this.bufH);
    const boardHalfPx =
      boardHalfWFraction !== null ? boardHalfWFraction * this.bufW : minDim * 0.25;

    if (this.ripples.length > 12) this.ripples.splice(0, 2);

    if (type === 'check') {
      this.ripples.push({
        x: cx,
        y: cy,
        radius: Math.max(8, boardHalfPx * 0.88),
        maxRadius: boardHalfPx + minDim * 0.34,
        speed: 44,
        strength: 1,
        delay: 0,
      });
      this.ripples.push({
        x: cx,
        y: cy,
        radius: Math.max(8, boardHalfPx * 0.82),
        maxRadius: boardHalfPx + minDim * 0.25,
        speed: 38,
        strength: 0.78,
        delay: 0.14,
      });

      if (!this.reducedMotion) {
        // Gently scatter nearby koi outward from behind the board
        const scatterRadius = Math.max(this.bufW, this.bufH) * 0.65;
        for (let i = 0; i < this.koiList.length; i++) {
          const fish = this.koiList[i];
          const dx = fish.spineX[0] - cx;
          const dy = fish.spineY[0] - cy;
          const dist = Math.hypot(dx, dy);
          if (dist < scatterRadius) {
            const away = Math.atan2(dy || 1, dx || 1);
            fish.heading = away + Math.sin(fish.turnNoiseOffset) * 0.35;
            fish.scatterTimer = 1.6;
            fish.attractTimer = 0;
          }
        }
      }
    } else {
      this.ripples.push({
        x: cx,
        y: cy,
        radius: Math.max(8, boardHalfPx * 0.9),
        maxRadius: boardHalfPx + minDim * 0.22,
        speed: 34,
        strength: 0.72,
        delay: 0,
      });

      if (!this.reducedMotion) {
        // Mild nudge to the closest 2 koi
        const nearest = this.koiList
          .map((fish) => ({
            fish,
            dist: Math.hypot(fish.spineX[0] - cx, fish.spineY[0] - cy),
          }))
          .sort((a, b) => a.dist - b.dist)
          .slice(0, 2);

        for (const { fish } of nearest) {
          const away = Math.atan2(
            fish.spineY[0] - cy || 1,
            fish.spineX[0] - cx || 1
          );
          fish.heading = fish.heading + angleDiff(away, fish.heading) * 0.35;
          fish.scatterTimer = 0.75;
        }
      }
    }
  }

  private updateRipplesOnly(dt: number, motionScale: number): void {
    const stepDt = dt * motionScale;
    const ripples = this.ripples;
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rip = ripples[i];
      if (rip.delay > 0) {
        rip.delay -= dt;
        continue;
      }
      rip.radius += rip.speed * stepDt;
      if (rip.radius >= rip.maxRadius) {
        ripples.splice(i, 1);
      }
    }
  }

  private updateSimulation(
    dt: number,
    timeSec: number,
    motionScale: number
  ): void {
    const bufW = this.bufW;
    const bufH = this.bufH;
    const margin = 24;
    const stepDt = dt * motionScale;
    const koiList = this.koiList;
    const ripples = this.ripples;

    // Update koi fish
    for (let i = 0; i < koiList.length; i++) {
      const fish = koiList[i];
      let hx = fish.spineX[0];
      let hy = fish.spineY[0];

      // Smooth speed recovery toward natural cruise speed
      const targetSpeed =
        fish.scatterTimer > 0
          ? fish.baseSpeed * 1.95
          : fish.attractTimer > 0
            ? fish.baseSpeed * 1.28
            : fish.baseSpeed;
      fish.speed = lerp(fish.speed, targetSpeed, Math.min(1, stepDt * 3.0));

      if (fish.scatterTimer > 0) {
        fish.scatterTimer = Math.max(0, fish.scatterTimer - dt);
      }
      if (fish.attractTimer > 0) {
        fish.attractTimer = Math.max(0, fish.attractTimer - dt);
      }

      // Gentle organic wandering curvature
      let desiredTurn =
        (Math.sin(timeSec * 0.52 + fish.turnNoiseOffset) * 0.55 +
          Math.cos(timeSec * 0.27 + fish.turnNoiseOffset * 1.7) * 0.36) *
        stepDt;

      // Attraction toward click ripple
      if (fish.attractTimer > 0) {
        const adx = fish.attractX - hx;
        const ady = fish.attractY - hy;
        const dist = Math.hypot(adx, ady);
        if (dist < 10) {
          fish.attractTimer = 0;
        } else {
          const targetAngle = Math.atan2(ady, adx);
          const diff = angleDiff(targetAngle, fish.heading);
          desiredTurn = Math.max(
            -2.6 * stepDt,
            Math.min(2.6 * stepDt, diff * 2.4 * stepDt)
          );
        }
      }

      // Smooth boundary steering (keeps koi gracefully arcing inside the pond)
      if (
        hx < margin ||
        hx > bufW - margin ||
        hy < margin ||
        hy > bufH - margin
      ) {
        const centerAngle = Math.atan2(bufH * 0.5 - hy, bufW * 0.5 - hx);
        const diff = angleDiff(centerAngle, fish.heading);
        desiredTurn += Math.max(
          -2.8 * stepDt,
          Math.min(2.8 * stepDt, diff * 3.0 * stepDt)
        );
      }

      fish.heading += desiredTurn;
      fish.swimPhase += stepDt * (3.6 + fish.speed * 0.22);

      // Gentle depth drifting (diving slightly under lily pads occasionally)
      if (Math.sin(timeSec * 0.32 + fish.turnNoiseOffset) > 0.72) {
        fish.targetDepth = 0.52;
      } else {
        fish.targetDepth = 0.06;
      }
      fish.depth = lerp(fish.depth, fish.targetDepth, Math.min(1, stepDt * 0.8));

      // Move head smoothly forward along heading
      hx += Math.cos(fish.heading) * fish.speed * stepDt;
      hy += Math.sin(fish.heading) * fish.speed * stepDt;
      hx = Math.max(-fish.length * 0.35, Math.min(bufW + fish.length * 0.35, hx));
      hy = Math.max(-fish.length * 0.35, Math.min(bufH + fish.length * 0.35, hy));
      fish.spineX[0] = hx;
      fish.spineY[0] = hy;

      // Pure IK follow-the-leader spine chain (S-wave undulation applied cleanly at render time)
      const segLen = fish.length / (SPINE_COUNT - 1);
      for (let s = 1; s < SPINE_COUNT; s++) {
        const px = fish.spineX[s - 1];
        const py = fish.spineY[s - 1];
        const dx = fish.spineX[s] - px;
        const dy = fish.spineY[s] - py;
        const dist = Math.hypot(dx, dy) || 0.001;
        const inv = segLen / dist;
        fish.spineX[s] = px + dx * inv;
        fish.spineY[s] = py + dy * inv;
      }

      // Occasional subtle mouth ripple from shallow koi
      fish.mouthRippleCooldown -= dt;
      if (
        fish.mouthRippleCooldown <= 0 &&
        fish.depth < 0.25 &&
        ripples.length < 10
      ) {
        fish.mouthRippleCooldown = 6 + ((fish.turnNoiseOffset * 13) % 7);
        if (hx > 14 && hx < bufW - 14 && hy > 14 && hy < bufH - 14) {
          ripples.push({
            x: hx,
            y: hy,
            radius: 2,
            maxRadius: 14,
            speed: 18,
            strength: 0.45,
            delay: 0,
          });
        }
      }
    }

    // Update schooling minnows near left/right pond edges (scalar anchors, zero allocations)
    const anchor0X = bufW * (0.14 + Math.sin(timeSec * 0.32) * 0.07);
    const anchor0Y = bufH * (0.56 + Math.cos(timeSec * 0.26) * 0.18);
    const anchor1X = bufW * (0.86 + Math.cos(timeSec * 0.28) * 0.07);
    const anchor1Y = bufH * (0.38 + Math.sin(timeSec * 0.24) * 0.18);

    const minnows = this.minnows;
    const minnowCount = minnows.length;
    for (let i = 0; i < minnowCount; i++) {
      const m = minnows[i];
      const toAnchorX = (m.schoolId === 0 ? anchor0X : anchor1X) - m.x;
      const toAnchorY = (m.schoolId === 0 ? anchor0Y : anchor1Y) - m.y;

      let sepX = 0;
      let sepY = 0;
      let alignX = 0;
      let alignY = 0;
      let count = 0;
      for (let j = 0; j < minnowCount; j++) {
        if (i === j || minnows[j].schoolId !== m.schoolId) continue;
        const o = minnows[j];
        const dx = m.x - o.x;
        const dy = m.y - o.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 36 && d2 > 0.01) {
          const inv = 1 / Math.sqrt(d2);
          sepX += dx * inv;
          sepY += dy * inv;
        }
        if (d2 < 260) {
          alignX += o.vx;
          alignY += o.vy;
          count++;
        }
      }

      m.vx +=
        (toAnchorX * 0.8 +
          sepX * 18 +
          (count > 0 ? alignX / count - m.vx : 0) * 0.5) *
        stepDt;
      m.vy +=
        (toAnchorY * 0.8 +
          sepY * 18 +
          (count > 0 ? alignY / count - m.vy : 0) * 0.5) *
        stepDt;
      m.vx += Math.sin(timeSec * 2.4 + m.phase) * 5.5 * stepDt;
      m.vy += Math.cos(timeSec * 2.1 + m.phase) * 5.5 * stepDt;

      const spd = Math.hypot(m.vx, m.vy) || 1;
      const clamped = Math.max(14, Math.min(26, spd));
      const invSpd = clamped / spd;
      m.vx *= invSpd;
      m.vy *= invSpd;
      m.x = Math.max(4, Math.min(bufW - 4, m.x + m.vx * stepDt));
      m.y = Math.max(4, Math.min(bufH - 4, m.y + m.vy * stepDt));
    }

    // Update expanding ripples
    this.updateRipplesOnly(dt, motionScale);
  }

  private renderFrame(timeSec: number): void {
    const imageData = this.imageData;
    const pixels = this.pixels;
    const baseBuffer = this.baseBuffer;
    const beamMask = this.beamMask;
    if (!imageData || !pixels || !baseBuffer || !beamMask) return;

    const bufW = this.bufW;
    const bufH = this.bufH;
    const palette = this.palette;
    const packedColors = this.packedColors;
    const causticLUT = this.causticLUT;

    // 1. Copy pre-baked pond floor & blend 2 drifting Voronoi caustic layers
    pixels.set(baseBuffer);
    const ox1 = Math.floor(timeSec * 6.2) & CAUSTIC_MASK;
    const oy1 = Math.floor(timeSec * 3.8) & CAUSTIC_MASK;
    const ox2 = Math.floor(-timeSec * 4.4 + 64) & CAUSTIC_MASK;
    const oy2 = Math.floor(timeSec * 4.8 + 32) & CAUSTIC_MASK;
    const cr = palette.caustic[0];
    const cg = palette.caustic[1];
    const cb = palette.caustic[2];
    const baseA = palette.causticAlphaBase;
    const beamRange = palette.causticAlphaBeam - baseA;

    const occ = this.occludeRect;
    const occX0 = occ ? Math.max(0, Math.ceil(occ.x0) + 2) : 0;
    const occY0 = occ ? Math.max(0, Math.ceil(occ.y0) + 2) : 0;
    const occX1 = occ ? Math.min(bufW - 1, Math.floor(occ.x1) - 2) : -1;
    const occY1 = occ ? Math.min(bufH - 1, Math.floor(occ.y1) - 2) : -1;
    const hasValidOcclude = occ !== null && occX1 > occX0 && occY1 > occY0;

    for (let y = 0; y < bufH; y++) {
      const rowOff = y * bufW;
      const cy1 = ((y + oy1) & CAUSTIC_MASK) * CAUSTIC_SIZE;
      const cy2 = ((((y * 3) >> 2) + oy2) & CAUSTIC_MASK) * CAUSTIC_SIZE;

      if (hasValidOcclude && y >= occY0 && y <= occY1) {
        for (let x = 0; x < occX0; x++) {
          const c1 = causticLUT[cy1 + ((x + ox1) & CAUSTIC_MASK)];
          const c2 = causticLUT[cy2 + ((((x * 3) >> 2) + ox2) & CAUSTIC_MASK)];
          const combined = c1 + (c2 >> 1);
          if (combined > 32) {
            const idx = rowOff + x;
            const maxAlpha = baseA + ((beamMask[idx] * beamRange) >> 8);
            const alpha = ((combined > 255 ? 255 : combined) * maxAlpha) >> 8;
            if (alpha > 4) {
              blendPixel(pixels, idx, cr, cg, cb, alpha);
            }
          }
        }
        for (let x = occX1 + 1; x < bufW; x++) {
          const c1 = causticLUT[cy1 + ((x + ox1) & CAUSTIC_MASK)];
          const c2 = causticLUT[cy2 + ((((x * 3) >> 2) + ox2) & CAUSTIC_MASK)];
          const combined = c1 + (c2 >> 1);
          if (combined > 32) {
            const idx = rowOff + x;
            const maxAlpha = baseA + ((beamMask[idx] * beamRange) >> 8);
            const alpha = ((combined > 255 ? 255 : combined) * maxAlpha) >> 8;
            if (alpha > 4) {
              blendPixel(pixels, idx, cr, cg, cb, alpha);
            }
          }
        }
      } else {
        for (let x = 0; x < bufW; x++) {
          const c1 = causticLUT[cy1 + ((x + ox1) & CAUSTIC_MASK)];
          const c2 = causticLUT[cy2 + ((((x * 3) >> 2) + ox2) & CAUSTIC_MASK)];
          const combined = c1 + (c2 >> 1);
          if (combined > 32) {
            const idx = rowOff + x;
            const maxAlpha = baseA + ((beamMask[idx] * beamRange) >> 8);
            const alpha = ((combined > 255 ? 255 : combined) * maxAlpha) >> 8;
            if (alpha > 4) {
              blendPixel(pixels, idx, cr, cg, cb, alpha);
            }
          }
        }
      }
    }

    // Precompute render spines ONCE per fish per frame before drawing shadow + body
    const koiList = this.koiList;
    const koiCount = koiList.length;
    for (let i = 0; i < koiCount; i++) {
      computeRenderSpine(koiList[i]);
    }

    // 2. Bed shadows for koi and floating lily pads
    const sr = palette.shadow[0];
    const sg = palette.shadow[1];
    const sb = palette.shadow[2];
    const shadowAlpha = palette.shadowAlpha;
    for (let i = 0; i < koiCount; i++) {
      const fish = koiList[i];
      if (hasValidOcclude && isFishOccluded(fish, occX0, occY0, occX1, occY1)) {
        continue;
      }
      drawKoiShadow(pixels, bufW, bufH, fish, sr, sg, sb, shadowAlpha);
    }

    const padShadowAlpha = Math.round(shadowAlpha * 0.85);
    const pads = this.pads;
    const padSprites = this.padSprites;
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      const px = pad.nx * bufW + Math.sin(timeSec * 0.7 + pad.bobPhase) * 0.4;
      const py = pad.ny * bufH + Math.cos(timeSec * 0.6 + pad.bobPhase) * 0.4;
      blitPadShadow(
        pixels,
        bufW,
        bufH,
        px,
        py,
        padSprites[i],
        sr,
        sg,
        sb,
        padShadowAlpha
      );
    }

    // 3. Schooling tiny minnows
    drawMinnows(pixels, bufW, bufH, this.minnows, palette, packedColors);

    // 4. Articulated pixel-art Koi (in-place insertion sort deepest -> shallowest, zero GC)
    const order = this.sortedKoiOrder;
    for (let i = 1; i < order.length; i++) {
      const key = order[i];
      const keyDepth = key.depth;
      let j = i - 1;
      while (j >= 0 && order[j].depth < keyDepth) {
        order[j + 1] = order[j];
        j--;
      }
      order[j + 1] = key;
    }
    for (let i = 0; i < order.length; i++) {
      const fish = order[i];
      if (hasValidOcclude && isFishOccluded(fish, occX0, occY0, occX1, occY1)) {
        continue;
      }
      drawKoiFish(pixels, bufW, bufH, fish, palette, packedColors);
    }

    // 5. Expanding concentric water ripples
    if (this.ripples.length > 0) {
      drawRipples(pixels, bufW, bufH, this.ripples, palette);
    }

    // 6. Duckweed & floating lily pads + lotus blossoms (above swimming fish!)
    const duckweed = this.duckweed;
    for (let i = 0; i < duckweed.length; i++) {
      const d = duckweed[i];
      const dx = Math.round(
        d.nx * bufW + Math.sin(timeSec * 0.55 + d.phase) * 0.5
      );
      const dy = Math.round(
        d.ny * bufH + Math.cos(timeSec * 0.5 + d.phase) * 0.5
      );
      const packed =
        d.shadeIdx === 0
          ? packedColors.duckweed0
          : d.shadeIdx === 1
            ? packedColors.duckweed1
            : packedColors.duckweed2;
      if (dx >= 0 && dx < bufW && dy >= 0 && dy < bufH) {
        pixels[dy * bufW + dx] = packed;
        if (d.size === 2 && dx + 1 < bufW) {
          pixels[dy * bufW + dx + 1] = packed;
        }
      }
    }

    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      const px = pad.nx * bufW + Math.sin(timeSec * 0.7 + pad.bobPhase) * 0.45;
      const py = pad.ny * bufH + Math.cos(timeSec * 0.6 + pad.bobPhase) * 0.45;
      blitPadSprite(pixels, bufW, bufH, px, py, padSprites[i]);
    }

    this.ctx.putImageData(imageData, 0, 0);
  }

  public dispose(): void {
    this.imageData = null;
    this.pixels = null;
    this.baseBuffer = null;
    this.beamMask = null;
    this.koiList = [];
    this.sortedKoiOrder = [];
    this.minnows = [];
    this.pads = [];
    this.padSprites = [];
    this.duckweed = [];
    this.ripples.length = 0;
  }
}
