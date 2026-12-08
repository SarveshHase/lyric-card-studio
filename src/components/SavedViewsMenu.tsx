import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { SavedView } from '../utils/settingsStorage';
import { LayoutMode } from '../types';

interface SavedViewsMenuProps {
  views: SavedView[];
  activeViewId: string | null;
  defaultViewId: string | null;
  onSaveNewView: (name: string, setAsDefault: boolean) => void;
  onApplyView: (viewId: string) => void;
  onUpdateView: (viewId: string) => void;
  onRenameView: (viewId: string, newName: string) => void;
  onToggleDefaultView: (viewId: string) => void;
  onDeleteView: (viewId: string) => void;
}

const LAYOUT_LABELS: Record<LayoutMode, string> = {
  'spotify-card': 'Spotify Card',
  'full-bleed': 'Full Bleed',
  'editorial-card': 'Cover Hero',
};

export const SavedViewsMenu: React.FC<SavedViewsMenuProps> = ({
  views,
  activeViewId,
  defaultViewId,
  onSaveNewView,
  onApplyView,
  onUpdateView,
  onRenameView,
  onToggleDefaultView,
  onDeleteView,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [setAsDefault, setSetAsDefault] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeView = views.find((v) => v.id === activeViewId) || null;

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        setRenamingId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setRenamingId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onSaveNewView(trimmed, setAsDefault);
    setNewName('');
    setSetAsDefault(false);
  };

  const handleCommitRename = (viewId: string) => {
    const trimmed = renameDraft.trim();
    if (trimmed) {
      onRenameView(viewId, trimmed);
    }
    setRenamingId(null);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
          activeView || isOpen
            ? 'border-[#1DB954]/45 bg-[#1DB954]/10 text-[#9bf5ba] hover:bg-[#1DB954]/20 hover:text-white'
            : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10 hover:text-white'
        }`}
        title="Switch or save named views"
      >
        <Bookmark className="h-3.5 w-3.5 text-[#1DB954]" />
        <span className="max-w-[120px] truncate hidden sm:inline">
          {activeView ? activeView.name : 'Saved Views'}
        </span>
        {views.length > 0 && (
          <span className="rounded-full bg-white/10 px-1.5 py-0.2 text-[10px] font-semibold text-zinc-200">
            {views.length}
          </span>
        )}
        <ChevronDown
          className={`h-3.5 w-3.5 text-zinc-400 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[330px] sm:w-[360px] overflow-hidden rounded-2xl border border-white/15 bg-[#121217]/98 shadow-2xl shadow-black/70 backdrop-blur-xl">
          {/* Save New View Form */}
          <form
            onSubmit={handleCreateSubmit}
            className="border-b border-white/10 bg-zinc-950/60 p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                Save Current View
              </span>
              <span className="text-[10px] text-zinc-500">
                Layout, style & resolution
              </span>
            </div>

            <div className="flex gap-1.5">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder='e.g. "Insta Post", "Twitter 16:9"...'
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#1DB954]"
              />
              <button
                type="submit"
                disabled={!newName.trim()}
                className="flex shrink-0 items-center gap-1 rounded-lg bg-[#1DB954] px-2.5 py-1.5 text-xs font-bold text-zinc-950 transition hover:bg-[#1ed760] disabled:opacity-45"
              >
                <Plus className="h-3.5 w-3.5" />
                Save
              </button>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-400 hover:text-zinc-200">
              <input
                type="checkbox"
                checked={setAsDefault}
                onChange={(e) => setSetAsDefault(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[#1DB954]"
              />
              Use as default view on startup
            </label>

            {activeView && (
              <button
                type="button"
                onClick={() => onUpdateView(activeView.id)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#1DB954]/30 bg-[#1DB954]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#8af3ae] transition hover:bg-[#1DB954]/20 hover:text-white"
              >
                <RefreshCw className="h-3 w-3" />
                Update "{activeView.name}" with current edits
              </button>
            )}
          </form>

          {/* Saved Views List */}
          <div className="max-h-72 overflow-y-auto p-2 space-y-1.5">
            {views.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-1.5 py-6 text-center px-4">
                <Layers className="h-5 w-5 text-zinc-600" />
                <p className="text-xs font-medium text-zinc-300">
                  No saved views yet
                </p>
                <p className="text-[11px] text-zinc-500">
                  Save separate views for Instagram Posts, Stories, Twitter, or
                  custom styles and switch in 1 click.
                </p>
              </div>
            ) : (
              views.map((view) => {
                const isActive = view.id === activeViewId;
                const isDefault = view.id === defaultViewId;
                const isRenaming = renamingId === view.id;

                return (
                  <div
                    key={view.id}
                    className={`group rounded-xl border p-2.5 transition ${
                      isActive
                        ? 'border-[#1DB954]/50 bg-[#1DB954]/10'
                        : 'border-white/5 bg-white/[0.025] hover:border-white/15 hover:bg-white/[0.05]'
                    }`}
                  >
                    {isRenaming ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleCommitRename(view.id);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          className="min-w-0 flex-1 rounded-md border border-[#1DB954] bg-zinc-950 px-2 py-1 text-xs text-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleCommitRename(view.id)}
                          className="rounded-md bg-[#1DB954] p-1 text-zinc-950 hover:bg-[#1ed760]"
                          title="Save name"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingId(null)}
                          className="rounded-md bg-white/10 p-1 text-zinc-300 hover:bg-white/20"
                          title="Cancel"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            onApplyView(view.id);
                            setIsOpen(false);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <span
                            className="h-6 w-6 shrink-0 rounded-lg border border-white/20 shadow-sm"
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
                              {LAYOUT_LABELS[view.card.layoutMode]} ·{' '}
                              {view.exportFormat.toUpperCase()}
                            </div>
                          </div>
                        </button>

                        {/* Row Actions */}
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
                            title="Overwrite with current settings"
                            className="rounded-md p-1.5 text-zinc-500 transition hover:bg-white/10 hover:text-[#1DB954]"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(view.id);
                              setRenameDraft(view.name);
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
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
