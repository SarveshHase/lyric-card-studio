import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeftRight,
  Bookmark,
  Check,
  Clipboard,
  Download,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  MonitorSmartphone,
  Music2,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  Share2,
  Sparkles,
  Star,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import {
  CardSurfaceMode,
  ColorSwatch,
  FooterStyle,
  LayoutMode,
  LyricCardConfig,
} from '../types';
import { SavedView } from '../utils/settingsStorage';
import {
  FONT_OPTIONS,
  SAMPLE_PRESETS,
  SOCIAL_FORMATS,
  SPOTIFY_PALETTES,
} from '../presets';

type InspectorTab = 'lyrics' | 'design' | 'format';

interface ControlPanelProps {
  config: LyricCardConfig;
  extractedPalette: ColorSwatch[];
  exportFormat: 'png' | 'jpeg';
  exportScale: 1 | 2;
  jpegQuality: number;
  useCoverAsBg: boolean;
  savedViews: SavedView[];
  activeViewId: string | null;
  defaultViewId: string | null;
  canShare: boolean;
  isExporting: boolean;
  isImportingTrack: boolean;
  importStatus: { type: 'success' | 'error'; message: string } | null;
  onUpdateConfig: (patch: Partial<LyricCardConfig>) => void;
  onUseCoverAsBgChange: (val: boolean) => void;
  onSaveNewView: (name: string, setAsDefault: boolean) => void;
  onApplyView: (viewId: string) => void;
  onUpdateView: (viewId: string) => void;
  onRenameView: (viewId: string, newName: string) => void;
  onToggleDefaultView: (viewId: string) => void;
  onDeleteView: (viewId: string) => void;
  onImportTrackLink: (url: string, applyAsBackground: boolean) => void;
  onUploadBgImage: (file: File) => void;
  onUploadCoverImage: (file: File) => void;
  onRemoveBgImage: () => void;
  onRemoveCoverImage: () => void;
  onApplySample: (sampleId: string) => void;
  onExportFormatChange: (fmt: 'png' | 'jpeg') => void;
  onExportScaleChange: (scale: 1 | 2) => void;
  onJpegQualityChange: (q: number) => void;
  onDownload: () => void;
  onCopyImage: () => void;
  onShareImage: () => void;
}

interface SliderRowProps {
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  valueLabel,
  min,
  max,
  step,
  value,
  onChange,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-xs">
      <span className="text-zinc-400">{label}</span>
      <span className="font-mono text-[11px] text-zinc-300">{valueLabel}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="studio-slider"
    />
  </div>
);

