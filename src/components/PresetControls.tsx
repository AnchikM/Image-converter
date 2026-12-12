import { useEffect, useRef, useState } from 'react';
import { Bookmark, Check, ChevronDown, Pencil, Trash2, X } from 'lucide-react';
import { formatTranslation, type TranslationSchema } from '../i18n';
import type { SizingMode, UserPreset } from '../types/converter';

interface PresetControlsProps {
  sizingMode: SizingMode;
  activeUserPresetId: string | null;
  isModified: boolean;
  userPresets: UserPreset[];
  disabled?: boolean;
  t: TranslationSchema;
  onSelectBuiltIn: (mode: SizingMode) => void;
  onSelectUserPreset: (preset: UserPreset) => void;
  onSaveNewPreset: (name: string) => void;
  onUpdateActivePreset: () => void;
  onRenameUserPreset: (id: string, nextName: string) => void;
  onDeleteUserPreset: (id: string) => void;
}

export function PresetControls({
  sizingMode,
  activeUserPresetId,
  isModified,
  userPresets,
  disabled = false,
  t,
  onSelectBuiltIn,
  onSelectUserPreset,
  onSaveNewPreset,
  onUpdateActivePreset,
  onRenameUserPreset,
  onDeleteUserPreset,
}: PresetControlsProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isSaveOpen, setIsSaveOpen] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const saveInputRef = useRef<HTMLInputElement | null>(null);

  const activeUserPreset = activeUserPresetId
    ? userPresets.find((p) => p.id === activeUserPresetId) ?? null
    : null;

  useEffect(() => {
    if (!isDropdownOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
        setRenamingId(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsDropdownOpen(false);
        setRenamingId(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDropdownOpen]);

  useEffect(() => {
    if (isSaveOpen) {
      setTimeout(() => saveInputRef.current?.focus(), 20);
    }
  }, [isSaveOpen]);

  const currentTriggerLabel = activeUserPreset
    ? activeUserPreset.name
    : sizingMode === 'original'
      ? t.settings.presetOriginal
      : t.settings.presetCustom;

  const handleConfirmSaveNew = () => {
    const trimmed = newPresetName.trim();
    if (!trimmed) return;
    onSaveNewPreset(trimmed);
    setNewPresetName('');
    setIsSaveOpen(false);
  };

  const handleStartRename = (preset: UserPreset) => {
    setRenamingId(preset.id);
    setRenameDraft(preset.name);
  };

  const handleCommitRename = (id: string) => {
    const trimmed = renameDraft.trim();
    if (trimmed) {
      onRenameUserPreset(id, trimmed);
    }
    setRenamingId(null);
  };

  return (
    <div className="mt-4">
      <div className="flex items-center justify-between gap-2">
        <span className="block text-xs font-medium text-slate-700 dark:text-indigo-100/90">
          {t.settings.presetsLabel}
        </span>
        {activeUserPreset && isModified && (
          <span className="text-[10px] font-medium text-indigo-600 dark:text-sky-300">
            · {t.settings.presetModified}
          </span>
        )}
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <div ref={dropdownRef} className="relative min-w-[150px] flex-1">
          <button
            type="button"
            disabled={disabled}
            aria-haspopup="listbox"
            aria-expanded={isDropdownOpen}
            onClick={() => setIsDropdownOpen((prev) => !prev)}
            className="flex min-h-[38px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/90 bg-white px-3 py-1.5 text-start text-xs font-semibold text-slate-900 transition-colors hover:border-sky-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-indigo-300/25 dark:bg-[#0b132e] dark:text-slate-100 dark:hover:border-sky-300/55"
          >
            <span className="truncate">{currentTriggerLabel}</span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-indigo-600 transition-transform duration-150 dark:text-sky-300 ${
                isDropdownOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {isDropdownOpen && (
            <div
              role="listbox"
              aria-label={t.settings.presetsLabel}
              className="anchikm-surface-solid absolute start-0 z-50 mt-1.5 max-h-72 w-full min-w-[220px] max-w-[calc(100vw-2.5rem)] overflow-y-auto rounded-2xl border border-indigo-300/80 p-1.5 backdrop-blur-md dark:border-indigo-300/30"
            >
              {/* Permanent Built-in Presets */}
              <div className="space-y-0.5">
                <button
                  type="button"
                  role="option"
                  aria-selected={!activeUserPreset && sizingMode === 'original'}
                  onClick={() => {
                    onSelectBuiltIn('original');
                    setIsDropdownOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-start transition-colors ${
                    !activeUserPreset && sizingMode === 'original'
                      ? 'bg-gradient-to-r from-violet-500/14 via-indigo-500/12 to-sky-500/16 text-indigo-900 dark:from-violet-500/24 dark:to-sky-500/24 dark:text-sky-100'
                      : 'text-slate-700 hover:bg-indigo-50/75 dark:text-slate-200 dark:hover:bg-indigo-500/15'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">{t.settings.presetOriginal}</div>
                    <div className="text-[11px] opacity-70">{t.settings.presetOriginalHint}</div>
                  </div>
                  {!activeUserPreset && sizingMode === 'original' && (
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-sky-300"
                      aria-hidden="true"
                    />
                  )}
                </button>

                <button
                  type="button"
                  role="option"
                  aria-selected={!activeUserPreset && sizingMode === 'custom'}
                  onClick={() => {
                    onSelectBuiltIn('custom');
                    setIsDropdownOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-start transition-colors ${
                    !activeUserPreset && sizingMode === 'custom'
                      ? 'bg-gradient-to-r from-violet-500/14 via-indigo-500/12 to-sky-500/16 text-indigo-900 dark:from-violet-500/24 dark:to-sky-500/24 dark:text-sky-100'
                      : 'text-slate-700 hover:bg-indigo-50/75 dark:text-slate-200 dark:hover:bg-indigo-500/15'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">{t.settings.presetCustom}</div>
                    <div className="text-[11px] opacity-70">{t.settings.presetCustomHint}</div>
                  </div>
                  {!activeUserPreset && sizingMode === 'custom' && (
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-sky-300"
                      aria-hidden="true"
                    />
                  )}
                </button>
              </div>

              {/* My Presets group */}
              <div className="my-1.5 border-t border-indigo-200/75 pt-1.5 dark:border-indigo-400/20">
                <div className="px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-indigo-700/80 uppercase dark:text-sky-300/80">
                  {t.settings.myPresetsGroup}
                </div>

                {userPresets.length === 0 ? (
                  <p className="px-2.5 py-1.5 text-[11px] text-slate-500 dark:text-indigo-100/60">
                    {t.settings.noSavedPresets}
                  </p>
                ) : (
                  <div className="space-y-0.5">
                    {userPresets.map((preset) => {
                      const isActive = activeUserPresetId === preset.id;
                      const isRenaming = renamingId === preset.id;
                      const dimsLabel =
                        preset.settings.sizingMode === 'original'
                          ? t.settings.presetOriginal
                          : `${preset.settings.widthInput || t.settings.autoPlaceholder} × ${
                              preset.settings.heightInput || t.settings.autoPlaceholder
                            }`;

                      return (
                        <div
                          key={preset.id}
                          className={`group flex items-center justify-between gap-1.5 rounded-xl px-2 py-1.5 transition-colors ${
                            isActive
                              ? 'bg-gradient-to-r from-violet-500/14 via-indigo-500/12 to-sky-500/16 text-indigo-900 dark:from-violet-500/24 dark:to-sky-500/24 dark:text-sky-100'
                              : 'text-slate-700 hover:bg-indigo-50/75 dark:text-slate-200 dark:hover:bg-indigo-500/15'
                          }`}
                        >
                          {isRenaming ? (
                            <div className="flex flex-1 items-center gap-1">
                              <input
                                type="text"
                                value={renameDraft}
                                autoFocus
                                maxLength={60}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleCommitRename(preset.id);
                                  if (e.key === 'Escape') setRenamingId(null);
                                }}
                                className="min-w-0 flex-1 rounded-lg border border-indigo-400 bg-white px-2 py-1 text-xs text-slate-900 focus:outline-none dark:border-indigo-300/45 dark:bg-[#0b132e] dark:text-slate-100"
                              />
                              <button
                                type="button"
                                onClick={() => handleCommitRename(preset.id)}
                                className="rounded-lg p-1 text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/15"
                                aria-label={t.controls.confirm}
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenamingId(null)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-indigo-500/20"
                                aria-label={t.controls.cancel}
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                role="option"
                                aria-selected={isActive}
                                onClick={() => {
                                  onSelectUserPreset(preset);
                                  setIsDropdownOpen(false);
                                }}
                                className="min-w-0 flex-1 cursor-pointer text-start"
                              >
                                <div className="truncate text-xs font-semibold">{preset.name}</div>
                                <div className="truncate text-[10px] opacity-70 font-mono-tabular">
                                  {dimsLabel} · {preset.settings.outputFormat.toUpperCase()}
                                </div>
                              </button>
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleStartRename(preset);
                                  }}
                                  aria-label={formatTranslation(t.settings.renamePresetAria, {
                                    name: preset.name,
                                  })}
                                  title={formatTranslation(t.settings.renamePresetAria, {
                                    name: preset.name,
                                  })}
                                  className="cursor-pointer rounded-lg p-1 text-slate-400 transition-colors hover:bg-indigo-100 hover:text-indigo-700 dark:text-indigo-200/60 dark:hover:bg-indigo-500/25 dark:hover:text-sky-100"
                                >
                                  <Pencil className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteUserPreset(preset.id);
                                  }}
                                  aria-label={formatTranslation(t.settings.deletePresetAria, {
                                    name: preset.name,
                                  })}
                                  title={formatTranslation(t.settings.deletePresetAria, {
                                    name: preset.name,
                                  })}
                                  className="cursor-pointer rounded-lg p-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-indigo-200/60 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Save Preset button with bookmark icon */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => setIsSaveOpen((prev) => !prev)}
          title={t.settings.savePresetTitle}
          className="inline-flex min-h-[38px] max-w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-indigo-300/75 bg-white px-3 py-1.5 text-xs font-medium text-indigo-900 transition-colors hover:border-sky-400 hover:bg-indigo-50/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-indigo-400/35 dark:bg-indigo-500/12 dark:text-sky-100 dark:hover:bg-indigo-500/20"
        >
          <Bookmark className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-sky-300" aria-hidden="true" />
          <span>{t.settings.savePreset}</span>
        </button>
      </div>

      {/* Compact inline Save/Update Preset bar */}
      {isSaveOpen && (
        <div className="mt-2 rounded-xl border border-indigo-300/75 bg-indigo-50/65 p-2.5 dark:border-indigo-300/25 dark:bg-[#10193c]/90">
          {activeUserPreset && (
            <div className="mb-2 flex items-center justify-between gap-2 border-b border-indigo-200/75 pb-2 dark:border-indigo-400/20">
              <button
                type="button"
                onClick={() => {
                  onUpdateActivePreset();
                  setIsSaveOpen(false);
                }}
                className="inline-flex min-h-[32px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-indigo-300 bg-white px-2.5 py-1 text-xs font-semibold text-indigo-900 transition-colors hover:bg-indigo-50 dark:border-indigo-400/35 dark:bg-indigo-500/15 dark:text-sky-100 dark:hover:bg-indigo-500/25"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="truncate">
                  {formatTranslation(t.settings.updatePreset, { name: activeUserPreset.name })}
                </span>
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 sm:flex-nowrap">
            <input
              ref={saveInputRef}
              type="text"
              value={newPresetName}
              maxLength={60}
              placeholder={t.settings.presetNamePlaceholder}
              onChange={(e) => setNewPresetName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleConfirmSaveNew();
                if (e.key === 'Escape') setIsSaveOpen(false);
              }}
              className="min-h-[34px] min-w-[140px] flex-1 rounded-lg border border-indigo-200/90 bg-white px-2.5 py-1 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-indigo-300/30 dark:bg-[#0b132e] dark:text-slate-100 dark:placeholder:text-indigo-200/45"
            />
            <button
              type="button"
              disabled={!newPresetName.trim()}
              onClick={handleConfirmSaveNew}
              className="anchikm-btn-primary inline-flex min-h-[34px] shrink-0 cursor-pointer items-center justify-center rounded-lg px-3 py-1 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t.settings.saveNewPreset}
            </button>
            <button
              type="button"
              onClick={() => setIsSaveOpen(false)}
              aria-label={t.controls.close}
              className="inline-flex h-[34px] w-[34px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-indigo-100 dark:text-indigo-200/70 dark:hover:bg-indigo-500/20"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
