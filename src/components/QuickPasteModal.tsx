import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardPaste, Eraser, X } from 'lucide-react';
import type { DayConfig, DayIndex } from '../types/opname';

interface QuickPasteModalProps {
  days: [DayConfig, DayConfig, DayConfig];
  defaultDay: DayIndex;
  onClose: () => void;
  onApply: (params: {
    rawText: string;
    mode: 'replace' | 'append';
    targetDay: DayIndex;
  }) => void;
}

export const QuickPasteModal: React.FC<QuickPasteModalProps> = ({
  days,
  defaultDay,
  onClose,
  onApply,
}) => {
  const [rawText, setRawText] = useState('');
  const [mode, setMode] = useState<'replace' | 'append'>('replace');
  const [targetDay, setTargetDay] = useState<DayIndex>(defaultDay);
  const [clipboardError, setClipboardError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const lineCount = useMemo(() => {
    return rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0).length;
  }, [rawText]);

  const handleReadClipboard = async () => {
    setClipboardError(null);
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setClipboardError('Clipboard kosong. Silakan salin daftar MSKU terlebih dahulu.');
        return;
      }
      setRawText(text);
    } catch {
      setClipboardError('Browser memblokir akses clipboard otomatis. Tekan Ctrl+V di kotak di bawah.');
      textareaRef.current?.focus();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px] no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-paste-title"
    >
      <div className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 shrink-0">
              <ClipboardPaste className="w-4 h-4" />
            </div>
            <div>
              <h2 id="quick-paste-title" className="text-sm font-bold text-slate-900">
                Tempel Cepat Data SKU / MSKU
              </h2>
              <p className="text-xs text-slate-500">
                Salin kolom MSKU dari Excel (atau format MSKU + Stok) lalu tempel di sini.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Tutup dialog tempel cepat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => void handleReadClipboard()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>Ambil dari Clipboard</span>
            </button>

            <div className="flex items-center gap-2">
              {rawText && (
                <button
                  type="button"
                  onClick={() => setRawText('')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Bersihkan</span>
                </button>
              )}
              <span className="text-xs text-slate-500 tabular-nums">{lineCount} baris siap masuk</span>
            </div>
          </div>

          {clipboardError && (
            <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              {clipboardError}
            </div>
          )}

          <label htmlFor="quick-paste-input" className="sr-only">
            Daftar MSKU atau data stok yang akan ditempel
          </label>
          <textarea
            id="quick-paste-input"
            ref={textareaRef}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={8}
            placeholder={
              'Tempel daftar MSKU di sini (Ctrl+V)...\n\nContoh 1 kolom (MSKU saja):\nMSKU-L2-001\nMSKU-L2-002\n\nAtau salin 2-3 kolom langsung dari Excel:\nMSKU-L2-001\t48\t48\nMSKU-L2-002\t35\t33'
            }
            className="w-full px-3 py-2.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1">
                Mode Penempatan
              </span>
              <div
                role="group"
                aria-label="Mode penempatan data"
                className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => setMode('replace')}
                  aria-pressed={mode === 'replace'}
                  className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors ${mode === 'replace'
                    ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-300'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  Ganti Isi Tabel
                </button>
                <button
                  type="button"
                  onClick={() => setMode('append')}
                  aria-pressed={mode === 'append'}
                  className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors ${mode === 'append'
                    ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-300'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  Tambahkan
                </button>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1">
                Jika Ada Angka Stok, Masuk ke Tgl
              </span>
              <div
                role="group"
                aria-label="Pilih kolom tanggal tujuan"
                className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg"
              >
                {days.map((d, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setTargetDay(idx as DayIndex)}
                    aria-pressed={targetDay === idx}
                    className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors truncate ${targetDay === idx
                      ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-300'
                      : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    {d.label ? `Tgl ${d.label}` : `Hari ${idx + 1}`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-slate-200 bg-slate-50/70">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={lineCount === 0}
            onClick={() => onApply({ rawText, mode, targetDay })}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>Masukkan ke Template ({lineCount})</span>
          </button>
        </div>
      </div>
    </div>
  );
};
