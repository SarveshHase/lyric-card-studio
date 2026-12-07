import React, { useEffect, useRef, useState } from 'react';
import { Move, Upload } from 'lucide-react';
import { LyricCardConfig } from '../types';
import { SOCIAL_FORMATS } from '../presets';
import { renderLyricCard, RenderImages } from '../utils/canvasRenderer';

interface CanvasPreviewProps {
  config: LyricCardConfig;
  images: RenderImages;
  fontsReady: boolean;
  onUpdateConfig: (patch: Partial<LyricCardConfig>) => void;
  onImageDrop: (file: File) => void;
}

const QUICK_FORMAT_IDS = ['ig-story', 'ig-portrait', 'ig-square', 'x-post'];

export const CanvasPreview: React.FC<CanvasPreviewProps> = ({
  config,
  images,
  fontsReady,
  onUpdateConfig,
  onImageDrop,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{
    x: number;
    y: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  // Render preview canvas whenever config, images, or fonts change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Render at exact dimensions (capped smoothly for super-large custom sizes during live editing)
    const maxPreviewEdge = 1440;
    const longest = Math.max(config.width, config.height);
    const previewScale = longest > maxPreviewEdge ? maxPreviewEdge / longest : 1;

    const rafId = requestAnimationFrame(() => {
      renderLyricCard(canvas, config, images, previewScale);
    });

    return () => cancelAnimationFrame(rafId);
  }, [config, images, fontsReady]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!images.bgImage) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      offsetX: config.bgOffsetX,
      offsetY: config.bgOffsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPanning || !panStartRef.current) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    const nextX = Math.max(-50, Math.min(50, Math.round(panStartRef.current.offsetX - dx * 0.25)));
    const nextY = Math.max(-50, Math.min(50, Math.round(panStartRef.current.offsetY - dy * 0.25)));
    onUpdateConfig({ bgOffsetX: nextX, bgOffsetY: nextY });
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    panStartRef.current = null;
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes('Files')) {
      setIsDraggingFile(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onImageDrop(file);
    }
  };

  const activePreset = SOCIAL_FORMATS.find((f) => f.id === config.formatId);

  return (
    <div
      className="relative flex shrink-0 lg:shrink lg:flex-1 flex-col items-center justify-between studio-grid overflow-hidden px-4 py-4 lg:px-8 lg:py-5 min-h-[380px] lg:min-h-0 lg:h-full"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Top Info Pill + Quick Format Bar */}
      <div className="z-10 flex flex-wrap items-center justify-center gap-2">
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-zinc-900/85 px-3.5 py-1.5 text-xs text-zinc-300 backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-[#1DB954]" />
          <span className="font-medium text-white">
            {activePreset ? activePreset.name : 'Custom'}
          </span>
          <span className="text-zinc-500">•</span>
          <span className="font-mono text-[11px] text-zinc-400">
            {config.width} × {config.height} px
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-1 rounded-full border border-white/10 bg-zinc-900/80 p-1 backdrop-blur-md">
          {QUICK_FORMAT_IDS.map((id) => {
            const preset = SOCIAL_FORMATS.find((f) => f.id === id);
            if (!preset) return null;
            const selected = config.formatId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onUpdateConfig({
                    formatId: preset.id,
                    width: preset.width,
                    height: preset.height,
                  })
                }
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-all ${
                  selected
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100'
                }`}
              >
                {preset.aspectLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live WYSIWYG Canvas Stage */}
      <div className="relative flex flex-1 w-full items-center justify-center py-4 min-h-0">
        <div className="relative flex items-center justify-center max-h-full max-w-full">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              aspectRatio: `${config.width} / ${config.height}`,
            }}
            className={`max-h-[46vh] lg:max-h-[calc(100vh-175px)] max-w-full w-auto h-auto rounded-xl shadow-[0_24px_80px_rgba(0,0,0,0.75)] ring-1 ring-white/15 transition-shadow ${
              images.bgImage
                ? isPanning
                  ? 'cursor-grabbing'
                  : 'cursor-grab'
                : 'cursor-default'
            }`}
          />
        </div>

        {/* Drag & Drop Image Overlay */}
        {isDraggingFile && (
          <div className="pointer-events-none absolute inset-3 z-30 flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#1DB954] bg-zinc-950/85 backdrop-blur-sm">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1DB954]/20 text-[#1DB954]">
              <Upload className="h-7 w-7" />
            </div>
            <p className="text-base font-semibold text-white">
              Drop image to set as background
            </p>
            <p className="text-xs text-zinc-400">
              Colors will automatically adapt to your photo
            </p>
          </div>
        )}
      </div>

      {/* Subtle Bottom Hint */}
      <div className="z-10 flex items-center gap-4 text-[11px] text-zinc-500">
        {images.bgImage ? (
          <span className="flex items-center gap-1.5">
            <Move className="h-3.5 w-3.5 text-zinc-400" />
            Drag card to reposition background photo
          </span>
        ) : (
          <span>
            Tip: Drop an image here or press{' '}
            <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
              Ctrl + V
            </kbd>{' '}
            to paste a background photo
          </span>
        )}
      </div>
    </div>
  );
};
