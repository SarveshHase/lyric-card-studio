export type LayoutMode = 'spotify-card' | 'full-bleed' | 'editorial-card';

export type CardSurfaceMode = 'glass' | 'solid' | 'gradient';

export type FontFamilyId =
  | 'Plus Jakarta Sans'
  | 'Inter'
  | 'DM Sans'
  | 'Space Grotesk'
  | 'Playfair Display';

export type FooterStyle = 'spotify-wave' | 'player-bar' | 'handle' | 'none';

export type TextAlignMode = 'left' | 'center' | 'right';

export interface SocialFormatPreset {
  id: string;
  name: string;
  platform: string;
  width: number;
  height: number;
  aspectLabel: string;
  category: 'Instagram' | 'Short Video' | 'Social' | 'Custom';
}

export interface ColorSwatch {
  name: string;
  primary: string;
  secondary: string;
  text: string;
}

export interface SamplePreset {
  id: string;
  name: string;
  songTitle: string;
  artistName: string;
  lyrics: string;
  highlightedLines: number[];
  highlightMode: boolean;
  cardColor: string;
  cardColorSecondary: string;
  textColor: string;
  layoutMode: LayoutMode;
  cardSurface: CardSurfaceMode;
  bgGradient: [string, string, string];
}

export interface LyricCardConfig {
  // Content
  songTitle: string;
  artistName: string;
  lyrics: string;
  highlightMode: boolean;
  highlightedLines: number[];
  showAlbumArt: boolean;

  // Typography
  fontFamily: FontFamilyId;
  fontSizeScale: number; // 0.7 to 1.4 multiplier over auto-fit
  lineHeight: number; // 1.15 to 1.65
  textAlign: TextAlignMode;
  textColor: string;
  autoTextColor: boolean;

  // Background Image
  bgImageSrc: string | null;
  coverImageSrc: string | null;
  bgBlur: number; // 0 to 60
  bgDim: number; // 0 to 0.85
  bgZoom: number; // 1.0 to 2.2
  bgOffsetX: number; // -50 to 50
  bgOffsetY: number; // -50 to 50
  bgVignette: number; // 0 to 0.9
  bgGrain: number; // 0 to 0.35
  bgFallbackGradient: [string, string, string];

  // Card Style
  layoutMode: LayoutMode;
  cardSurface: CardSurfaceMode;
  cardColor: string;
  cardColorSecondary: string;
  cardOpacity: number; // 0.15 to 0.98 (used in glass mode)
  cardRadius: number; // 0 to 56
  cardScale: number; // 0.72 to 0.94

  // Footer
  footerStyle: FooterStyle;
  customHandle: string;

  // Format & Resolution
  formatId: string;
  width: number;
  height: number;
}
