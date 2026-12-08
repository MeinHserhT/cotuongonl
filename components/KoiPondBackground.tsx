'use client';

// Pixel-art Koi Pond background visually inspired by Nagomi by Mayank Kadam
// https://github.com/msk1039/nagomi?tab=License-1-ov-file

import React, { useEffect, useRef } from 'react';

export interface KoiPondController {
  spawnClickRipple: (clientX: number, clientY: number) => void;
  triggerBoardEvent: (type: 'capture' | 'check', boardRect: DOMRect | null) => void;
}

interface KoiPondBackgroundProps {
  colorMode: 'dark' | 'light';
  controllerRef: React.MutableRefObject<KoiPondController | null>;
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

type TimeOfDayPeriod = 'morning' | 'noon' | 'afternoon' | 'night';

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

function getTimeOfDayPeriod(date: Date = new Date()): TimeOfDayPeriod {
  const hour = date.getHours();
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 16) return 'noon';
  if (hour >= 16 && hour < 19) return 'afternoon';
  return 'night';
}

function resolvePondPalette(colorMode: 'dark' | 'light', period: TimeOfDayPeriod): PondPalette {
  const base = colorMode === 'light' ? LIGHT_PALETTE : DARK_PALETTE;
  const overrides = colorMode === 'light' ? LIGHT_TIME_OVERRIDES[period] : DARK_TIME_OVERRIDES[period];
  return { ...base, ...overrides };
}

type KoiVariety = 'kohaku' | 'sanke' | 'showa' | 'ogon';

interface KoiSpot {
  u: number;
  v: number;
  ru: number;
  rv: number;
  kind: 'red' | 'sumi';
}

