import { LyricCardConfig } from '../types';
import { getBestTextColor, hexToRgb } from './colorExtractor';

export interface RenderImages {
  bgImage: HTMLImageElement | null;
  coverImage: HTMLImageElement | null;
}

interface WrappedLine {
  text: string;
  sourceIndex: number;
  isBlank: boolean;
}

const MULTILINGUAL_FONT_STACK =
  '"Noto Sans Devanagari", "Noto Sans Arabic", "Noto Sans JP", "Noto Sans KR", "Noto Sans SC", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

const RTL_CHAR_RE = /[\u0591-\u07FF\u200F\u202B\u202E\uFB1D-\uFDFD\uFE70-\uFEFC]/;
const CJK_CHAR_RE = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF]/;
const NO_LINE_START_PUNCT_RE = /^[。、，．！？；：」』】）〉》,.!?;:\])]/;

function buildFontString(weight: number, sizePx: number, fontFamily: string): string {
  return `${weight} ${sizePx}px "${fontFamily}", ${MULTILINGUAL_FONT_STACK}`;
}

export function isRtlText(text: string): boolean {
  return RTL_CHAR_RE.test(text);
}

/**
 * Tokenizes a line so space-delimited languages (English, Hindi, Spanish, Arabic, etc.)
 * wrap by words while CJK scripts (Japanese, Chinese, Korean) wrap cleanly by character
 * without leaving closing punctuation orphaned at the start of a new line.
 */
function tokenizeLineForWrap(line: string): string[] {
  const tokens: string[] = [];
  let buffer = '';

  const flushBuffer = () => {
    if (buffer) {
      tokens.push(buffer);
      buffer = '';
    }
  };

  for (const ch of Array.from(line)) {
    if (/\s/.test(ch)) {
      flushBuffer();
      if (tokens.length > 0 && tokens[tokens.length - 1] !== ' ') {
        tokens.push(' ');
      }
    } else if (CJK_CHAR_RE.test(ch)) {
      flushBuffer();
      tokens.push(ch);
    } else if (NO_LINE_START_PUNCT_RE.test(ch) && !buffer && tokens.length > 0 && tokens[tokens.length - 1] !== ' ') {
      tokens[tokens.length - 1] += ch;
    } else {
      buffer += ch;
    }
  }
  flushBuffer();
  return tokens;
}

// Cached noise tile for fast 60fps grain overlay
let cachedNoiseCanvas: HTMLCanvasElement | null = null;
function getNoiseCanvas(): HTMLCanvasElement {
  if (cachedNoiseCanvas) return cachedNoiseCanvas;
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (ctx) {
    const imgData = ctx.createImageData(c.width, c.height);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.floor(Math.random() * 255);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
  }
  cachedNoiseCanvas = c;
  return c;
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  zoom = 1,
  offsetXPercent = 0,
  offsetYPercent = 0
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const baseScale = Math.max(dw / iw, dh / ih);
  const scale = baseScale * zoom;
  const sw = iw * scale;
  const sh = ih * scale;

  const extraX = Math.max(0, sw - dw);
  const extraY = Math.max(0, sh - dh);

  const ox = dx + (dw - sw) / 2 - (offsetXPercent / 100) * extraX;
  const oy = dy + (dh - sh) / 2 - (offsetYPercent / 100) * extraY;

  ctx.drawImage(img, ox, oy, sw, sh);
}

function drawAmbientFallbackBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  gradientColors: [string, string, string]
) {
  const [c1, c2, c3] = gradientColors;
  const linear = ctx.createLinearGradient(0, 0, w, h);
  linear.addColorStop(0, c1);
  linear.addColorStop(0.55, c2);
  linear.addColorStop(1, c3);
  ctx.fillStyle = linear;
  ctx.fillRect(0, 0, w, h);

  // Soft studio orbs for depth
  const orb1 = ctx.createRadialGradient(w * 0.2, h * 0.18, 0, w * 0.2, h * 0.18, Math.max(w, h) * 0.72);
  orb1.addColorStop(0, rgba(c3, 0.42));
  orb1.addColorStop(1, rgba(c3, 0));
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, w, h);

  const orb2 = ctx.createRadialGradient(w * 0.84, h * 0.82, 0, w * 0.84, h * 0.82, Math.max(w, h) * 0.68);
  orb2.addColorStop(0, rgba(c1, 0.55));
  orb2.addColorStop(1, rgba(c1, 0));
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, w, h);
}

function drawBackgroundScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  config: LyricCardConfig,
  bgImage: HTMLImageElement | null,
  extraBlur = 0
) {
  const minDim = Math.min(w, h);
  const blurPx = ((config.bgBlur + extraBlur) / 1080) * minDim;

  ctx.save();
  if (bgImage) {
    // Expand slightly when blurred to avoid soft transparent edges
    const blurBleedZoom = blurPx > 0 ? 1 + (blurPx * 2.8) / minDim : 1;
    if (blurPx > 0.2) {
      ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
    }
    drawCoverImage(
      ctx,
      bgImage,
      0,
      0,
      w,
      h,
      config.bgZoom * blurBleedZoom,
      config.bgOffsetX,
      config.bgOffsetY
    );
    ctx.filter = 'none';
  } else {
    if (blurPx > 0.2) {
      ctx.filter = `blur(${(blurPx * 0.6).toFixed(1)}px)`;
    }
    drawAmbientFallbackBackground(ctx, w, h, config.bgFallbackGradient);
    ctx.filter = 'none';
  }
  ctx.restore();
}

function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
) {
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }
  const ellipsis = '…';
  let truncated = text;
  while (truncated.length > 0 && ctx.measureText(truncated + ellipsis).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  ctx.fillText(truncated.trimEnd() + ellipsis, x, y);
}

function wrapLyrics(
  ctx: CanvasRenderingContext2D,
  lyrics: string,
  maxWidth: number
): WrappedLine[] {
  const rawLines = lyrics.replace(/\r\n/g, '\n').split('\n');
  const wrapped: WrappedLine[] = [];

  rawLines.forEach((rawLine, sourceIndex) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      wrapped.push({ text: '', sourceIndex, isBlank: true });
      return;
    }

    const tokens = tokenizeLineForWrap(trimmed);
    let current = '';

    for (const token of tokens) {
      if (token === ' ') {
        if (current) current += ' ';
        continue;
      }

      const candidate = current + token;
      if (ctx.measureText(candidate.trimEnd()).width <= maxWidth) {
        current = candidate;
      } else {
        if (current.trim()) {
          wrapped.push({ text: current.trimEnd(), sourceIndex, isBlank: false });
          current = token;
        } else {
          // Single very long token — break cleanly by Unicode code point
          let chunk = '';
          for (const ch of Array.from(token)) {
            if (ctx.measureText(chunk + ch).width <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) wrapped.push({ text: chunk, sourceIndex, isBlank: false });
              chunk = ch;
            }
          }
          current = chunk;
        }
      }
    }

    if (current.trim()) {
      wrapped.push({ text: current.trimEnd(), sourceIndex, isBlank: false });
    }
  });

  // Remove trailing blank lines
  while (wrapped.length > 1 && wrapped[wrapped.length - 1].isBlank) {
    wrapped.pop();
  }

  return wrapped;
}

function measureWrappedHeight(
  lines: WrappedLine[],
  fontSize: number,
  lineHeightRatio: number
): number {
  const lineStep = fontSize * lineHeightRatio;
  const blankStep = fontSize * (lineHeightRatio * 0.55);
  let total = 0;
  lines.forEach((line, idx) => {
    if (idx === lines.length - 1) {
      total += line.isBlank ? 0 : fontSize * 1.05;
    } else {
      total += line.isBlank ? blankStep : lineStep;
    }
  });
  return total;
}

