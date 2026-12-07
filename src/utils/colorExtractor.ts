import { ColorSwatch } from '../types';

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getBestTextColor(bgHex: string): '#ffffff' | '#121216' {
  return getRelativeLuminance(bgHex) > 0.42 ? '#121216' : '#ffffff';
}

function darkenHex(hex: string, factor = 0.58): string {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(r * factor, g * factor, b * factor);
}

function saturateAndTune(r: number, g: number, b: number): { r: number; g: number; b: number; sat: number; lum: number } {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const sat = max === 0 ? 0 : (max - min) / max;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return { r, g, b, sat, lum };
}

/**
 * Extracts up to 5 Spotify-style palette swatches from an HTMLImageElement.
 */
export function extractPaletteFromImage(img: HTMLImageElement): ColorSwatch[] {
  const canvas = document.createElement('canvas');
  const size = 48;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];

  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  interface Bucket {
    r: number;
    g: number;
    b: number;
    count: number;
  }

  const buckets = new Map<string, Bucket>();

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 180) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    // Quantize to 32-step buckets
    const qr = Math.floor(r / 32);
    const qg = Math.floor(g / 32);
    const qb = Math.floor(b / 32);
    const key = `${qr}-${qg}-${qb}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.r += r;
      existing.g += g;
      existing.b += b;
      existing.count += 1;
    } else {
      buckets.set(key, { r, g, b, count: 1 });
    }
  }

  const candidates = Array.from(buckets.values())
    .map((b) => {
      const avgR = b.r / b.count;
      const avgG = b.g / b.count;
      const avgB = b.b / b.count;
      const info = saturateAndTune(avgR, avgG, avgB);
      // Favor saturated, mid-to-deep Spotify card tones
      const score =
        b.count * (0.4 + info.sat * 1.8) * (info.lum > 0.1 && info.lum < 0.85 ? 1.3 : 0.6);
      return { ...info, count: b.count, score };
    })
    .sort((a, b) => b.score - a.score);

  const picked: typeof candidates = [];
  for (const c of candidates) {
    const isDistinct = picked.every((p) => {
      const dist = Math.hypot(p.r - c.r, p.g - c.g, p.b - c.b);
      return dist > 52;
    });
    if (isDistinct) {
      picked.push(c);
    }
    if (picked.length >= 5) break;
  }

  const labels = ['Dominant', 'Vibrant', 'Deep Tone', 'Accent', 'Muted'];
  return picked.map((p, idx) => {
    const primary = rgbToHex(p.r, p.g, p.b);
    const secondary = darkenHex(primary, 0.52);
    return {
      name: labels[idx] ?? `Color ${idx + 1}`,
      primary,
      secondary,
      text: getBestTextColor(primary),
    };
  });
}
