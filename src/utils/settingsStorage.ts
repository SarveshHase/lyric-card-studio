import { LyricCardConfig } from '../types';
import { DEFAULT_CONFIG } from '../presets';

const STORAGE_KEY = 'lyriccard-studio:saved-defaults:v1';

/**
 * Subset of LyricCardConfig representing reusable design, typography,
 * background effects, footer, and resolution preferences (excludes
 * per-song content & large base64 images).
 */
export type SavedCardPreferences = Pick<
  LyricCardConfig,
  | 'highlightMode'
  | 'showAlbumArt'
  | 'fontFamily'
  | 'fontSizeScale'
  | 'lineHeight'
  | 'textAlign'
  | 'textColor'
  | 'autoTextColor'
  | 'bgBlur'
  | 'bgDim'
  | 'bgZoom'
  | 'bgVignette'
  | 'bgGrain'
  | 'bgFallbackGradient'
  | 'layoutMode'
  | 'cardSurface'
  | 'cardColor'
  | 'cardColorSecondary'
  | 'cardOpacity'
  | 'cardRadius'
  | 'cardScale'
  | 'footerStyle'
  | 'customHandle'
  | 'formatId'
  | 'width'
  | 'height'
>;

export interface SavedDefaultsPayload {
  version: 1;
  savedAt: string;
  card: SavedCardPreferences;
  exportFormat: 'png' | 'jpeg';
  exportScale: 1 | 2;
  jpegQuality: number;
  useCoverAsBg: boolean;
}

export function extractReusablePreferences(
  config: LyricCardConfig
): SavedCardPreferences {
  return {
    highlightMode: config.highlightMode,
    showAlbumArt: config.showAlbumArt,
    fontFamily: config.fontFamily,
    fontSizeScale: config.fontSizeScale,
    lineHeight: config.lineHeight,
    textAlign: config.textAlign,
    textColor: config.textColor,
    autoTextColor: config.autoTextColor,
    bgBlur: config.bgBlur,
    bgDim: config.bgDim,
    bgZoom: config.bgZoom,
    bgVignette: config.bgVignette,
    bgGrain: config.bgGrain,
    bgFallbackGradient: [...config.bgFallbackGradient] as [string, string, string],
    layoutMode: config.layoutMode,
    cardSurface: config.cardSurface,
    cardColor: config.cardColor,
    cardColorSecondary: config.cardColorSecondary,
    cardOpacity: config.cardOpacity,
    cardRadius: config.cardRadius,
    cardScale: config.cardScale,
    footerStyle: config.footerStyle,
    customHandle: config.customHandle,
    formatId: config.formatId,
    width: config.width,
    height: config.height,
  };
}

export function loadSavedDefaults(): SavedDefaultsPayload | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedDefaultsPayload>;
    if (!parsed || typeof parsed !== 'object' || !parsed.card) {
      return null;
    }

    return {
      version: 1,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
      card: {
        ...extractReusablePreferences(DEFAULT_CONFIG),
        ...parsed.card,
      },
      exportFormat: parsed.exportFormat === 'jpeg' ? 'jpeg' : 'png',
      exportScale: parsed.exportScale === 2 ? 2 : 1,
      jpegQuality:
        typeof parsed.jpegQuality === 'number' &&
        parsed.jpegQuality >= 0.5 &&
        parsed.jpegQuality <= 1
          ? parsed.jpegQuality
          : 0.94,
      useCoverAsBg:
        typeof parsed.useCoverAsBg === 'boolean' ? parsed.useCoverAsBg : true,
    };
  } catch {
    return null;
  }
}

export function saveDefaultsToStorage(
  config: LyricCardConfig,
  exportFormat: 'png' | 'jpeg',
  exportScale: 1 | 2,
  jpegQuality: number,
  useCoverAsBg: boolean
): SavedDefaultsPayload | null {
  const payload: SavedDefaultsPayload = {
    version: 1,
    savedAt: new Date().toISOString(),
    card: extractReusablePreferences(config),
    exportFormat,
    exportScale,
    jpegQuality,
    useCoverAsBg,
  };

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return payload;
  } catch {
    return null;
  }
}

export function clearSavedDefaults(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function buildInitialConfigFromDefaults(
  saved: SavedDefaultsPayload | null
): LyricCardConfig {
  if (!saved) return DEFAULT_CONFIG;
  return {
    ...DEFAULT_CONFIG,
    ...saved.card,
  };
}