function fitLyricsLayout(
  ctx: CanvasRenderingContext2D,
  lyrics: string,
  fontFamily: string,
  fontWeight: number,
  maxWidth: number,
  maxHeight: number,
  idealFontSize: number,
  minFontSize: number,
  lineHeightRatio: number
): { fontSize: number; lines: WrappedLine[]; totalHeight: number } {
  let fontSize = idealFontSize;
  let lines: WrappedLine[] = [];
  let totalHeight = 0;

  while (fontSize >= minFontSize) {
    ctx.font = buildFontString(fontWeight, fontSize, fontFamily);
    lines = wrapLyrics(ctx, lyrics, maxWidth);
    totalHeight = measureWrappedHeight(lines, fontSize, lineHeightRatio);
    if (totalHeight <= maxHeight) {
      return { fontSize, lines, totalHeight };
    }
    fontSize -= Math.max(1.5, fontSize * 0.045);
  }

  ctx.font = buildFontString(fontWeight, minFontSize, fontFamily);
  lines = wrapLyrics(ctx, lyrics, maxWidth);
  totalHeight = measureWrappedHeight(lines, minFontSize, lineHeightRatio);
  return { fontSize: minFontSize, lines, totalHeight };
}

function drawAlbumThumbnail(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  radius: number,
  coverImg: HTMLImageElement | null,
  fallbackColor1: string,
  fallbackColor2: string
) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = size * 0.25;
  ctx.shadowOffsetY = size * 0.08;
  roundedRectPath(ctx, x, y, size, size, radius);
  ctx.fillStyle = fallbackColor1;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundedRectPath(ctx, x, y, size, size, radius);
  ctx.clip();

  if (coverImg) {
    drawCoverImage(ctx, coverImg, x, y, size, size, 1, 0, 0);
  } else {
    const grad = ctx.createLinearGradient(x, y, x + size, y + size);
    grad.addColorStop(0, fallbackColor1);
    grad.addColorStop(1, fallbackColor2);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, size, size);

    // Subtle music note / vinyl emblem
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(1.5, size * 0.04);
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size * 0.3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.arc(x + size * 0.44, y + size * 0.6, size * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + size * 0.5, y + size * 0.32, size * 0.06, size * 0.28);
    ctx.beginPath();
    ctx.moveTo(x + size * 0.5, y + size * 0.32);
    ctx.quadraticCurveTo(x + size * 0.66, y + size * 0.34, x + size * 0.68, y + size * 0.44);
    ctx.lineTo(x + size * 0.56, y + size * 0.41);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Crisp subtle edge
  ctx.save();
  roundedRectPath(ctx, x, y, size, size, radius);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = Math.max(1, size * 0.018);
  ctx.stroke();
  ctx.restore();
}

function drawSpotifyWaveIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  textColor: string
) {
  ctx.save();
  // Circle fill
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = rgba(textColor, 0.92);
  ctx.fill();

  // 3 acoustic sound wave arcs cut in contrast color
  const waveColor = getBestTextColor(textColor);
  ctx.strokeStyle = waveColor;
  ctx.lineCap = 'round';

  const arcs = [
    { yOff: -r * 0.22, span: r * 0.58, curve: -r * 0.18, lw: r * 0.17 },
    { yOff: r * 0.05, span: r * 0.48, curve: -r * 0.14, lw: r * 0.14 },
    { yOff: r * 0.29, span: r * 0.36, curve: -r * 0.1, lw: r * 0.12 },
  ];

  for (const a of arcs) {
    ctx.lineWidth = a.lw;
    ctx.beginPath();
    ctx.moveTo(cx - a.span, cy + a.yOff);
    ctx.quadraticCurveTo(cx, cy + a.yOff + a.curve, cx + a.span, cy + a.yOff + r * 0.04);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  footerHeight: number,
  config: LyricCardConfig,
  textColor: string
) {
  if (config.footerStyle === 'none') return;

  ctx.save();
  const centerY = y + footerHeight / 2;

  if (config.footerStyle === 'spotify-wave') {
    const iconRadius = footerHeight * 0.42;
    const labelFontSize = footerHeight * 0.56;
    ctx.font = buildFontString(700, labelFontSize, config.fontFamily);
    const labelText = 'Lyrics';
    const gap = iconRadius * 0.72;
    const labelW = ctx.measureText(labelText).width;
    const totalW = iconRadius * 2 + gap + labelW;

    const startX =
      config.textAlign === 'center'
        ? x + (width - totalW) / 2
        : config.textAlign === 'right'
        ? x + width - totalW
        : x;

    drawSpotifyWaveIcon(ctx, startX + iconRadius, centerY, iconRadius, textColor);

    ctx.fillStyle = rgba(textColor, 0.88);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(labelText, startX + iconRadius * 2 + gap, centerY + labelFontSize * 0.03);

    // Subtle equalizer bars on opposite side when not centered
    if (config.textAlign !== 'center') {
      const bars = [0.42, 0.88, 0.62, 1.0, 0.5];
      const barW = Math.max(2.5, footerHeight * 0.11);
      const barGap = barW * 1.1;
      const eqW = bars.length * barW + (bars.length - 1) * barGap;
      const eqStartX = config.textAlign === 'right' ? x : x + width - eqW;
      ctx.fillStyle = rgba(textColor, 0.48);
      bars.forEach((hFactor, i) => {
        const bh = footerHeight * 0.64 * hFactor;
        const bx = eqStartX + i * (barW + barGap);
        roundedRectPath(ctx, bx, centerY - bh / 2, barW, bh, barW / 2);
        ctx.fill();
      });
    }
  } else if (config.footerStyle === 'player-bar') {
    const trackH = Math.max(4, footerHeight * 0.16);
    const barY = y + footerHeight * 0.25;
    roundedRectPath(ctx, x, barY, width, trackH, trackH / 2);
    ctx.fillStyle = rgba(textColor, 0.22);
    ctx.fill();

    const progress = 0.38;
    roundedRectPath(ctx, x, barY, width * progress, trackH, trackH / 2);
    ctx.fillStyle = rgba(textColor, 0.92);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x + width * progress, barY + trackH / 2, trackH * 1.4, 0, Math.PI * 2);
    ctx.fillStyle = textColor;
    ctx.fill();

    const tsFont = footerHeight * 0.38;
    ctx.font = buildFontString(600, tsFont, config.fontFamily);
    ctx.fillStyle = rgba(textColor, 0.62);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('01:24', x, barY + trackH * 2.4);
    ctx.textAlign = 'right';
    ctx.fillText('03:42', x + width, barY + trackH * 2.4);
  } else if (config.footerStyle === 'handle') {
    const handle = config.customHandle.trim() || '@lyriccard';
    const fontSize = footerHeight * 0.52;
    ctx.font = buildFontString(600, fontSize, config.fontFamily);
    ctx.fillStyle = rgba(textColor, 0.72);
    ctx.textBaseline = 'middle';
    ctx.textAlign = config.textAlign;
    const drawX =
      config.textAlign === 'center'
        ? x + width / 2
        : config.textAlign === 'right'
        ? x + width
        : x;
    ctx.fillText(`♪  ${handle}`, drawX, centerY);
  }

  ctx.restore();
}

function drawLyricsBlock(
  ctx: CanvasRenderingContext2D,
  lines: WrappedLine[],
  fontSize: number,
  lineHeightRatio: number,
  fontFamily: string,
  fontWeight: number,
  x: number,
  y: number,
  width: number,
  config: LyricCardConfig,
  textColor: string,
  addTextShadow: boolean
) {
  ctx.save();
  ctx.font = buildFontString(fontWeight, fontSize, fontFamily);
  ctx.textBaseline = 'top';

  const lineStep = fontSize * lineHeightRatio;
  const blankStep = fontSize * (lineHeightRatio * 0.55);
  const highlightSet = new Set(config.highlightedLines);
  const hasAnyHighlighted = config.highlightMode && highlightSet.size > 0;

  let cursorY = y;

  for (const line of lines) {
    if (line.isBlank) {
      cursorY += blankStep;
      continue;
    }

    const lineRtl = isRtlText(line.text);
    ctx.direction = lineRtl ? 'rtl' : 'ltr';
    ctx.textAlign = config.textAlign;
    const drawX =
      config.textAlign === 'center'
        ? x + width / 2
        : config.textAlign === 'right'
        ? x + width
        : x;

    const isHighlighted = !hasAnyHighlighted || highlightSet.has(line.sourceIndex);
    const opacity = isHighlighted ? 0.98 : 0.38;

    ctx.fillStyle = rgba(textColor, opacity);
    if (addTextShadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = fontSize * 0.35;
      ctx.shadowOffsetY = fontSize * 0.06;
    } else if (isHighlighted && hasAnyHighlighted) {
      ctx.shadowColor = rgba(textColor, 0.22);
      ctx.shadowBlur = fontSize * 0.3;
      ctx.shadowOffsetY = 0;
    } else {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
    }

    ctx.fillText(line.text, drawX, cursorY);
    cursorY += lineStep;
  }

  ctx.restore();
}