interface KoiFish {
  variety: KoiVariety;
  length: number;
  maxRadius: number;
  spineX: Float32Array;
  spineY: Float32Array;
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
  const dr = IS_LITTLE_ENDIAN ? dst & 255 : (dst >>> 24) & 255;
  const dg = IS_LITTLE_ENDIAN ? (dst >>> 8) & 255 : (dst >>> 16) & 255;
  const db = IS_LITTLE_ENDIAN ? (dst >>> 16) & 255 : (dst >>> 8) & 255;
  const inv = 255 - alpha;
  const rr = (sr * alpha + dr * inv + 127) >> 8;
  const rg = (sg * alpha + dg * inv + 127) >> 8;
  const rb = (sb * alpha + db * inv + 127) >> 8;
  buf[idx] = packRGBA(rr, rg, rb, 255);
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

function createKoiList(w: number, h: number): KoiFish[] {
  const rand = mulberry32(202607);
  const isCompact = w < 220;
  const varieties: KoiVariety[] = isCompact
    ? ['kohaku', 'sanke', 'ogon', 'kohaku', 'showa', 'ogon']
    : [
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

  const list: KoiFish[] = [];
  for (let i = 0; i < varieties.length; i++) {
    const variety = varieties[i];
    const sizeTier = i < 3 ? 1.12 : i < 7 ? 0.92 : 0.74;
    const length = Math.round((isCompact ? 20 : 25) * sizeTier + rand() * 3);
    const maxRadius = Math.max(2.6, length * 0.145);

    // Distribute initial positions favoring the visible outer margins around the central board
    const angle = (i / varieties.length) * Math.PI * 2 + rand() * 0.4;
    const ringX = Math.cos(angle) * (0.34 + rand() * 0.12);
    const ringY = Math.sin(angle) * (0.34 + rand() * 0.12);
    const startX = (0.5 + ringX) * w;
    const startY = (0.5 + ringY) * h;
    const heading = angle + Math.PI * 0.5 + (rand() - 0.5) * 0.7;

    const spineX = new Float32Array(SPINE_COUNT);
    const spineY = new Float32Array(SPINE_COUNT);
    const segLen = length / (SPINE_COUNT - 1);
    for (let s = 0; s < SPINE_COUNT; s++) {
      spineX[s] = startX - Math.cos(heading) * s * segLen;
      spineY[s] = startY - Math.sin(heading) * s * segLen;
    }

    const spots: KoiSpot[] = [];
    if (variety === 'kohaku') {
      spots.push({
        u: 0.18 + rand() * 0.12,
        v: (rand() - 0.5) * 0.35,
        ru: 0.16 + rand() * 0.08,
        rv: 0.65 + rand() * 0.25,
        kind: 'red',
      });
      spots.push({
        u: 0.52 + rand() * 0.12,
        v: (rand() - 0.5) * 0.4,
        ru: 0.15 + rand() * 0.08,
        rv: 0.65 + rand() * 0.25,
        kind: 'red',
      });
      if (rand() > 0.45) {
        spots.push({
          u: 0.76 + rand() * 0.08,
          v: (rand() - 0.5) * 0.3,
          ru: 0.11,
          rv: 0.55,
          kind: 'red',
        });
      }
    } else if (variety === 'sanke') {
      spots.push({
        u: 0.2 + rand() * 0.1,
        v: (rand() - 0.5) * 0.3,
        ru: 0.15 + rand() * 0.06,
        rv: 0.65,
        kind: 'red',
      });
      spots.push({
        u: 0.54 + rand() * 0.1,
        v: (rand() - 0.5) * 0.35,
        ru: 0.14,
        rv: 0.62,
        kind: 'red',
      });
      spots.push({
        u: 0.38 + rand() * 0.1,
        v: 0.28 * (rand() > 0.5 ? 1 : -1),
        ru: 0.09,
        rv: 0.48,
        kind: 'sumi',
      });
      spots.push({
        u: 0.68 + rand() * 0.08,
        v: -0.22,
        ru: 0.08,
        rv: 0.45,
        kind: 'sumi',
      });
    } else if (variety === 'showa') {
      spots.push({
        u: 0.24 + rand() * 0.1,
        v: (rand() - 0.5) * 0.35,
        ru: 0.15,
        rv: 0.68,
        kind: 'sumi',
      });
      spots.push({
        u: 0.58 + rand() * 0.12,
        v: (rand() - 0.5) * 0.35,
        ru: 0.14,
        rv: 0.65,
        kind: 'sumi',
      });
      if (rand() > 0.4) {
        spots.push({
          u: 0.15,
          v: 0,
          ru: 0.1,
          rv: 0.5,
          kind: 'red',
        });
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

function createMinnows(w: number, h: number): Minnow[] {
  const rand = mulberry32(99117);
  const perSchool = w < 220 ? 7 : 10;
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

function createEdgeFlora(isPortrait: boolean): { pads: LilyPad[]; duckweed: DuckweedDot[] } {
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

  const pads: LilyPad[] = padSpecs.map(([nx, ny, radius, notchAngle, hasLotus], idx) => ({
    nx,
    ny,
    radius,
    notchAngle,
    hasLotus,
    lotusAngle: idx * 1.1,
    bobPhase: rand() * Math.PI * 2,
  }));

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
        shadeIdx: (Math.floor(rand() * 3) as 0 | 1 | 2),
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
      const beam = Math.min(1, (beam1 + beam2 + beam3) * diagFade * (1 - vignette * 0.45));
      beamMask[rowOff + x] = Math.round(beam * 255);

      const shallowT = Math.max(0, Math.min(1, (1 - vignette) * 0.75 + beam * 0.45));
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

      baseBuffer[rowOff + x] = packRGBA(Math.round(r), Math.round(g), Math.round(b), 255);
    }
  }

  return { baseBuffer, beamMask };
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
  const yMin = Math.max(0, icy - ir);
  const yMax = Math.min(h - 1, icy + ir);
  const xMin = Math.max(0, icx - ir);
  const xMax = Math.min(w - 1, icx + ir);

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

function drawPadShadow(
  buf: Uint32Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  radius: number,
  notchAngle: number,
  palette: PondPalette
): void {
  const sx = cx + 6;
  const sy = cy + 7;
  const ir = Math.ceil(radius);
  const r2 = radius * radius;
  const yMin = Math.max(0, Math.floor(sy - ir));
  const yMax = Math.min(h - 1, Math.ceil(sy + ir));
  const xMin = Math.max(0, Math.floor(sx - ir));
  const xMax = Math.min(w - 1, Math.ceil(sx + ir));
  const [sr, sg, sb] = palette.shadow;
  const alpha = Math.round(palette.shadowAlpha * 0.85);

  for (let y = yMin; y <= yMax; y++) {
    const dy = y - sy;
    const dy2 = dy * dy;
    const row = y * w;
    for (let x = xMin; x <= xMax; x++) {
      const dx = x - sx;
      const d2 = dx * dx + dy2;
      if (d2 > r2) continue;
      if (d2 > 2) {
        const ang = Math.atan2(dy, dx);
        if (Math.abs(angleDiff(ang, notchAngle)) < 0.34) continue;
      }
      blendPixel(buf, row + x, sr, sg, sb, alpha);
    }
  }
}

function drawLilyPad(
  buf: Uint32Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  pad: LilyPad,
  palette: PondPalette
): void {
  const radius = pad.radius;
  const ir = Math.ceil(radius);
  const r2 = radius * radius;
  const rimInner2 = (radius - 1.3) * (radius - 1.3);
  const yMin = Math.max(0, Math.floor(cy - ir));
  const yMax = Math.min(h - 1, Math.ceil(cy + ir));
  const xMin = Math.max(0, Math.floor(cx - ir));
  const xMax = Math.min(w - 1, Math.ceil(cx + ir));

  const bodyCol = packRGBA(palette.padBody[0], palette.padBody[1], palette.padBody[2], 255);
  const rimCol = packRGBA(palette.padRim[0], palette.padRim[1], palette.padRim[2], 255);
  const veinCol = packRGBA(palette.padVein[0], palette.padVein[1], palette.padVein[2], 255);

  for (let y = yMin; y <= yMax; y++) {
    const dy = y - cy;
    const dy2 = dy * dy;
    const row = y * w;
    for (let x = xMin; x <= xMax; x++) {
      const dx = x - cx;
      const d2 = dx * dx + dy2;
      if (d2 > r2) continue;
      const ang = Math.atan2(dy, dx);
      if (d2 > 2 && Math.abs(angleDiff(ang, pad.notchAngle)) < 0.34) continue;

      if (d2 >= rimInner2 && dx + dy < 2) {
        buf[row + x] = rimCol;
        continue;
      }

      // 6 radial leaf veins
      const dist = Math.sqrt(d2);
      const relAng = ang - pad.notchAngle;
      const veinWave = Math.abs(Math.sin(relAng * 3));
      if (dist > 1.5 && dist < radius - 1.8 && veinWave * dist < 0.55) {
        buf[row + x] = veinCol;
      } else {
        buf[row + x] = bodyCol;
      }
    }
  }

  if (pad.hasLotus) {
    drawLotusBlossom(buf, w, h, Math.round(cx), Math.round(cy), pad.lotusAngle, palette);
  }
}

function drawLotusBlossom(
  buf: Uint32Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  angleOffset: number,
  palette: PondPalette
): void {
  const outerCol = packRGBA(palette.lotusOuter[0], palette.lotusOuter[1], palette.lotusOuter[2], 255);
  const innerCol = packRGBA(palette.lotusInner[0], palette.lotusInner[1], palette.lotusInner[2], 255);
  const goldCol = packRGBA(palette.lotusGold[0], palette.lotusGold[1], palette.lotusGold[2], 255);

  // Outer 8 pointed pixel petals
  const petalCount = 8;
  for (let i = 0; i < petalCount; i++) {
    const a = angleOffset + (i / petalCount) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa;
    const py = ca;
    for (let step = 2; step <= 6; step++) {
      const spread = step <= 4 ? 1 : 0;
      const bx = cx + ca * step;
      const by = cy + sa * step;
      for (let s = -spread; s <= spread; s++) {
        const ix = Math.round(bx + px * s);
        const iy = Math.round(by + py * s);
        if (ix >= 0 && ix < w && iy >= 0 && iy < h) {
          buf[iy * w + ix] = step <= 3 ? innerCol : outerCol;
        }
      }
    }
  }

  // Inner bright petal halo
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (dx * dx + dy * dy <= 5) {
        const ix = cx + dx;
        const iy = cy + dy;
        if (ix >= 0 && ix < w && iy >= 0 && iy < h) {
          buf[iy * w + ix] = innerCol;
        }
      }
    }
  }

  // Golden stamen center
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (Math.abs(dx) + Math.abs(dy) <= 1) {
        const ix = cx + dx;
        const iy = cy + dy;
        if (ix >= 0 && ix < w && iy >= 0 && iy < h) {
          buf[iy * w + ix] = goldCol;
        }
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

const renderSpineX = new Float32Array(SPINE_COUNT);
const renderSpineY = new Float32Array(SPINE_COUNT);

function computeRenderSpine(fish: KoiFish): void {
  const lenScale = fish.length / 26;
  for (let i = 0; i < SPINE_COUNT; i++) {
    const u = i / (SPINE_COUNT - 1);
    const prevIdx = Math.max(0, i - 1);
    const nextIdx = Math.min(SPINE_COUNT - 1, i + 1);
    const tx = fish.spineX[prevIdx] - fish.spineX[nextIdx];
    const ty = fish.spineY[prevIdx] - fish.spineY[nextIdx];
    const norm = Math.hypot(tx, ty) || 1;
    const nx = -ty / norm;
    const ny = tx / norm;

    const amp = (0.2 + u * u * 2.45) * lenScale;
    const sway = Math.sin(fish.swimPhase - u * 4.8) * amp;
    renderSpineX[i] = fish.spineX[i] + nx * sway;
    renderSpineY[i] = fish.spineY[i] + ny * sway;
  }
}

function drawKoiShadow(
  buf: Uint32Array,
  w: number,
  h: number,
  fish: KoiFish,
  palette: PondPalette
): void {
  computeRenderSpine(fish);
  const depthScale = 1 - fish.depth * 0.45;
  const ox = 5.5 * depthScale;
  const oy = 6.5 * depthScale;
  const [sr, sg, sb] = palette.shadow;
  const alpha = Math.round(palette.shadowAlpha * (0.85 - fish.depth * 0.35));

  for (let i = 0; i < SPINE_COUNT - 1; i++) {
    const x0 = renderSpineX[i] + ox;
    const y0 = renderSpineY[i] + oy;
    const x1 = renderSpineX[i + 1] + ox;
    const y1 = renderSpineY[i + 1] + oy;
    const u = i / (SPINE_COUNT - 1);
    const rad = koiHalfWidth(u, fish.maxRadius) * 0.92;
    drawFilledDiskBlend(buf, w, h, (x0 + x1) * 0.5, (y0 + y1) * 0.5, rad, sr, sg, sb, alpha);
  }
}

function drawKoiFish(
  buf: Uint32Array,
  w: number,
  h: number,
  fish: KoiFish,
  palette: PondPalette
): void {
  computeRenderSpine(fish);
  const waterTint = fish.depth * 0.38;
  const tintColor = (col: RGB): [number, number, number] => [
    Math.round(lerp(col[0], palette.waterMid[0], waterTint)),
    Math.round(lerp(col[1], palette.waterMid[1], waterTint)),
    Math.round(lerp(col[2], palette.waterMid[2], waterTint)),
  ];

  const [finR, finG, finB] = tintColor(palette.koiFin);
  const finAlpha = Math.round(150 * (1 - fish.depth * 0.3));

  // 1. Pectoral fins (segment 2) & smaller pelvic fins (segment 5)
  const drawFinPair = (segIdx: number, span: number, sweepBack: number, width: number) => {
    const sx = renderSpineX[segIdx];
    const sy = renderSpineY[segIdx];
    const tx = renderSpineX[segIdx - 1] - renderSpineX[segIdx + 1];
    const ty = renderSpineY[segIdx - 1] - renderSpineY[segIdx + 1];
    const len = Math.hypot(tx, ty) || 1;
    const fx = tx / len;
    const fy = ty / len;
    const nx = -fy;
    const ny = fx;
    const flutter = Math.sin(fish.swimPhase + segIdx * 0.7) * 0.48;

    for (const side of [-1, 1]) {
      for (let step = 1; step <= span; step++) {
        const t = step / span;
        const back = t * sweepBack + flutter * side * 1.6 * t;
        const px = sx + nx * side * (fish.maxRadius * 0.6 + step) - fx * back;
        const py = sy + ny * side * (fish.maxRadius * 0.6 + step) - fy * back;
        drawFilledDiskBlend(buf, w, h, px, py, width * (1 - t * 0.45), finR, finG, finB, finAlpha);
      }
    }
  };

  drawFinPair(2, Math.max(2, Math.round(fish.maxRadius * 1.15)), fish.maxRadius * 1.1, 1.05);
  drawFinPair(5, Math.max(1, Math.round(fish.maxRadius * 0.65)), fish.maxRadius * 0.7, 0.85);

  // 2. Caudal (forked/fan) tail fin extending past the last spine joint
  const tailBaseX = renderSpineX[SPINE_COUNT - 1];
  const tailBaseY = renderSpineY[SPINE_COUNT - 1];
  const prevX = renderSpineX[SPINE_COUNT - 2];
  const prevY = renderSpineY[SPINE_COUNT - 2];
  const tdx = tailBaseX - prevX;
  const tdy = tailBaseY - prevY;
  const tlen = Math.hypot(tdx, tdy) || 1;
  const dirX = tdx / tlen;
  const dirY = tdy / tlen;
  const perpX = -dirY;
  const perpY = dirX;
  const tailLen = Math.max(5, Math.round(fish.length * 0.25));
  const tailSway = Math.sin(fish.swimPhase - 5.4) * 2.4;

  for (let s = 1; s <= tailLen; s++) {
    const f = s / tailLen;
    const halfSpread = f * fish.maxRadius * 0.98;
    const cx = tailBaseX + dirX * s + perpX * tailSway * f;
    const cy = tailBaseY + dirY * s + perpY * tailSway * f;
    const stepAlpha = Math.round(lerp(190, 90, f) * (1 - fish.depth * 0.25));
    const lobes = s >= tailLen - 1 ? [-halfSpread, halfSpread] : null;
    if (lobes) {
      for (const offset of lobes) {
        const ix = Math.round(cx + perpX * offset);
        const iy = Math.round(cy + perpY * offset);
        if (ix >= 0 && ix < w && iy >= 0 && iy < h) {
          blendPixel(buf, iy * w + ix, finR, finG, finB, stepAlpha);
        }
      }
    } else {
      const steps = Math.max(1, Math.ceil(halfSpread * 2));
      for (let k = -steps; k <= steps; k++) {
        const off = (k / steps) * halfSpread;
        const ix = Math.round(cx + perpX * off);
        const iy = Math.round(cy + perpY * off);
        if (ix >= 0 && ix < w && iy >= 0 && iy < h) {
          blendPixel(buf, iy * w + ix, finR, finG, finB, stepAlpha);
        }
      }
    }
  }

  // 3. Articulated body + locked skin markings
  const baseBody = fish.variety === 'ogon' ? tintColor(palette.koiOgon) : tintColor(palette.koiCream);
  const hiBody = fish.variety === 'ogon' ? tintColor(palette.koiOgonHi) : tintColor(palette.koiCream);
  const shadeBody = fish.variety === 'ogon' ? tintColor(palette.koiOgon) : tintColor(palette.koiCreamShade);
  const redCol = tintColor(palette.koiRed);
  const sumiCol = tintColor(palette.koiSumi);

  const subSteps = 2;
  const totalSteps = (SPINE_COUNT - 1) * subSteps;
  for (let step = totalSteps; step >= 0; step--) {
    const fIdx = step / subSteps;
    const i0 = Math.min(SPINE_COUNT - 2, Math.floor(fIdx));
    const frac = fIdx - i0;
    const cx = lerp(renderSpineX[i0], renderSpineX[i0 + 1], frac);
    const cy = lerp(renderSpineY[i0], renderSpineY[i0 + 1], frac);

    const tx = renderSpineX[i0] - renderSpineX[i0 + 1];
    const ty = renderSpineY[i0] - renderSpineY[i0 + 1];
    const tNorm = Math.hypot(tx, ty) || 1;
    const nx = -ty / tNorm;
    const ny = tx / tNorm;

    const u = step / totalSteps;
    const rad = koiHalfWidth(u, fish.maxRadius);
    const ir = Math.ceil(rad);
    const r2 = rad * rad;
    const yMin = Math.max(0, Math.floor(cy - ir));
    const yMax = Math.min(h - 1, Math.ceil(cy + ir));
    const xMin = Math.max(0, Math.floor(cx - ir));
    const xMax = Math.min(w - 1, Math.ceil(cx + ir));

    for (let py = yMin; py <= yMax; py++) {
      const dy = py - cy;
      const dy2 = dy * dy;
      const row = py * w;
      for (let px = xMin; px <= xMax; px++) {
        const dx = px - cx;
        const d2 = dx * dx + dy2;
        if (d2 > r2) continue;

        const v = rad > 0.1 ? (dx * nx + dy * ny) / rad : 0;
        let col = Math.abs(v) > 0.68 ? shadeBody : Math.abs(v) < 0.3 ? hiBody : baseBody;

        if (fish.spots.length > 0) {
          for (let s = 0; s < fish.spots.length; s++) {
            const spot = fish.spots[s];
            const du = (u - spot.u) / spot.ru;
            const dv = (v - spot.v) / spot.rv;
            if (du * du + dv * dv <= 1) {
              col = spot.kind === 'red' ? redCol : sumiCol;
            }
          }
        }

        buf[row + px] = packRGBA(col[0], col[1], col[2], 255);
      }
    }
  }

  // 4. Tiny crisp eyes near the snout
  const headX = renderSpineX[0];
  const headY = renderSpineY[0];
  const hdx = renderSpineX[0] - renderSpineX[1];
  const hdy = renderSpineY[0] - renderSpineY[1];
  const hLen = Math.hypot(hdx, hdy) || 1;
  const hfx = hdx / hLen;
  const hfy = hdy / hLen;
  const hnx = -hfy;
  const hny = hfx;
  const eyeCol = packRGBA(palette.koiEye[0], palette.koiEye[1], palette.koiEye[2], 255);
  const eyeOffset = Math.max(1.2, fish.maxRadius * 0.56);

  for (const side of [-1, 1]) {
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
  palette: PondPalette
): void {
  const [sr, sg, sb] = palette.shadow;
  const shadowAlpha = Math.round(palette.shadowAlpha * 0.6);

  for (let i = 0; i < minnows.length; i++) {
    const m = minnows[i];
    const speed = Math.hypot(m.vx, m.vy) || 1;
    const fx = m.vx / speed;
    const fy = m.vy / speed;
    const col = m.schoolId === 0 ? palette.minnowGold : palette.minnowCoral;
    const packed = packRGBA(col[0], col[1], col[2], 255);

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
  const [cr, cg, cb] = palette.rippleCrest;
  const [tr, tg, tb] = palette.rippleTrough;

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
        if (Math.abs(delta) <= 0.85) {
          blendPixel(buf, row + x, cr, cg, cb, crestAlpha);
        } else if (delta < -0.85 && delta > -2.3) {
          blendPixel(buf, row + x, tr, tg, tb, troughAlpha);
        }
      }
    }
  }
}

export const KoiPondBackground: React.FC<KoiPondBackgroundProps> = React.memo(
  ({ colorMode, controllerRef }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const colorModeRef = useRef<'dark' | 'light'>(colorMode);
    const rebakeRef = useRef<(() => void) | null>(null);

    useEffect(() => {
      colorModeRef.current = colorMode;
      rebakeRef.current?.();
    }, [colorMode]);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      const causticLUT = getCausticLUT();
      let bufW = 0;
      let bufH = 0;
      let imageData: ImageData | null = null;
      let pixels: Uint32Array | null = null;
      let baseBuffer: Uint32Array | null = null;
      let beamMask: Uint8Array | null = null;

      let koiList: KoiFish[] = [];
      let minnows: Minnow[] = [];
      let pads: LilyPad[] = [];
      let duckweed: DuckweedDot[] = [];
      const ripples: WaterRipple[] = [];

      let currentTimeOfDay: TimeOfDayPeriod = getTimeOfDayPeriod();
      let cachedColorMode: 'dark' | 'light' = colorModeRef.current;
      let cachedPalette: PondPalette = resolvePondPalette(cachedColorMode, currentTimeOfDay);

      const getPalette = (): PondPalette => {
        if (cachedColorMode !== colorModeRef.current) {
          cachedColorMode = colorModeRef.current;
          cachedPalette = resolvePondPalette(cachedColorMode, currentTimeOfDay);
        }
        return cachedPalette;
      };

      const resize = (force = false) => {
        const rect = canvas.getBoundingClientRect();
        const cssW = Math.max(1, Math.round(rect.width || window.innerWidth));
        const cssH = Math.max(1, Math.round(rect.height || window.innerHeight));
        const pixelSize = cssW < 640 ? 2.8 : cssW < 1280 ? 3.4 : 3.8;
        const nextW = Math.max(140, Math.min(480, Math.round(cssW / pixelSize)));
        const nextH = Math.max(140, Math.min(360, Math.round(cssH / pixelSize)));

        const prevW = bufW;
        const prevH = bufH;
        const sizeChanged = nextW !== bufW || nextH !== bufH;

        if (sizeChanged) {
          bufW = nextW;
          bufH = nextH;
          canvas.width = bufW;
          canvas.height = bufH;
          imageData = ctx.createImageData(bufW, bufH);
          pixels = new Uint32Array(imageData.data.buffer);
        }

        if (force || sizeChanged) {
          const baked = bakePondFloor(bufW, bufH, getPalette());
          baseBuffer = baked.baseBuffer;
          beamMask = baked.beamMask;

          const isPortrait = cssH > cssW;
          const flora = createEdgeFlora(isPortrait);
          pads = flora.pads;
          duckweed = flora.duckweed;
        }

        if (force || koiList.length === 0) {
          koiList = createKoiList(bufW, bufH);
          minnows = createMinnows(bufW, bufH);
        } else if (sizeChanged && prevW > 0 && prevH > 0) {
          const sx = bufW / prevW;
          const sy = bufH / prevH;
          for (const fish of koiList) {
            for (let s = 0; s < SPINE_COUNT; s++) {
              fish.spineX[s] *= sx;
              fish.spineY[s] *= sy;
            }
          }
          for (const m of minnows) {
            m.x *= sx;
            m.y *= sy;
          }
        }
      };

      const renderFrame = (timeSec: number) => {
        if (!imageData || !pixels || !baseBuffer || !beamMask) return;
        const palette = getPalette();

        // 1. Copy pre-baked pond floor & blend 2 drifting Voronoi caustic layers
        pixels.set(baseBuffer);
        const ox1 = Math.floor(timeSec * 6.2) & CAUSTIC_MASK;
        const oy1 = Math.floor(timeSec * 3.8) & CAUSTIC_MASK;
        const ox2 = Math.floor(-timeSec * 4.4 + 64) & CAUSTIC_MASK;
        const oy2 = Math.floor(timeSec * 4.8 + 32) & CAUSTIC_MASK;
        const [cr, cg, cb] = palette.caustic;
        const baseA = palette.causticAlphaBase;
        const beamRange = palette.causticAlphaBeam - baseA;

        for (let y = 0; y < bufH; y++) {
          const rowOff = y * bufW;
          const cy1 = ((y + oy1) & CAUSTIC_MASK) * CAUSTIC_SIZE;
          const cy2 = ((((y * 3) >> 2) + oy2) & CAUSTIC_MASK) * CAUSTIC_SIZE;
          for (let x = 0; x < bufW; x++) {
            const c1 = causticLUT[cy1 + ((x + ox1) & CAUSTIC_MASK)];
            const c2 = causticLUT[cy2 + ((((x * 3) >> 2) + ox2) & CAUSTIC_MASK)];
            const combined = c1 + (c2 >> 1);
            if (combined > 32) {
              const idx = rowOff + x;
              const maxAlpha = baseA + ((beamMask[idx] * beamRange) >> 8);
              const alpha = (Math.min(255, combined) * maxAlpha) >> 8;
              if (alpha > 4) {
                blendPixel(pixels, idx, cr, cg, cb, alpha);
              }
            }
          }
        }

        // 2. Bed shadows for koi and floating lily pads
        for (let i = 0; i < koiList.length; i++) {
          drawKoiShadow(pixels, bufW, bufH, koiList[i], palette);
        }
        for (let i = 0; i < pads.length; i++) {
          const pad = pads[i];
          const px = pad.nx * bufW + Math.sin(timeSec * 0.7 + pad.bobPhase) * 0.4;
          const py = pad.ny * bufH + Math.cos(timeSec * 0.6 + pad.bobPhase) * 0.4;
          drawPadShadow(pixels, bufW, bufH, px, py, pad.radius, pad.notchAngle, palette);
        }

        // 3. Schooling tiny minnows
        drawMinnows(pixels, bufW, bufH, minnows, palette);

        // 4. Articulated pixel-art Koi (sorted deepest -> shallowest)
        const sortedKoi = [...koiList].sort((a, b) => b.depth - a.depth);
        for (let i = 0; i < sortedKoi.length; i++) {
          drawKoiFish(pixels, bufW, bufH, sortedKoi[i], palette);
        }

        // 5. Expanding concentric water ripples
        if (ripples.length > 0) {
          drawRipples(pixels, bufW, bufH, ripples, palette);
        }

        // 6. Duckweed & floating lily pads + lotus blossoms (above swimming fish!)
        for (let i = 0; i < duckweed.length; i++) {
          const d = duckweed[i];
          const dx = Math.round(d.nx * bufW + Math.sin(timeSec * 0.55 + d.phase) * 0.5);
          const dy = Math.round(d.ny * bufH + Math.cos(timeSec * 0.5 + d.phase) * 0.5);
          const dc = palette.duckweed[d.shadeIdx];
          const packed = packRGBA(dc[0], dc[1], dc[2], 255);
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
          drawLilyPad(pixels, bufW, bufH, px, py, pad, palette);
        }

        ctx.putImageData(imageData, 0, 0);
      };

      const updateSimulation = (dt: number, timeSec: number, motionScale: number) => {
        const margin = 24;
        const stepDt = dt * motionScale;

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

          if (fish.scatterTimer > 0) fish.scatterTimer = Math.max(0, fish.scatterTimer - dt);
          if (fish.attractTimer > 0) fish.attractTimer = Math.max(0, fish.attractTimer - dt);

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
              desiredTurn = Math.max(-2.6 * stepDt, Math.min(2.6 * stepDt, diff * 2.4 * stepDt));
            }
          }

          // Smooth boundary steering (keeps koi gracefully arcing inside the pond)
          if (hx < margin || hx > bufW - margin || hy < margin || hy > bufH - margin) {
            const centerAngle = Math.atan2(bufH * 0.5 - hy, bufW * 0.5 - hx);
            const diff = angleDiff(centerAngle, fish.heading);
            desiredTurn += Math.max(-2.8 * stepDt, Math.min(2.8 * stepDt, diff * 3.0 * stepDt));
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
            fish.spineX[s] = px + (dx / dist) * segLen;
            fish.spineY[s] = py + (dy / dist) * segLen;
          }

          // Occasional subtle mouth ripple from shallow koi
          fish.mouthRippleCooldown -= dt;
          if (fish.mouthRippleCooldown <= 0 && fish.depth < 0.25 && ripples.length < 10) {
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

        // Update schooling minnows near left/right pond edges
        const schoolAnchors = [
          {
            x: bufW * (0.14 + Math.sin(timeSec * 0.32) * 0.07),
            y: bufH * (0.56 + Math.cos(timeSec * 0.26) * 0.18),
          },
          {
            x: bufW * (0.86 + Math.cos(timeSec * 0.28) * 0.07),
            y: bufH * (0.38 + Math.sin(timeSec * 0.24) * 0.18),
          },
        ];
        for (let i = 0; i < minnows.length; i++) {
          const m = minnows[i];
          const anchor = schoolAnchors[m.schoolId];
          const toAnchorX = anchor.x - m.x;
          const toAnchorY = anchor.y - m.y;

          let sepX = 0;
          let sepY = 0;
          let alignX = 0;
          let alignY = 0;
          let count = 0;
          for (let j = 0; j < minnows.length; j++) {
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

          m.vx += (toAnchorX * 0.8 + sepX * 18 + (count > 0 ? alignX / count - m.vx : 0) * 0.5) * stepDt;
          m.vy += (toAnchorY * 0.8 + sepY * 18 + (count > 0 ? alignY / count - m.vy : 0) * 0.5) * stepDt;
          m.vx += Math.sin(timeSec * 2.4 + m.phase) * 5.5 * stepDt;
          m.vy += Math.cos(timeSec * 2.1 + m.phase) * 5.5 * stepDt;

          const spd = Math.hypot(m.vx, m.vy) || 1;
          const clamped = Math.max(14, Math.min(26, spd));
          m.vx = (m.vx / spd) * clamped;
          m.vy = (m.vy / spd) * clamped;
          m.x = Math.max(4, Math.min(bufW - 4, m.x + m.vx * stepDt));
          m.y = Math.max(4, Math.min(bufH - 4, m.y + m.vy * stepDt));
        }

        // Update expanding ripples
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
      };

      const toBufferCoords = (clientX: number, clientY: number): { x: number; y: number } | null => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return null;
        return {
          x: ((clientX - rect.left) / rect.width) * bufW,
          y: ((clientY - rect.top) / rect.height) * bufH,
        };
      };

      const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      let isReducedMotion = reducedMotionQuery.matches;
      let isPageHidden = document.hidden;

      controllerRef.current = {
        spawnClickRipple: (clientX, clientY) => {
          const pt = toBufferCoords(clientX, clientY);
          if (!pt) return;
          if (ripples.length > 14) ripples.shift();

          ripples.push({
            x: pt.x,
            y: pt.y,
            radius: 2,
            maxRadius: Math.min(bufW, bufH) * 0.24,
            speed: 36,
            strength: 1,
            delay: 0,
          });
          ripples.push({
            x: pt.x,
            y: pt.y,
            radius: 2,
            maxRadius: Math.min(bufW, bufH) * 0.17,
            speed: 30,
            strength: 0.72,
            delay: 0.16,
          });

          // Gently attract up to 4 nearest koi toward the ripple
          const candidates = koiList
            .map((fish) => ({
              fish,
              dist: Math.hypot(fish.spineX[0] - pt.x, fish.spineY[0] - pt.y),
            }))
            .filter((item) => item.dist < Math.max(bufW, bufH) * 0.55)
            .sort((a, b) => a.dist - b.dist)
            .slice(0, 4);

          for (const { fish } of candidates) {
            fish.attractX = pt.x;
            fish.attractY = pt.y;
            fish.attractTimer = 3.8;
            fish.scatterTimer = 0;
          }
        },
        triggerBoardEvent: (type, boardRect) => {
          const canvasRect = canvas.getBoundingClientRect();
          if (canvasRect.width <= 0 || canvasRect.height <= 0) return;

          const cx = boardRect
            ? ((boardRect.left + boardRect.width * 0.5 - canvasRect.left) / canvasRect.width) * bufW
            : bufW * 0.5;
          const cy = boardRect
            ? ((boardRect.top + boardRect.height * 0.5 - canvasRect.top) / canvasRect.height) * bufH
            : bufH * 0.5;

          const boardHalfPx = boardRect
            ? ((Math.min(boardRect.width, boardRect.height) * 0.44) / canvasRect.width) * bufW
            : Math.min(bufW, bufH) * 0.25;

          if (ripples.length > 12) ripples.splice(0, 2);

          if (type === 'check') {
            ripples.push({
              x: cx,
              y: cy,
              radius: Math.max(8, boardHalfPx * 0.88),
              maxRadius: boardHalfPx + Math.min(bufW, bufH) * 0.34,
              speed: 44,
              strength: 1,
              delay: 0,
            });
            ripples.push({
              x: cx,
              y: cy,
              radius: Math.max(8, boardHalfPx * 0.82),
              maxRadius: boardHalfPx + Math.min(bufW, bufH) * 0.25,
              speed: 38,
              strength: 0.78,
              delay: 0.14,
            });

            if (!isReducedMotion) {
              // Gently scatter nearby koi outward from behind the board
              for (const fish of koiList) {
                const dx = fish.spineX[0] - cx;
                const dy = fish.spineY[0] - cy;
                const dist = Math.hypot(dx, dy);
                if (dist < Math.max(bufW, bufH) * 0.65) {
                  const away = Math.atan2(dy || 1, dx || 1);
                  fish.heading = away + Math.sin(fish.turnNoiseOffset) * 0.35;
                  fish.scatterTimer = 1.6;
                  fish.attractTimer = 0;
                }
              }
            }
          } else {
            ripples.push({
              x: cx,
              y: cy,
              radius: Math.max(8, boardHalfPx * 0.9),
              maxRadius: boardHalfPx + Math.min(bufW, bufH) * 0.22,
              speed: 34,
              strength: 0.72,
              delay: 0,
            });

            if (!isReducedMotion) {
              // Mild nudge to the closest 2 koi
              const nearest = koiList
                .map((fish) => ({
                  fish,
                  dist: Math.hypot(fish.spineX[0] - cx, fish.spineY[0] - cy),
                }))
                .sort((a, b) => a.dist - b.dist)
                .slice(0, 2);

              for (const { fish } of nearest) {
                const away = Math.atan2(fish.spineY[0] - cy || 1, fish.spineX[0] - cx || 1);
                fish.heading = fish.heading + angleDiff(away, fish.heading) * 0.35;
                fish.scatterTimer = 0.75;
              }
            }
          }
        },
      };

      resize(true);

      let rafId: number | null = null;
      let lastFrameTime = 0;
      let simTime = 0;
      const frameIntervalMs = 33; // Cap around ~30fps to cut main-thread CPU load while keeping pixel-art smooth

      const stopLoop = () => {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      };

      const tick = (now: number) => {
        if (isPageHidden) {
          rafId = null;
          return;
        }
        rafId = requestAnimationFrame(tick);

        if (lastFrameTime === 0) {
          lastFrameTime = now - frameIntervalMs;
        }
        if (now < lastFrameTime) {
          lastFrameTime = now;
        }
        const elapsedMs = now - lastFrameTime;
        if (elapsedMs < frameIntervalMs) return;

        const dt = Math.min(0.05, Math.max(0.008, elapsedMs / 1000));
        lastFrameTime = now;
        const motionScale = isReducedMotion ? 0.55 : 1;
        simTime += dt * motionScale;

        updateSimulation(dt, simTime, motionScale);
        renderFrame(simTime);
      };

      const startLoop = () => {
        stopLoop();
        if (!isPageHidden) {
          lastFrameTime = 0;
          rafId = requestAnimationFrame(tick);
        }
      };

      rebakeRef.current = () => {
        if (bufW <= 0 || bufH <= 0) return;
        cachedColorMode = colorModeRef.current;
        cachedPalette = resolvePondPalette(cachedColorMode, currentTimeOfDay);
        const baked = bakePondFloor(bufW, bufH, cachedPalette);
        baseBuffer = baked.baseBuffer;
        beamMask = baked.beamMask;
        renderFrame(simTime);
      };

      const syncTimeOfDay = () => {
        const nextPeriod = getTimeOfDayPeriod();
        if (nextPeriod !== currentTimeOfDay) {
          currentTimeOfDay = nextPeriod;
          rebakeRef.current?.();
        }
      };

      const timeOfDayInterval = window.setInterval(syncTimeOfDay, 60_000);

      const handleVisibility = () => {
        isPageHidden = document.hidden;
        if (!isPageHidden) {
          syncTimeOfDay();
        }
        startLoop();
      };

      const handleReducedMotion = (e: MediaQueryListEvent) => {
        isReducedMotion = e.matches;
      };

      const ro = new ResizeObserver(() => {
        resize(false);
        renderFrame(simTime);
      });
      ro.observe(canvas);

      document.addEventListener('visibilitychange', handleVisibility);
      reducedMotionQuery.addEventListener('change', handleReducedMotion);

      // Render first frame immediately so there is no blank flash
      renderFrame(0);
      startLoop();

      return () => {
        stopLoop();
        window.clearInterval(timeOfDayInterval);
        ro.disconnect();
        document.removeEventListener('visibilitychange', handleVisibility);
        reducedMotionQuery.removeEventListener('change', handleReducedMotion);
        controllerRef.current = null;
        rebakeRef.current = null;
      };
    }, [controllerRef]);

    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-clip"
      >
        <div className="sticky top-0 h-[100dvh] w-full">
          <canvas
            ref={canvasRef}
            className="block h-full w-full"
            style={{
              imageRendering: 'pixelated',
            }}
          />
        </div>
      </div>
    );
  }
);

KoiPondBackground.displayName = 'KoiPondBackground';