export const ControlPanel: React.FC<ControlPanelProps> = ({
  config,
  extractedPalette,
  exportFormat,
  exportScale,
  jpegQuality,
  useCoverAsBg,
  savedViews,
  activeViewId,
  defaultViewId,
  canShare,
  isExporting,
  isImportingTrack,
  importStatus,
  onUpdateConfig,
  onUseCoverAsBgChange,
  onSaveNewView,
  onApplyView,
  onUpdateView,
  onRenameView,
  onToggleDefaultView,
  onDeleteView,
  onImportTrackLink,
  onUploadBgImage,
  onUploadCoverImage,
  onRemoveBgImage,
  onRemoveCoverImage,
  onApplySample,
  onExportFormatChange,
  onExportScaleChange,
  onJpegQualityChange,
  onDownload,
  onCopyImage,
  onShareImage,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('lyrics');
  const [trackLinkInput, setTrackLinkInput] = useState('');
  const [newViewName, setNewViewName] = useState('');
  const [newViewAsDefault, setNewViewAsDefault] = useState(false);
  const [renamingViewId, setRenamingViewId] = useState<string | null>(null);
  const [renameViewDraft, setRenameViewDraft] = useState('');
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveViewForm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newViewName.trim();
    if (!trimmed) return;
    onSaveNewView(trimmed, newViewAsDefault);
    setNewViewName('');
    setNewViewAsDefault(false);
  };

  const handleTrackLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackLinkInput.trim() || isImportingTrack) return;
    onImportTrackLink(trackLinkInput, useCoverAsBg);
  };

  const lyricLines = config.lyrics.replace(/\r\n/g, '\n').split('\n');

  const toggleHighlightLine = (index: number) => {
    const exists = config.highlightedLines.includes(index);
    const next = exists
      ? config.highlightedLines.filter((i) => i !== index)
      : [...config.highlightedLines, index].sort((a, b) => a - b);
    onUpdateConfig({ highlightedLines: next, highlightMode: true });
  };

  const handlePasteLyrics = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        onUpdateConfig({ lyrics: text });
      }
    } catch {
      // Clipboard read permission declined — user can paste directly into textarea
    }
  };

  const handleSwapDimensions = () => {
    onUpdateConfig({
      formatId: 'custom',
      width: config.height,
      height: config.width,
    });
  };

  return (
    <aside className="flex w-full lg:w-[410px] xl:w-[440px] shrink-0 flex-col border-t lg:border-t-0 lg:border-l border-white/10 bg-[#101014] lg:h-full lg:min-h-0 lg:overflow-hidden">
      {/* Segmented Navigation Tabs */}
      <div className="sticky top-14 lg:static z-10 grid grid-cols-3 gap-1 border-b border-white/10 bg-[#0d0d11] p-2">
        {(
          [
            { id: 'lyrics', label: 'Lyrics', icon: Type },
            { id: 'design', label: 'Design', icon: Palette },
            { id: 'format', label: 'Format & Export', icon: MonitorSmartphone },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-all ${
                isActive
                  ? 'bg-zinc-800 text-white shadow-sm ring-1 ring-white/10'
                  : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 lg:min-h-0 lg:overflow-y-auto p-4 sm:p-5 space-y-6">
        {/* ================= TAB 1: LYRICS & CONTENT ================= */}
        {activeTab === 'lyrics' && (
          <>
            {/* Import Track from Streaming Link */}
            <form
              onSubmit={handleTrackLinkSubmit}
              className="rounded-xl border border-white/10 bg-zinc-900/60 p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                  <Link2 className="h-3.5 w-3.5 text-[#1DB954]" />
                  Import from Song Link
                </label>
                <span className="text-[10px] text-zinc-500">
                  Spotify · YT Music · Apple · More
                </span>
              </div>

              <div className="flex gap-1.5">
                <input
                  type="url"
                  value={trackLinkInput}
                  onChange={(e) => setTrackLinkInput(e.target.value)}
                  placeholder="Paste Spotify, YouTube Music, or Apple Music link..."
                  className="min-w-0 flex-1 rounded-lg border border-white/10 bg-zinc-950/90 px-2.5 py-2 text-xs text-white placeholder-zinc-500 outline-none transition focus:border-[#1DB954]"
                />
                <button
                  type="submit"
                  disabled={isImportingTrack || !trackLinkInput.trim()}
                  className="flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#1DB954] px-3 py-2 text-xs font-bold text-zinc-950 transition hover:bg-[#1ed760] disabled:opacity-50"
                >
                  {isImportingTrack ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    'Fetch'
                  )}
                </button>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-400 hover:text-zinc-200">
                <input
                  type="checkbox"
                  checked={useCoverAsBg}
                  onChange={(e) => onUseCoverAsBgChange(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#1DB954]"
                />
                Also use album cover as background image
              </label>

              {importStatus && (
                <div
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] ${
                    importStatus.type === 'success'
                      ? 'bg-[#1DB954]/15 text-[#7ef2a6] border border-[#1DB954]/25'
                      : 'bg-rose-500/15 text-rose-300 border border-rose-500/25'
                  }`}
                >
                  {importStatus.message}
                </div>
              )}
            </form>

            {/* Quick Starter Vibes */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Quick Vibes
                </label>
                <span className="text-[11px] text-zinc-500">1-click presets</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {SAMPLE_PRESETS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => onApplySample(sample.id)}
                    className="group relative overflow-hidden rounded-xl border border-white/10 bg-zinc-900/70 p-2.5 text-left transition hover:border-white/25"
                  >
                    <div
                      className="mb-2 h-5 w-full rounded-md"
                      style={{
                        background: `linear-gradient(135deg, ${sample.bgGradient[0]}, ${sample.bgGradient[1]}, ${sample.bgGradient[2]})`,
                      }}
                    />
                    <div className="truncate text-xs font-medium text-zinc-200 group-hover:text-white">
                      {sample.name}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Song Metadata */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Track Details
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-400 hover:text-zinc-200">
                  <input
                    type="checkbox"
                    checked={config.showAlbumArt}
                    onChange={(e) =>
                      onUpdateConfig({ showAlbumArt: e.target.checked })
                    }
                    className="h-3.5 w-3.5 rounded accent-[#1DB954]"
                  />
                  Show cover art
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">
                    Song Title
                  </label>
                  <input
                    type="text"
                    value={config.songTitle}
                    onChange={(e) =>
                      onUpdateConfig({ songTitle: e.target.value })
                    }
                    placeholder="Song title..."
                    className="w-full rounded-lg border border-white/10 bg-zinc-900/80 px-3 py-2 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#1DB954]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">
                    Artist
                  </label>
                  <input
                    type="text"
                    value={config.artistName}
                    onChange={(e) =>
                      onUpdateConfig({ artistName: e.target.value })
                    }
                    placeholder="Artist name..."
                    className="w-full rounded-lg border border-white/10 bg-zinc-900/80 px-3 py-2 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#1DB954]"
                  />
                </div>
              </div>
            </div>

            {/* Lyrics Input */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Paste Song Lyrics
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePasteLyrics}
                    className="flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
                  >
                    <Clipboard className="h-3 w-3" />
                    Paste
                  </button>
                  {config.lyrics && (
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ lyrics: '' })}
                      className="rounded-md px-2 py-1 text-[11px] text-zinc-500 transition hover:bg-white/5 hover:text-zinc-300"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <textarea
                rows={6}
                dir="auto"
                value={config.lyrics}
                onChange={(e) => onUpdateConfig({ lyrics: e.target.value })}
                placeholder="Paste lyrics in any language (English, हिन्दी, العربية, 日本語, 한국어, Español...)&#10;Each new line becomes a Spotify lyric line."
                className="w-full resize-y rounded-xl border border-white/10 bg-zinc-900/80 p-3 text-sm leading-relaxed text-white placeholder-zinc-500 outline-none transition focus:border-[#1DB954]"
              />
            </div>

            {/* Spotify Synced Line Highlight Mode */}
            <div className="rounded-xl border border-white/10 bg-zinc-900/50 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <Sparkles className="h-3.5 w-3.5 text-[#1DB954]" />
                    Spotify Line Highlight
                  </div>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    Dim unselected lines like Spotify live synced lyrics
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.highlightMode}
                  onClick={() =>
                    onUpdateConfig({ highlightMode: !config.highlightMode })
                  }
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    config.highlightMode ? 'bg-[#1DB954]' : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      config.highlightMode ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {config.highlightMode && (
                <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                  {lyricLines.map((line, idx) => {
                    if (!line.trim()) return null;
                    const active = config.highlightedLines.includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => toggleHighlightLine(idx)}
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                          active
                            ? 'bg-[#1DB954]/20 text-white ring-1 ring-[#1DB954]/50'
                            : 'bg-white/[0.03] text-zinc-400 hover:bg-white/[0.07] hover:text-zinc-200'
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] ${
                            active
                              ? 'bg-[#1DB954] text-zinc-950'
                              : 'border border-white/20'
                          }`}
                        >
                          {active && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                        </span>
                        <span className="truncate">{line}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Typography */}
            <div className="space-y-3.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Typography
              </label>

              <div className="grid grid-cols-2 gap-2">
                {FONT_OPTIONS.map((font) => {
                  const active = config.fontFamily === font.id;
                  return (
                    <button
                      key={font.id}
                      type="button"
                      onClick={() => onUpdateConfig({ fontFamily: font.id })}
                      className={`rounded-xl border px-3 py-2 text-left transition ${
                        active
                          ? 'border-[#1DB954] bg-[#1DB954]/10 text-white'
                          : 'border-white/10 bg-zinc-900/60 text-zinc-300 hover:border-white/20'
                      }`}
                    >
                      <div
                        className="text-xs font-bold"
                        style={{ fontFamily: font.id }}
                      >
                        {font.label}
                      </div>
                      <div className="text-[10px] text-zinc-500">{font.tag}</div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-zinc-400">Alignment</span>
                <div className="flex rounded-lg border border-white/10 bg-zinc-900 p-0.5">
                  {(
                    [
                      { id: 'left', icon: AlignLeft, label: 'Left' },
                      { id: 'center', icon: AlignCenter, label: 'Center' },
                      { id: 'right', icon: AlignRight, label: 'Right' },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = config.textAlign === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateConfig({ textAlign: opt.id })}
                        className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                          active
                            ? 'bg-zinc-700 text-white'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <SliderRow
                label="Font Size"
                valueLabel={`${Math.round(config.fontSizeScale * 100)}%`}
                min={0.7}
                max={1.45}
                step={0.05}
                value={config.fontSizeScale}
                onChange={(v) => onUpdateConfig({ fontSizeScale: v })}
              />

              <SliderRow
                label="Line Spacing"
                valueLabel={`${config.lineHeight.toFixed(2)}×`}
                min={1.12}
                max={1.65}
                step={0.02}
                value={config.lineHeight}
                onChange={(v) => onUpdateConfig({ lineHeight: v })}
              />
            </div>
          </>
        )}

        {/* ================= TAB 2: DESIGN & BACKGROUND ================= */}
        {activeTab === 'design' && (
          <>
            {/* Background Image Upload */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Background Image
                </label>
                {config.bgImageSrc && (
                  <button
                    type="button"
                    onClick={onRemoveBgImage}
                    className="flex items-center gap-1 text-[11px] text-rose-400 hover:text-rose-300"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                )}
              </div>

              <input
                ref={bgInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadBgImage(file);
                  e.target.value = '';
                }}
              />

              {config.bgImageSrc ? (
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-zinc-900/70 p-2.5">
                  <img
                    src={config.bgImageSrc}
                    alt="Background preview"
                    className="h-14 w-14 rounded-lg object-cover ring-1 ring-white/15"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-white">
                      Background photo active
                    </div>
                    <p className="text-[11px] text-zinc-400">
                      Drag preview to pan, or adjust blur & dim below
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => bgInputRef.current?.click()}
                    className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10"
                  >
                    Replace
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => bgInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/20 bg-zinc-900/50 px-4 py-6 text-center transition hover:border-[#1DB954]/70 hover:bg-zinc-900"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-zinc-300">
                    <Upload className="h-5 w-5" />
                  </div>
                  <div className="text-xs font-semibold text-zinc-100">
                    Upload background photo
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    PNG, JPG, WebP — or press Ctrl+V to paste an image
                  </div>
                </button>
              )}

              {/* Optional Separate Cover Art */}
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-900/40 px-3 py-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  {config.coverImageSrc ? (
                    <img
                      src={config.coverImageSrc}
                      alt="Album cover"
                      className="h-9 w-9 rounded-md object-cover ring-1 ring-white/15"
                    />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-white/5 text-zinc-400">
                      <Music2 className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-zinc-200">
                      Custom Album Cover
                    </div>
                    <div className="truncate text-[11px] text-zinc-500">
                      {config.coverImageSrc
                        ? 'Using custom cover thumbnail'
                        : 'Defaults to background image'}
                    </div>
                  </div>
                </div>
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUploadCoverImage(file);
                    e.target.value = '';
                  }}
                />
                <div className="flex items-center gap-1.5">
                  {config.coverImageSrc && (
                    <button
                      type="button"
                      onClick={onRemoveCoverImage}
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-white/5 hover:text-rose-400"
                      title="Reset album cover"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-white/10"
                  >
                    {config.coverImageSrc ? 'Change' : 'Upload'}
                  </button>
                </div>
              </div>
            </div>

            {/* Layout Mode */}
            <div className="space-y-2.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Card Format Style
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'spotify-card',
                      label: 'Spotify Card',
                      desc: 'Floating card',
                    },
                    {
                      id: 'full-bleed',
                      label: 'Full Bleed',
                      desc: 'Over photo',
                    },
                    {
                      id: 'editorial-card',
                      label: 'Cover Hero',
                      desc: 'Framed top',
                    },
                  ] as { id: LayoutMode; label: string; desc: string }[]
                ).map((mode) => {
                  const active = config.layoutMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onUpdateConfig({ layoutMode: mode.id })}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-[#1DB954] bg-[#1DB954]/10 text-white'
                          : 'border-white/10 bg-zinc-900/60 text-zinc-300 hover:border-white/20'
                      }`}
                    >
                      <div className="text-xs font-semibold">{mode.label}</div>
                      <div className="text-[10px] text-zinc-500">{mode.desc}</div>
                    </button>
                  );
                })}
              </div>

              {/* Card Surface Style (for card layouts) */}
              {config.layoutMode !== 'full-bleed' && (
                <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-zinc-900/70 p-1">
                  {(
                    [
                      { id: 'glass', label: 'Frosted Glass' },
                      { id: 'solid', label: 'Spotify Solid' },
                      { id: 'gradient', label: 'Gradient' },
                    ] as { id: CardSurfaceMode; label: string }[]
                  ).map((surface) => {
                    const active = config.cardSurface === surface.id;
                    return (
                      <button
                        key={surface.id}
                        type="button"
                        onClick={() =>
                          onUpdateConfig({ cardSurface: surface.id })
                        }
                        className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                          active
                            ? 'bg-zinc-700 text-white shadow-sm'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {surface.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Color Palettes (Auto-Extracted + Curated Spotify) */}
            <div className="space-y-3">
              {extractedPalette.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#1DB954]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Extracted from Photo
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {extractedPalette.map((swatch, idx) => {
                      const active =
                        config.cardColor.toLowerCase() ===
                        swatch.primary.toLowerCase();
                      return (
                        <button
                          key={`${swatch.primary}-${idx}`}
                          type="button"
                          title={swatch.name}
                          onClick={() =>
                            onUpdateConfig({
                              cardColor: swatch.primary,
                              cardColorSecondary: swatch.secondary,
                              textColor: swatch.text,
                            })
                          }
                          className={`h-8 w-8 rounded-full border-2 transition-transform hover:scale-110 ${
                            active
                              ? 'border-white scale-110 ring-2 ring-[#1DB954]'
                              : 'border-white/20'
                          }`}
                          style={{
                            background: `linear-gradient(135deg, ${swatch.primary}, ${swatch.secondary})`,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Spotify Card Colors
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="flex cursor-pointer items-center gap-1 text-[11px] text-zinc-400">
                      <span>Card</span>
                      <input
                        type="color"
                        value={config.cardColor}
                        onChange={(e) =>
                          onUpdateConfig({ cardColor: e.target.value })
                        }
                        className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent"
                      />
                    </label>
                    <label className="flex cursor-pointer items-center gap-1 text-[11px] text-zinc-400">
                      <span>Text</span>
                      <input
                        type="color"
                        value={config.textColor}
                        onChange={(e) =>
                          onUpdateConfig({
                            textColor: e.target.value,
                            autoTextColor: false,
                          })
                        }
                        className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent"
                      />
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {SPOTIFY_PALETTES.map((swatch) => {
                    const active =
                      config.cardColor.toLowerCase() ===
                      swatch.primary.toLowerCase();
                    return (
                      <button
                        key={swatch.name}
                        type="button"
                        title={swatch.name}
                        onClick={() =>
                          onUpdateConfig({
                            cardColor: swatch.primary,
                            cardColorSecondary: swatch.secondary,
                            textColor: swatch.text,
                            autoTextColor: true,
                            bgFallbackGradient: [
                              swatch.secondary,
                              swatch.primary,
                              '#09090b',
                            ],
                          })
                        }
                        className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 ${
                          active
                            ? 'border-white scale-110 ring-2 ring-[#1DB954]'
                            : 'border-white/15'
                        }`}
                        style={{
                          background: `linear-gradient(135deg, ${swatch.primary}, ${swatch.secondary})`,
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Background Image Controls */}
            <div className="space-y-3 rounded-xl border border-white/10 bg-zinc-900/40 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                <ImageIcon className="h-3.5 w-3.5" />
                Background Effects
              </div>

              <SliderRow
                label="Background Blur"
                valueLabel={`${config.bgBlur}px`}
                min={0}
                max={60}
                step={1}
                value={config.bgBlur}
                onChange={(v) => onUpdateConfig({ bgBlur: v })}
              />

              <SliderRow
                label="Dim / Darken"
                valueLabel={`${Math.round(config.bgDim * 100)}%`}
                min={0}
                max={0.85}
                step={0.02}
                value={config.bgDim}
                onChange={(v) => onUpdateConfig({ bgDim: v })}
              />

              <SliderRow
                label="Vignette"
                valueLabel={`${Math.round(config.bgVignette * 100)}%`}
                min={0}
                max={0.9}
                step={0.02}
                value={config.bgVignette}
                onChange={(v) => onUpdateConfig({ bgVignette: v })}
              />

              <SliderRow
                label="Photo Zoom"
                valueLabel={`${config.bgZoom.toFixed(2)}×`}
                min={1}
                max={2.2}
                step={0.02}
                value={config.bgZoom}
                onChange={(v) => onUpdateConfig({ bgZoom: v })}
              />

              <SliderRow
                label="Film Grain"
                valueLabel={`${Math.round(config.bgGrain * 100)}%`}
                min={0}
                max={0.35}
                step={0.01}
                value={config.bgGrain}
                onChange={(v) => onUpdateConfig({ bgGrain: v })}
              />
            </div>

            {/* Card Geometry & Glass Controls */}
            {config.layoutMode !== 'full-bleed' && (
              <div className="space-y-3 rounded-xl border border-white/10 bg-zinc-900/40 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <Layers className="h-3.5 w-3.5" />
                  Card Geometry
                </div>

                {config.cardSurface === 'glass' && (
                  <SliderRow
                    label="Glass Tint Opacity"
                    valueLabel={`${Math.round(config.cardOpacity * 100)}%`}
                    min={0.15}
                    max={0.95}
                    step={0.02}
                    value={config.cardOpacity}
                    onChange={(v) => onUpdateConfig({ cardOpacity: v })}
                  />
                )}

                <SliderRow
                  label="Card Width Scale"
                  valueLabel={`${Math.round(config.cardScale * 100)}%`}
                  min={0.7}
                  max={0.94}
                  step={0.01}
                  value={config.cardScale}
                  onChange={(v) => onUpdateConfig({ cardScale: v })}
                />

                <SliderRow
                  label="Corner Radius"
                  valueLabel={`${config.cardRadius}px`}
                  min={0}
                  max={56}
                  step={2}
                  value={config.cardRadius}
                  onChange={(v) => onUpdateConfig({ cardRadius: v })}
                />
              </div>
            )}

            {/* Footer Style */}
            <div className="space-y-2.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Card Footer Badge
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'spotify-wave', label: 'Spotify Lyrics' },
                    { id: 'player-bar', label: 'Playback Bar' },
                    { id: 'handle', label: 'Social Handle' },
                    { id: 'none', label: 'Minimal (None)' },
                  ] as { id: FooterStyle; label: string }[]
                ).map((item) => {
                  const active = config.footerStyle === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUpdateConfig({ footerStyle: item.id })}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
                        active
                          ? 'border-[#1DB954] bg-[#1DB954]/10 text-white'
                          : 'border-white/10 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {config.footerStyle === 'handle' && (
                <input
                  type="text"
                  value={config.customHandle}
                  onChange={(e) =>
                    onUpdateConfig({ customHandle: e.target.value })
                  }
                  placeholder="@yourhandle"
                  className="w-full rounded-lg border border-white/10 bg-zinc-900/80 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#1DB954]"
                />
              )}
            </div>
          </>
        )}

        {/* ================= TAB 3: FORMAT & EXPORT ================= */}
        {activeTab === 'format' && (
          <>
            {/* Social Media Aspect Ratio Presets */}
            <div className="space-y-2.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Social Media Resolution Presets
              </label>
              <div className="grid grid-cols-2 gap-2">
                {SOCIAL_FORMATS.map((preset) => {
                  const active = config.formatId === preset.id;
                  // Proportional mini frame icon
                  const ratio = preset.width / preset.height;
                  const boxW = ratio >= 1 ? 26 : Math.max(13, Math.round(26 * ratio));
                  const boxH = ratio <= 1 ? 26 : Math.max(13, Math.round(26 / ratio));

                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onUpdateConfig({
                          formatId: preset.id,
                          ...(preset.id !== 'custom'
                            ? { width: preset.width, height: preset.height }
                            : {}),
                        })
                      }
                      className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-[#1DB954] bg-[#1DB954]/10 text-white'
                          : 'border-white/10 bg-zinc-900/60 text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5">
                        <div
                          className={`rounded-[3px] border ${
                            active
                              ? 'border-[#1DB954] bg-[#1DB954]/20'
                              : 'border-zinc-500 bg-zinc-800'
                          }`}
                          style={{ width: boxW, height: boxH }}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold">
                          {preset.name}
                        </div>
                        <div className="font-mono text-[10px] text-zinc-400">
                          {preset.id === 'custom'
                            ? 'Any W × H'
                            : `${preset.width}×${preset.height} (${preset.aspectLabel})`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Pixel Resolution */}
            <div className="space-y-2.5 rounded-xl border border-white/10 bg-zinc-900/50 p-3.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Exact Dimensions (px)
                </label>
                <button
                  type="button"
                  onClick={handleSwapDimensions}
                  className="flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-zinc-300 hover:bg-white/10 hover:text-white"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  Swap W/H
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-500">
                    Width
                  </label>
                  <input
                    type="number"
                    min={320}
                    max={4096}
                    value={config.width}
                    onChange={(e) => {
                      const val = Math.max(
                        320,
                        Math.min(4096, parseInt(e.target.value, 10) || 1080)
                      );
                      onUpdateConfig({ formatId: 'custom', width: val });
                    }}
                    className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 font-mono text-sm text-white outline-none focus:border-[#1DB954]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-500">
                    Height
                  </label>
                  <input
                    type="number"
                    min={320}
                    max={4096}
                    value={config.height}
                    onChange={(e) => {
                      const val = Math.max(
                        320,
                        Math.min(4096, parseInt(e.target.value, 10) || 1920)
                      );
                      onUpdateConfig({ formatId: 'custom', height: val });
                    }}
                    className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 font-mono text-sm text-white outline-none focus:border-[#1DB954]"
                  />
                </div>
              </div>
            </div>

            {/* Export Settings */}
            <div className="space-y-3.5 rounded-xl border border-white/10 bg-zinc-900/50 p-3.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Export Quality
              </label>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'png', label: 'PNG (Lossless)' },
                    { id: 'jpeg', label: 'JPEG (Smaller)' },
                  ] as const
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => onExportFormatChange(fmt.id)}
                    className={`rounded-lg border py-2 text-xs font-semibold transition ${
                      exportFormat === fmt.id
                        ? 'border-[#1DB954] bg-[#1DB954]/15 text-white'
                        : 'border-white/10 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {([1, 2] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onExportScaleChange(s)}
                    className={`rounded-lg border py-2 text-xs font-medium transition ${
                      exportScale === s
                        ? 'border-white/30 bg-zinc-800 text-white'
                        : 'border-white/10 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {s}× ({config.width * s}×{config.height * s})
                  </button>
                ))}
              </div>

              {exportFormat === 'jpeg' && (
                <SliderRow
                  label="JPEG Quality"
                  valueLabel={`${Math.round(jpegQuality * 100)}%`}
                  min={0.6}
                  max={1}
                  step={0.02}
                  value={jpegQuality}
                  onChange={onJpegQualityChange}
                />
              )}
            </div>

            {/* Export Actions */}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={isExporting}
                onClick={onDownload}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1DB954] px-4 py-3 text-sm font-bold text-zinc-950 shadow-lg shadow-[#1DB954]/20 transition hover:bg-[#1ed760] active:scale-[0.99] disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                {isExporting
                  ? 'Rendering...'
                  : `Download ${exportFormat.toUpperCase()} (${config.width * exportScale}×${config.height * exportScale})`}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={onCopyImage}
                  className={`flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10 ${
                    canShare ? '' : 'col-span-2'
                  }`}
                >
                  <Clipboard className="h-3.5 w-3.5" />
                  Copy Image
                </button>

                {canShare && (
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={onShareImage}
                    className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share
                  </button>
                )}
              </div>
            </div>

            {/* Saved Views Manager */}
            <div className="space-y-3 rounded-xl border border-white/10 bg-zinc-900/50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                  <Bookmark className="h-3.5 w-3.5 text-[#1DB954]" />
                  Saved Views
                </div>
                <span className="text-[10px] text-zinc-500">
                  {savedViews.length}{' '}
                  {savedViews.length === 1 ? 'view' : 'views'}
                </span>
              </div>

              <p className="text-[11px] leading-relaxed text-zinc-400">
                Save named presets (e.g. Insta Post, Twitter 16:9, Spotify Story)
                and switch between them without losing your pasted lyrics or
                cover image.
              </p>

              <form onSubmit={handleSaveViewForm} className="space-y-2">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newViewName}
                    onChange={(e) => setNewViewName(e.target.value)}
                    placeholder='View name (e.g. "Insta Post")...'
                    className="min-w-0 flex-1 rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#1DB954]"
                  />
                  <button
                    type="submit"
                    disabled={!newViewName.trim()}
                    className="flex shrink-0 items-center gap-1 rounded-lg bg-[#1DB954] px-3 py-2 text-xs font-bold text-zinc-950 transition hover:bg-[#1ed760] disabled:opacity-45"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Save
                  </button>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-400 hover:text-zinc-200">
                  <input
                    type="checkbox"
                    checked={newViewAsDefault}
                    onChange={(e) => setNewViewAsDefault(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-[#1DB954]"
                  />
                  Load this view automatically on startup
                </label>
              </form>

              {savedViews.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {savedViews.map((view) => {
                    const isActive = view.id === activeViewId;
                    const isDefault = view.id === defaultViewId;
                    const isRenaming = renamingViewId === view.id;
                    const layoutLabel =
                      view.card.layoutMode === 'spotify-card'
                        ? 'Spotify Card'
                        : view.card.layoutMode === 'full-bleed'
                        ? 'Full Bleed'
                        : 'Cover Hero';

                    return (
                      <div
                        key={view.id}
                        className={`rounded-xl border p-2.5 transition ${
                          isActive
                            ? 'border-[#1DB954]/50 bg-[#1DB954]/10'
                            : 'border-white/10 bg-zinc-950/70 hover:border-white/20'
                        }`}
                      >
                        {isRenaming ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              autoFocus
                              value={renameViewDraft}
                              onChange={(e) =>
                                setRenameViewDraft(e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && renameViewDraft.trim()) {
                                  onRenameView(view.id, renameViewDraft);
                                  setRenamingViewId(null);
                                }
                                if (e.key === 'Escape') setRenamingViewId(null);
                              }}
                              className="min-w-0 flex-1 rounded-md border border-[#1DB954] bg-zinc-900 px-2 py-1 text-xs text-white outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (renameViewDraft.trim()) {
                                  onRenameView(view.id, renameViewDraft);
                                }
                                setRenamingViewId(null);
                              }}
                              className="rounded-md bg-[#1DB954] p-1 text-zinc-950"
                              title="Save name"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingViewId(null)}
                              className="rounded-md bg-white/10 p-1 text-zinc-300"
                              title="Cancel"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => onApplyView(view.id)}
                              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                            >
                              <span
                                className="h-7 w-7 shrink-0 rounded-lg border border-white/20"
                                style={{
                                  background: `linear-gradient(135deg, ${view.card.cardColor}, ${view.card.cardColorSecondary})`,
                                }}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-xs font-semibold text-white">
                                    {view.name}
                                  </span>
                                  {isDefault && (
                                    <span className="shrink-0 rounded-full bg-amber-400/15 px-1.5 py-0.2 text-[9px] font-semibold text-amber-300">
                                      Default
                                    </span>
                                  )}
                                </div>
                                <div className="truncate font-mono text-[10px] text-zinc-400">
                                  {view.card.width}×{view.card.height} ·{' '}
                                  {layoutLabel} · {view.exportFormat.toUpperCase()}
                                </div>
                              </div>
                            </button>

                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => onToggleDefaultView(view.id)}
                                title={
                                  isDefault
                                    ? 'Unset as startup default'
                                    : 'Set as startup default'
                                }
                                className={`rounded-md p-1.5 transition ${
                                  isDefault
                                    ? 'text-amber-400 hover:bg-amber-400/15'
                                    : 'text-zinc-500 hover:bg-white/10 hover:text-amber-300'
                                }`}
                              >
                                <Star
                                  className={`h-3.5 w-3.5 ${
                                    isDefault ? 'fill-amber-400' : ''
                                  }`}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => onUpdateView(view.id)}
                                title="Overwrite view with current settings"
                                className="rounded-md p-1.5 text-zinc-500 transition hover:bg-white/10 hover:text-[#1DB954]"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingViewId(view.id);
                                  setRenameViewDraft(view.name);
                                }}
                                title="Rename view"
                                className="rounded-md p-1.5 text-zinc-500 transition hover:bg-white/10 hover:text-white"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteView(view.id)}
                                title="Delete view"
                                className="rounded-md p-1.5 text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