/**
 * Main WYSIWYG high-resolution Canvas 2D renderer.
 */
export function renderLyricCard(
  canvas: HTMLCanvasElement,
  config: LyricCardConfig,
  images: RenderImages,
  pixelScale = 1
) {
  const w = Math.max(200, Math.round(config.width));
  const h = Math.max(200, Math.round(config.height));

  canvas.width = Math.round(w * pixelScale);
  canvas.height = Math.round(h * pixelScale);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(pixelScale, pixelScale);

  const minDim = Math.min(w, h);
  const aspect = w / h;

  // 1. Draw Background Scene
  drawBackgroundScene(ctx, w, h, config, images.bgImage, 0);

  // 2. Dim overlay
  if (config.bgDim > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${config.bgDim})`;
    ctx.fillRect(0, 0, w, h);
  }

  // 3. Vignette overlay
  if (config.bgVignette > 0) {
    const vig = ctx.createRadialGradient(
      w / 2,
      h / 2,
      minDim * 0.22,
      w / 2,
      h / 2,
      Math.hypot(w, h) * 0.56
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, `rgba(0, 0, 0, ${config.bgVignette})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  // Determine effective text color
  const effectiveTextColor = config.autoTextColor
    ? config.layoutMode === 'full-bleed'
      ? '#ffffff'
      : config.cardSurface === 'glass'
      ? '#ffffff'
      : getBestTextColor(config.cardColor)
    : config.textColor;

  const activeCover = images.coverImage || images.bgImage;
  const fontWeight = config.fontFamily === 'Playfair Display' ? 700 : 800;
  const lyricsText = config.lyrics.trim() || 'Paste your favorite song lyrics here…';

  // 4. Layout Rendering
  if (config.layoutMode === 'full-bleed') {
    // Full-bleed Spotify Story / Immersive Lyrics Poster
    // Cinematic bottom & top scrims for readability
    const scrim = ctx.createLinearGradient(0, 0, 0, h);
    scrim.addColorStop(0, 'rgba(0,0,0,0.48)');
    scrim.addColorStop(0.28, 'rgba(0,0,0,0.16)');
    scrim.addColorStop(0.72, 'rgba(0,0,0,0.22)');
    scrim.addColorStop(1, 'rgba(0,0,0,0.62)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);

    const padX = w * (aspect > 1.2 ? 0.08 : 0.095);
    const padTop = h * (aspect < 0.75 ? 0.11 : 0.09);
    const padBottom = h * (aspect < 0.75 ? 0.10 : 0.085);
    const contentW = w - padX * 2;

    // Header
    const artSize = Math.round(minDim * (aspect > 1.3 ? 0.105 : 0.092));
    const headerH = artSize;

    if (config.showAlbumArt) {
      drawAlbumThumbnail(
        ctx,
        padX,
        padTop,
        artSize,
        artSize * 0.14,
        activeCover,
        config.cardColor,
        config.cardColorSecondary
      );
    }

    const titleX = config.showAlbumArt ? padX + artSize + artSize * 0.28 : padX;
    const titleMaxW = contentW - (config.showAlbumArt ? artSize + artSize * 0.28 : 0);
    const titleFontSize = Math.round(minDim * 0.036);
    const artistFontSize = Math.round(minDim * 0.028);

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 12;
    ctx.font = buildFontString(700, titleFontSize, config.fontFamily);
    ctx.fillStyle = rgba(effectiveTextColor, 0.96);
    drawTruncatedText(
      ctx,
      config.songTitle.trim() || 'Untitled Track',
      titleX,
      padTop + headerH * 0.34,
      titleMaxW
    );

    ctx.font = buildFontString(500, artistFontSize, config.fontFamily);
    ctx.fillStyle = rgba(effectiveTextColor, 0.72);
    drawTruncatedText(
      ctx,
      config.artistName.trim() || 'Artist Name',
      titleX,
      padTop + headerH * 0.72,
      titleMaxW
    );
    ctx.restore();

    // Footer dimensions
    const footerH = config.footerStyle === 'none' ? 0 : Math.round(minDim * 0.056);
    const footerY = h - padBottom - footerH;

    // Lyrics region (vertically centered between header and footer)
    const lyricsTop = padTop + headerH + minDim * 0.065;
    const lyricsBottom = footerY - (footerH > 0 ? minDim * 0.06 : 0);
    const availableLyricsH = Math.max(80, lyricsBottom - lyricsTop);

    const idealFont = minDim * 0.064 * config.fontSizeScale;
    const minFont = Math.max(16, minDim * 0.024);

    const fitted = fitLyricsLayout(
      ctx,
      lyricsText,
      config.fontFamily,
      fontWeight,
      contentW,
      availableLyricsH,
      idealFont,
      minFont,
      config.lineHeight
    );

    const lyricsStartY = lyricsTop + (availableLyricsH - fitted.totalHeight) / 2;
    drawLyricsBlock(
      ctx,
      fitted.lines,
      fitted.fontSize,
      config.lineHeight,
      config.fontFamily,
      fontWeight,
      padX,
      lyricsStartY,
      contentW,
      config,
      effectiveTextColor,
      true
    );

    if (footerH > 0) {
      drawFooter(ctx, padX, footerY, contentW, footerH, config, effectiveTextColor);
    }
  } else {
    // Floating Card Layouts: 'spotify-card' OR 'editorial-card'
    const isEditorial = config.layoutMode === 'editorial-card';

    // Responsive card sizing for every aspect ratio (9:16, 4:5, 1:1, 16:9, etc.)
    const maxCardW = aspect > 1.25
      ? Math.min(w * config.cardScale, h * 1.48)
      : w * config.cardScale;
    const cardW = Math.round(maxCardW);
    const innerPad = Math.round(cardW * (aspect > 1.35 ? 0.065 : 0.082));
    const innerW = cardW - innerPad * 2;
    const cardRadius = Math.round((config.cardRadius / 1080) * minDim * 1.15);

    const maxCardH = Math.round(h * (aspect < 0.72 ? 0.78 : 0.84));
    const minCardH = Math.round(Math.min(maxCardH, h * (aspect < 0.72 ? 0.40 : 0.56)));

    // Header / Editorial Hero measurements
    const artSize = Math.round(Math.min(cardW * 0.135, minDim * 0.115));
    const footerH = config.footerStyle === 'none' ? 0 : Math.round(Math.min(cardW * 0.068, minDim * 0.056));
    const editorialHeroH = isEditorial
      ? Math.round(Math.min(cardW * 0.54, maxCardH * 0.42))
      : 0;

    const headerSectionH = isEditorial
      ? editorialHeroH + innerPad * 0.75
      : artSize + innerPad * 0.85;
    const footerSectionH = footerH > 0 ? footerH + innerPad * 0.75 : 0;

    const maxLyricsH = Math.max(
      64,
      maxCardH - innerPad * 2 - headerSectionH - footerSectionH
    );

    const idealFont =
      cardW * (isEditorial ? 0.054 : 0.064) * config.fontSizeScale;
    const minFont = Math.max(15, cardW * 0.025);

    const fitted = fitLyricsLayout(
      ctx,
      lyricsText,
      config.fontFamily,
      fontWeight,
      innerW,
      maxLyricsH,
      idealFont,
      minFont,
      config.lineHeight
    );

    const naturalCardH =
      innerPad * 2 + headerSectionH + fitted.totalHeight + footerSectionH;
    const cardH = Math.round(Math.max(minCardH, Math.min(maxCardH, naturalCardH)));
    const cardX = Math.round((w - cardW) / 2);
    const cardY = Math.round((h - cardH) / 2);

    // Card drop shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
    ctx.shadowBlur = minDim * 0.075;
    ctx.shadowOffsetY = minDim * 0.028;
    roundedRectPath(ctx, cardX, cardY, cardW, cardH, cardRadius);
    ctx.fillStyle =
      config.cardSurface === 'glass'
        ? rgba(config.cardColor, Math.min(0.85, config.cardOpacity))
        : config.cardColor;
    ctx.fill();
    ctx.restore();

    // Card surface fill (clipped inside card radius)
    ctx.save();
    roundedRectPath(ctx, cardX, cardY, cardW, cardH, cardRadius);
    ctx.clip();

    if (config.cardSurface === 'glass') {
      // True frosted glass backdrop refraction
      drawBackgroundScene(ctx, w, h, config, images.bgImage, 28);

      // Tinted translucent veil
      const veil = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
      veil.addColorStop(0, rgba(config.cardColor, config.cardOpacity));
      veil.addColorStop(1, rgba(config.cardColorSecondary, Math.min(0.95, config.cardOpacity + 0.14)));
      ctx.fillStyle = veil;
      ctx.fillRect(cardX, cardY, cardW, cardH);

      // Subtle frosted specular sheen
      const sheen = ctx.createLinearGradient(cardX, cardY, cardX + cardW * 0.8, cardY + cardH * 0.6);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
      sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.03)');
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(cardX, cardY, cardW, cardH);
    } else if (config.cardSurface === 'gradient') {
      const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW * 0.75, cardY + cardH);
      grad.addColorStop(0, config.cardColor);
      grad.addColorStop(1, config.cardColorSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(cardX, cardY, cardW, cardH);

      // Subtle radial glow
      const glow = ctx.createRadialGradient(
        cardX + cardW * 0.15,
        cardY + cardH * 0.1,
        0,
        cardX + cardW * 0.15,
        cardY + cardH * 0.1,
        cardW * 0.9
      );
      glow.addColorStop(0, 'rgba(255,255,255,0.10)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cardX, cardY, cardW, cardH);
    } else {
      // Classic Spotify Solid Card
      ctx.fillStyle = config.cardColor;
      ctx.fillRect(cardX, cardY, cardW, cardH);

      const subtleDepth = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      subtleDepth.addColorStop(0, 'rgba(255,255,255,0.06)');
      subtleDepth.addColorStop(0.5, 'rgba(255,255,255,0)');
      subtleDepth.addColorStop(1, 'rgba(0,0,0,0.12)');
      ctx.fillStyle = subtleDepth;
      ctx.fillRect(cardX, cardY, cardW, cardH);
    }

    // Card inner content
    const contentX = cardX + innerPad;
    const contentTopY = cardY + innerPad;

    if (isEditorial) {
      // Framed Hero Image Window at top of card
      const heroR = Math.max(10, cardRadius * 0.55);
      ctx.save();
      roundedRectPath(ctx, contentX, contentTopY, innerW, editorialHeroH, heroR);
      ctx.clip();

      if (activeCover) {
        drawCoverImage(
          ctx,
          activeCover,
          contentX,
          contentTopY,
          innerW,
          editorialHeroH,
          1.03,
          0,
          0
        );
      } else {
        drawAmbientFallbackBackground(ctx, w, h, config.bgFallbackGradient);
      }

      // Bottom scrim inside hero for song title & artist
      const heroScrim = ctx.createLinearGradient(
        0,
        contentTopY + editorialHeroH * 0.35,
        0,
        contentTopY + editorialHeroH
      );
      heroScrim.addColorStop(0, 'rgba(0,0,0,0)');
      heroScrim.addColorStop(1, 'rgba(0,0,0,0.78)');
      ctx.fillStyle = heroScrim;
      ctx.fillRect(contentX, contentTopY, innerW, editorialHeroH);

      const badgePad = innerW * 0.045;
      const tFont = Math.round(cardW * 0.044);
      const aFont = Math.round(cardW * 0.032);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.font = buildFontString(700, tFont, config.fontFamily);
      ctx.fillStyle = 'rgba(255,255,255,0.98)';
      drawTruncatedText(
        ctx,
        config.songTitle.trim() || 'Untitled Track',
        contentX + badgePad,
        contentTopY + editorialHeroH - badgePad - aFont * 1.25,
        innerW - badgePad * 2
      );

      ctx.font = buildFontString(500, aFont, config.fontFamily);
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      drawTruncatedText(
        ctx,
        config.artistName.trim() || 'Artist Name',
        contentX + badgePad,
        contentTopY + editorialHeroH - badgePad,
        innerW - badgePad * 2
      );
      ctx.restore();
    } else {
      // Classic Spotify Card Header (Album Art + Title + Artist)
      if (config.showAlbumArt) {
        drawAlbumThumbnail(
          ctx,
          contentX,
          contentTopY,
          artSize,
          artSize * 0.14,
          activeCover,
          config.cardColorSecondary,
          config.cardColor
        );
      }

      const textStartX = config.showAlbumArt
        ? contentX + artSize + artSize * 0.28
        : contentX;
      const titleMaxW =
        innerW - (config.showAlbumArt ? artSize + artSize * 0.28 : 0);
      const titleFont = Math.round(Math.min(cardW * 0.041, minDim * 0.036));
      const artistFont = Math.round(Math.min(cardW * 0.032, minDim * 0.028));

      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = buildFontString(700, titleFont, config.fontFamily);
      ctx.fillStyle = rgba(effectiveTextColor, 0.96);
      drawTruncatedText(
        ctx,
        config.songTitle.trim() || 'Untitled Track',
        textStartX,
        contentTopY + artSize * 0.34,
        titleMaxW
      );

      ctx.font = buildFontString(500, artistFont, config.fontFamily);
      ctx.fillStyle = rgba(effectiveTextColor, 0.72);
      drawTruncatedText(
        ctx,
        config.artistName.trim() || 'Artist Name',
        textStartX,
        contentTopY + artSize * 0.72,
        titleMaxW
      );
      ctx.restore();
    }

    // Lyrics region inside card (centered vertically in remaining space)
    const lyricsAreaTop = contentTopY + headerSectionH;
    const lyricsAreaBottom = cardY + cardH - innerPad - footerSectionH;
    const lyricsAreaH = Math.max(fitted.totalHeight, lyricsAreaBottom - lyricsAreaTop);
    const lyricsDrawY = lyricsAreaTop + (lyricsAreaH - fitted.totalHeight) / 2;

    drawLyricsBlock(
      ctx,
      fitted.lines,
      fitted.fontSize,
      config.lineHeight,
      config.fontFamily,
      fontWeight,
      contentX,
      lyricsDrawY,
      innerW,
      config,
      effectiveTextColor,
      false
    );

    // Card Footer
    if (footerH > 0) {
      const footerY = cardY + cardH - innerPad - footerH;
      drawFooter(ctx, contentX, footerY, innerW, footerH, config, effectiveTextColor);
    }

    ctx.restore(); // End card clip

    // Crisp card border highlight
    ctx.save();
    roundedRectPath(ctx, cardX, cardY, cardW, cardH, cardRadius);
    ctx.strokeStyle =
      config.cardSurface === 'glass'
        ? 'rgba(255, 255, 255, 0.24)'
        : 'rgba(255, 255, 255, 0.10)';
    ctx.lineWidth = Math.max(1.25, minDim * 0.0018);
    ctx.stroke();
    ctx.restore();
  }

  // 5. Optional subtle film grain over entire composition
  if (config.bgGrain > 0.005) {
    ctx.save();
    const pattern = ctx.createPattern(getNoiseCanvas(), 'repeat');
    if (pattern) {
      ctx.globalAlpha = config.bgGrain * 0.28;
      ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  ctx.restore();
}
