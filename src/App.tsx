import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Clipboard,
  Disc3,
  Download,
  RotateCcw,
} from 'lucide-react';
import { ColorSwatch, LyricCardConfig } from './types';
import { DEFAULT_CONFIG, SAMPLE_PRESETS } from './presets';
import { extractPaletteFromImage } from './utils/colorExtractor';
import { renderLyricCard } from './utils/canvasRenderer';
import { fetchTrackMetadata } from './utils/trackImporter';
import {
  applyViewToConfig,
  buildInitialConfigFromView,
  createSavedView,
  loadSavedViewsState,
  SavedView,
  saveSavedViewsState,
} from './utils/settingsStorage';
import { CanvasPreview } from './components/CanvasPreview';
import { ControlPanel } from './components/ControlPanel';
import { SavedViewsMenu } from './components/SavedViewsMenu';

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [initialViewsState] = useState(() => loadSavedViewsState());
  const initialDefaultView =
    initialViewsState.views.find(
      (v) => v.id === initialViewsState.defaultViewId
    ) ?? null;

  const [savedViews, setSavedViews] = useState<SavedView[]>(
    initialViewsState.views
  );
  const [defaultViewId, setDefaultViewId] = useState<string | null>(
    initialViewsState.defaultViewId
  );
  const [activeViewId, setActiveViewId] = useState<string | null>(
    initialDefaultView?.id ?? null
  );

  const [config, setConfig] = useState<LyricCardConfig>(() =>
    buildInitialConfigFromView(initialDefaultView)
  );
  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);
  const [coverImage, setCoverImage] = useState<HTMLImageElement | null>(null);
  const [extractedPalette, setExtractedPalette] = useState<ColorSwatch[]>([]);
  const [fontsReady, setFontsReady] = useState(false);

  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg'>(
    initialDefaultView?.exportFormat ?? 'png'
  );
  const [exportScale, setExportScale] = useState<1 | 2>(
    initialDefaultView?.exportScale ?? 1
  );
  const [jpegQuality, setJpegQuality] = useState(
    initialDefaultView?.jpegQuality ?? 0.94
  );
  const [useCoverAsBg, setUseCoverAsBg] = useState(
    initialDefaultView?.useCoverAsBg ?? true
  );
  const [isExporting, setIsExporting] = useState(false);
  const [isImportingTrack, setIsImportingTrack] = useState(false);
  const [importStatus, setImportStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Ensure Google Fonts are loaded before final crisp canvas draw
  useEffect(() => {
    let active = true;
    document.fonts?.ready.then(() => {
      if (active) setFontsReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const updateConfig = useCallback((patch: Partial<LyricCardConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUploadBgImage = useCallback(
    async (file: File) => {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const img = await loadImageElement(dataUrl);
        setBgImage(img);

        const swatches = extractPaletteFromImage(img);
        setExtractedPalette(swatches);

        setConfig((prev) => ({
          ...prev,
          bgImageSrc: dataUrl,
          bgOffsetX: 0,
          bgOffsetY: 0,
          ...(swatches[0]
            ? {
                cardColor: swatches[0].primary,
                cardColorSecondary: swatches[0].secondary,
                textColor: swatches[0].text,
              }
            : {}),
        }));
        showToast('Background image added & palette extracted');
      } catch {
        showToast('Could not load that image file');
      }
    },
    [showToast]
  );

  const handleUploadCoverImage = useCallback(
    async (file: File) => {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const img = await loadImageElement(dataUrl);
        setCoverImage(img);
        updateConfig({ coverImageSrc: dataUrl, showAlbumArt: true });
        showToast('Custom album cover updated');
      } catch {
        showToast('Could not load cover image');
      }
    },
    [showToast, updateConfig]
  );

  const handleRemoveBgImage = useCallback(() => {
    setBgImage(null);
    setExtractedPalette([]);
    updateConfig({ bgImageSrc: null, bgOffsetX: 0, bgOffsetY: 0 });
  }, [updateConfig]);

  const handleRemoveCoverImage = useCallback(() => {
    setCoverImage(null);
    updateConfig({ coverImageSrc: null });
  }, [updateConfig]);

  const handleImportTrackLink = useCallback(
    async (url: string, applyAsBackground: boolean) => {
      setIsImportingTrack(true);
      setImportStatus(null);
      try {
        const meta = await fetchTrackMetadata(url);

        let loadedCover: HTMLImageElement | null = null;
        let swatches: ColorSwatch[] = [];
        const coverSrc = meta.coverDataUrl || meta.coverUrl;

        if (coverSrc) {
          try {
            loadedCover = await loadImageElement(coverSrc);
            swatches = extractPaletteFromImage(loadedCover);
          } catch {
            // Cover image could not be decoded; still keep title & artist
          }
        }

        if (loadedCover && coverSrc) {
          setCoverImage(loadedCover);
          if (swatches.length > 0) {
            setExtractedPalette(swatches);
          }
          if (applyAsBackground) {
            setBgImage(loadedCover);
          }
        }

        setConfig((prev) => ({
          ...prev,
          ...(meta.songTitle ? { songTitle: meta.songTitle } : {}),
          ...(meta.artistName ? { artistName: meta.artistName } : {}),
          ...(loadedCover && coverSrc
            ? {
                coverImageSrc: coverSrc,
                showAlbumArt: true,
                ...(applyAsBackground
                  ? { bgImageSrc: coverSrc, bgOffsetX: 0, bgOffsetY: 0 }
                  : {}),
              }
            : {}),
          ...(swatches[0]
            ? {
                cardColor: swatches[0].primary,
                cardColorSecondary: swatches[0].secondary,
                textColor: swatches[0].text,
              }
            : {}),
        }));

        const summary = meta.artistName
          ? `Imported "${meta.songTitle}" by ${meta.artistName} (${meta.platform})`
          : `Imported "${meta.songTitle}" (${meta.platform})`;
        setImportStatus({ type: 'success', message: summary });
        showToast(summary);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Failed to import track link';
        setImportStatus({ type: 'error', message: msg });
        showToast(msg);
      } finally {
        setIsImportingTrack(false);
      }
    },
    [showToast]
  );

  // Global clipboard image paste support (Ctrl+V / Cmd+V anywhere)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleUploadBgImage(file);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleUploadBgImage]);

  const handleApplySample = useCallback(
    (sampleId: string) => {
      const preset = SAMPLE_PRESETS.find((s) => s.id === sampleId);
      if (!preset) return;
      updateConfig({
        songTitle: preset.songTitle,
        artistName: preset.artistName,
        lyrics: preset.lyrics,
        highlightedLines: preset.highlightedLines,
        highlightMode: preset.highlightMode,
        cardColor: preset.cardColor,
        cardColorSecondary: preset.cardColorSecondary,
        textColor: preset.textColor,
        layoutMode: preset.layoutMode,
        cardSurface: preset.cardSurface,
        bgFallbackGradient: preset.bgGradient,
      });
      showToast(`Applied "${preset.name}" style`);
    },
    [updateConfig, showToast]
  );

  const persistViews = useCallback(
    (nextViews: SavedView[], nextDefaultId: string | null) => {
      const ok = saveSavedViewsState(nextViews, nextDefaultId);
      setSavedViews(nextViews);
      setDefaultViewId(nextDefaultId);
      if (!ok) {
        showToast('Could not save to browser storage');
      }
      return ok;
    },
    [showToast]
  );

  const handleSaveNewView = useCallback(
    (name: string, setAsDefault: boolean) => {
      const trimmed = name.trim();
      if (!trimmed) return;

      const newView = createSavedView(
        trimmed,
        config,
        exportFormat,
        exportScale,
        jpegQuality,
        useCoverAsBg
      );
      const nextViews = [newView, ...savedViews];
      const nextDefaultId = setAsDefault ? newView.id : defaultViewId;
      if (persistViews(nextViews, nextDefaultId)) {
        setActiveViewId(newView.id);
        showToast(
          setAsDefault
            ? `Saved "${newView.name}" & set as startup default`
            : `Saved view "${newView.name}"`
        );
      }
    },
    [
      config,
      defaultViewId,
      exportFormat,
      exportScale,
      jpegQuality,
      persistViews,
      savedViews,
      showToast,
      useCoverAsBg,
    ]
  );

  const handleApplyView = useCallback(
    (viewId: string) => {
      const view = savedViews.find((v) => v.id === viewId);
      if (!view) return;
      setConfig((prev) => applyViewToConfig(prev, view));
      setExportFormat(view.exportFormat);
      setExportScale(view.exportScale);
      setJpegQuality(view.jpegQuality);
      setUseCoverAsBg(view.useCoverAsBg);
      setActiveViewId(view.id);
      showToast(`Switched to "${view.name}"`);
    },
    [savedViews, showToast]
  );

  const handleUpdateView = useCallback(
    (viewId: string) => {
      const existing = savedViews.find((v) => v.id === viewId);
      if (!existing) return;
      const updated = createSavedView(
        existing.name,
        config,
        exportFormat,
        exportScale,
        jpegQuality,
        useCoverAsBg,
        existing.id
      );
      const nextViews = savedViews.map((v) => (v.id === viewId ? updated : v));
      if (persistViews(nextViews, defaultViewId)) {
        setActiveViewId(updated.id);
        showToast(`Updated view "${updated.name}"`);
      }
    },
    [
      config,
      defaultViewId,
      exportFormat,
      exportScale,
      jpegQuality,
      persistViews,
      savedViews,
      showToast,
      useCoverAsBg,
    ]
  );

  const handleRenameView = useCallback(
    (viewId: string, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      const nextViews = savedViews.map((v) =>
        v.id === viewId
          ? { ...v, name: trimmed, updatedAt: new Date().toISOString() }
          : v
      );
      if (persistViews(nextViews, defaultViewId)) {
        showToast(`Renamed view to "${trimmed}"`);
      }
    },
    [defaultViewId, persistViews, savedViews, showToast]
  );

  const handleToggleDefaultView = useCallback(
    (viewId: string) => {
      const target = savedViews.find((v) => v.id === viewId);
      if (!target) return;
      const nextDefaultId = defaultViewId === viewId ? null : viewId;
      if (persistViews(savedViews, nextDefaultId)) {
        showToast(
          nextDefaultId
            ? `"${target.name}" set as startup default`
            : `Removed "${target.name}" as startup default`
        );
      }
    },
    [defaultViewId, persistViews, savedViews, showToast]
  );

  const handleDeleteView = useCallback(
    (viewId: string) => {
      const target = savedViews.find((v) => v.id === viewId);
      if (!target) return;
      const nextViews = savedViews.filter((v) => v.id !== viewId);
      const nextDefaultId = defaultViewId === viewId ? null : defaultViewId;
      if (persistViews(nextViews, nextDefaultId)) {
        if (activeViewId === viewId) setActiveViewId(null);
        showToast(`Deleted view "${target.name}"`);
      }
    },
    [activeViewId, defaultViewId, persistViews, savedViews, showToast]
  );

  const handleReset = useCallback(() => {
    setBgImage(null);
    setCoverImage(null);
    setExtractedPalette([]);
    const defaultView =
      savedViews.find((v) => v.id === defaultViewId) ?? null;
    if (defaultView) {
      setConfig(buildInitialConfigFromView(defaultView));
      setExportFormat(defaultView.exportFormat);
      setExportScale(defaultView.exportScale);
      setJpegQuality(defaultView.jpegQuality);
      setUseCoverAsBg(defaultView.useCoverAsBg);
      setActiveViewId(defaultView.id);
      showToast(`Reset to default view "${defaultView.name}"`);
    } else {
      setConfig(DEFAULT_CONFIG);
      setExportFormat('png');
      setExportScale(1);
      setJpegQuality(0.94);
      setUseCoverAsBg(true);
      setActiveViewId(null);
      showToast('Reset studio to factory defaults');
    }
  }, [defaultViewId, savedViews, showToast]);

  const renderExportBlob = useCallback(
    async (
      fmt: 'png' | 'jpeg' = exportFormat,
      scale: 1 | 2 = exportScale
    ): Promise<Blob> => {
      await document.fonts?.ready;
      const offscreen = document.createElement('canvas');
      renderLyricCard(offscreen, config, { bgImage, coverImage }, scale);
      const mime = fmt === 'png' ? 'image/png' : 'image/jpeg';
      return new Promise<Blob>((resolve, reject) => {
        offscreen.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error('Failed to encode image'));
          },
          mime,
          fmt === 'jpeg' ? jpegQuality : undefined
        );
      });
    },
    [bgImage, config, coverImage, exportFormat, exportScale, jpegQuality]
  );

  const handleDownload = useCallback(async () => {
    setIsExporting(true);
    try {
      const blob = await renderExportBlob(exportFormat, exportScale);
      const url = URL.createObjectURL(blob);
      const safeTitle = (config.songTitle || 'lyric-card')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-|-$/g, '');
      const ext = exportFormat === 'png' ? 'png' : 'jpg';
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeTitle || 'lyric-card'}-${config.width * exportScale}x${config.height * exportScale}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(
        `Downloaded ${ext.toUpperCase()} (${config.width * exportScale}×${config.height * exportScale})`
      );
    } catch {
      showToast('Export failed — please try again');
    } finally {
      setIsExporting(false);
    }
  }, [config.height, config.songTitle, config.width, exportFormat, exportScale, renderExportBlob, showToast]);

  const handleCopyImage = useCallback(async () => {
    setIsExporting(true);
    try {
      const blob = await renderExportBlob('png', exportScale);
      if (navigator.clipboard && 'ClipboardItem' in window) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob }),
        ]);
        showToast('Copied PNG card to clipboard');
      } else {
        showToast('Clipboard image copy not supported in this browser');
      }
    } catch {
      showToast('Could not copy image to clipboard');
    } finally {
      setIsExporting(false);
    }
  }, [exportScale, renderExportBlob, showToast]);

  const canShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function';

  const handleShareImage = useCallback(async () => {
    setIsExporting(true);
    try {
      const blob = await renderExportBlob('png', exportScale);
      const file = new File([blob], 'lyric-card.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${config.songTitle} — ${config.artistName}`,
          files: [file],
        });
      } else {
        showToast('Direct file sharing not supported — use Download');
      }
    } catch {
      // User dismissed native share sheet
    } finally {
      setIsExporting(false);
    }
  }, [config.artistName, config.songTitle, exportScale, renderExportBlob, showToast]);

  return (
    <div className="flex min-h-screen lg:h-screen flex-col lg:overflow-hidden bg-[#09090b] text-zinc-100">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between border-b border-white/10 bg-[#0d0d11]/95 px-4 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1DB954] text-zinc-950 shadow-md shadow-[#1DB954]/25">
            <Disc3 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white leading-none">
              LyricCard Studio
            </h1>
            <p className="mt-0.5 text-[11px] text-zinc-400 leading-none">
              Spotify-Style Lyrics Card Maker
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <SavedViewsMenu
            views={savedViews}
            activeViewId={activeViewId}
            defaultViewId={defaultViewId}
            onSaveNewView={handleSaveNewView}
            onApplyView={handleApplyView}
            onUpdateView={handleUpdateView}
            onRenameView={handleRenameView}
            onToggleDefaultView={handleToggleDefaultView}
            onDeleteView={handleDeleteView}
          />

          <button
            type="button"
            onClick={handleReset}
            title={
              defaultViewId
                ? 'Reset card to your startup default view'
                : 'Reset to factory defaults'
            }
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            disabled={isExporting}
            onClick={handleCopyImage}
            className="hidden sm:flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
          >
            <Clipboard className="h-3.5 w-3.5" />
            Copy PNG
          </button>

          <button
            type="button"
            disabled={isExporting}
            onClick={handleDownload}
            className="flex items-center gap-1.5 rounded-lg bg-[#1DB954] px-3.5 py-1.5 text-xs font-bold text-zinc-950 shadow-md shadow-[#1DB954]/20 transition hover:bg-[#1ed760] active:scale-[0.98] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export {exportFormat.toUpperCase()}
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="flex flex-1 flex-col lg:flex-row lg:min-h-0 lg:overflow-hidden">
        <CanvasPreview
          config={config}
          images={{ bgImage, coverImage }}
          fontsReady={fontsReady}
          onUpdateConfig={updateConfig}
          onImageDrop={handleUploadBgImage}
        />

        <ControlPanel
          config={config}
          extractedPalette={extractedPalette}
          exportFormat={exportFormat}
          exportScale={exportScale}
          jpegQuality={jpegQuality}
          useCoverAsBg={useCoverAsBg}
          savedViews={savedViews}
          activeViewId={activeViewId}
          defaultViewId={defaultViewId}
          canShare={canShare}
          isExporting={isExporting}
          isImportingTrack={isImportingTrack}
          importStatus={importStatus}
          onUpdateConfig={updateConfig}
          onUseCoverAsBgChange={setUseCoverAsBg}
          onSaveNewView={handleSaveNewView}
          onApplyView={handleApplyView}
          onUpdateView={handleUpdateView}
          onRenameView={handleRenameView}
          onToggleDefaultView={handleToggleDefaultView}
          onDeleteView={handleDeleteView}
          onImportTrackLink={handleImportTrackLink}
          onUploadBgImage={handleUploadBgImage}
          onUploadCoverImage={handleUploadCoverImage}
          onRemoveBgImage={handleRemoveBgImage}
          onRemoveCoverImage={handleRemoveCoverImage}
          onApplySample={handleApplySample}
          onExportFormatChange={setExportFormat}
          onExportScaleChange={setExportScale}
          onJpegQualityChange={setJpegQuality}
          onDownload={handleDownload}
          onCopyImage={handleCopyImage}
          onShareImage={handleShareImage}
        />
      </main>

      {/* Floating Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2">
          <div className="flex items-center gap-2 rounded-full border border-white/15 bg-zinc-900/95 px-4 py-2 text-xs font-medium text-white shadow-2xl backdrop-blur-md">
            <Check className="h-3.5 w-3.5 text-[#1DB954]" />
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
