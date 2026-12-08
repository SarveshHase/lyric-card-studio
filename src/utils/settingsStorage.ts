import { LyricCardConfig } from '../types';
import { DEFAULT_CONFIG } from '../presets';

const LEGACY_DEFAULTS_KEY = 'lyriccard-studio:saved-defaults:v1';
const VIEWS_STORAGE_KEY = 'lyriccard-studio:saved-views:v1';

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

export interface SavedView {
  id: string;
  name: string;
  updatedAt: string;
  card: SavedCardPreferences;
  exportFormat: 'png' | 'jpeg';
  exportScale: 1 | 2;
  jpegQuality: number;
  useCoverAsBg: boolean;
}

export interface SavedViewsState {
  version: 1;
  views: SavedView[];
  defaultViewId: string | null;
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

function sanitizeView(raw: Partial<SavedView>, fallbackIndex: number): SavedView | null {
  if (!raw || typeof raw !== 'object' || !raw.card) return null;
  const basePrefs = extractReusablePreferences(DEFAULT_CONFIG);
  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id
        : `view-${Date.now()}-${fallbackIndex}`,
    name:
      typeof raw.name === 'string' && raw.name.trim()
        ? raw.name.trim()
        : `Saved View ${fallbackIndex + 1}`,
    updatedAt:
      typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    card: {
      ...basePrefs,
      ...raw.card,
    },
    exportFormat: raw.exportFormat === 'jpeg' ? 'jpeg' : 'png',
    exportScale: raw.exportScale === 2 ? 2 : 1,
    jpegQuality:
      typeof raw.jpegQuality === 'number' &&
      raw.jpegQuality >= 0.5 &&
      raw.jpegQuality <= 1
        ? raw.jpegQuality
        : 0.94,
    useCoverAsBg:
      typeof raw.useCoverAsBg === 'boolean' ? raw.useCoverAsBg : true,
  };
}

export function generateViewId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `view-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createSavedView(
  name: string,
  config: LyricCardConfig,
  exportFormat: 'png' | 'jpeg',
  exportScale: 1 | 2,
  jpegQuality: number,
  useCoverAsBg: boolean,
  existingId?: string
): SavedView {
  return {
    id: existingId || generateViewId(),
    name: name.trim() || 'Untitled View',
    updatedAt: new Date().toISOString(),
    card: extractReusablePreferences(config),
    exportFormat,
    exportScale,
    jpegQuality,
    useCoverAsBg,
  };
}

export function loadSavedViewsState(): SavedViewsState {
  try {
    const raw = window.localStorage.getItem(VIEWS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedViewsState>;
      const views = Array.isArray(parsed.views)
        ? parsed.views
            .map((v, i) => sanitizeView(v, i))
            .filter((v): v is SavedView => v !== null)
        : [];
      const defaultViewId =
        typeof parsed.defaultViewId === 'string' &&
        views.some((v) => v.id === parsed.defaultViewId)
          ? parsed.defaultViewId
          : null;
      return { version: 1, views, defaultViewId };
    }

    // One-time seamless migration from legacy single-default key if present
    const legacyRaw = window.localStorage.getItem(LEGACY_DEFAULTS_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as {
        savedAt?: string;
        card?: Partial<SavedCardPreferences>;
        exportFormat?: 'png' | 'jpeg';
        exportScale?: 1 | 2;
        jpegQuality?: number;
        useCoverAsBg?: boolean;
      };
      const migrated = sanitizeView(
        {
          id: 'migrated-default',
          name: 'My Default View',
          updatedAt: legacy.savedAt,
          card: legacy.card as SavedCardPreferences,
          exportFormat: legacy.exportFormat,
          exportScale: legacy.exportScale,
          jpegQuality: legacy.jpegQuality,
          useCoverAsBg: legacy.useCoverAsBg,
        },
        0
      );
      if (migrated) {
        const state: SavedViewsState = {
          version: 1,
          views: [migrated],
          defaultViewId: migrated.id,
        };
        saveSavedViewsState(state.views, state.defaultViewId);
        return state;
      }
    }
  } catch {
    // Ignore storage parse errors
  }

  return { version: 1, views: [], defaultViewId: null };
}

export function saveSavedViewsState(
  views: SavedView[],
  defaultViewId: string | null
): boolean {
  const payload: SavedViewsState = {
    version: 1,
    views,
    defaultViewId:
      defaultViewId && views.some((v) => v.id === defaultViewId)
        ? defaultViewId
        : null,
  };
  try {
    window.localStorage.setItem(VIEWS_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function applyViewToConfig(
  current: LyricCardConfig,
  view: SavedView
): LyricCardConfig {
  return {
    ...current,
    ...view.card,
  };
}

export function buildInitialConfigFromView(
  view: SavedView | null
): LyricCardConfig {
  if (!view) return DEFAULT_CONFIG;
  return {
    ...DEFAULT_CONFIG,
    ...view.card,
  };
}
