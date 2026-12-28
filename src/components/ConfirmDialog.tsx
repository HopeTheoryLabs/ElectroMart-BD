import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface ConfirmDialogConfig {
  title: string;
  description: string;
  items?: string[];
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface ConfirmDialogProps {
  config: ConfirmDialogConfig | null;
  busy?: boolean;
  onClose: () => void;
}

export function ConfirmDialog({ config, busy = false, onClose }: ConfirmDialogProps) {
  if (!config) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101214]/65 dark:bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="bg-white dark:bg-[#111317] border border-[#101214] dark:border-[#363C47] rounded-[2px] max-w-md w-full overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-[#D5D7D2] dark:border-[#252932] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle
              className={`w-4 h-4 shrink-0 ${
                config.destructive
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-[#C93E0E] dark:text-[#FF6428]'
              }`}
              aria-hidden="true"
            />
            <h2
              id="confirm-dialog-title"
              className="text-base font-bold text-[#101214] dark:text-[#F3F4F6] tracking-tight truncate"
            >
              {config.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close confirmation dialog"
            className="w-8 h-8 flex items-center justify-center text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-white border border-transparent hover:border-[#D5D7D2] dark:hover:border-[#2E3440] rounded-[2px] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-sm text-[#5A6068] dark:text-[#9198A4] leading-relaxed">
            {config.description}
          </p>

          {config.items && config.items.length > 0 && (
            <div className="bg-[#F2F2EF] dark:bg-[#181B20] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] p-3.5 max-h-40 overflow-y-auto">
              <ul className="space-y-1.5 text-xs text-[#101214] dark:text-[#E5E7EB] font-mono">
                {config.items.map((item, idx) => (
                  <li key={idx} className="truncate">
                    — {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="h-10 px-4 text-xs font-semibold text-[#101214] dark:text-[#E5E7EB] bg-white dark:bg-[#181B20] border border-[#B8BCB5] dark:border-[#363C47] rounded-[2px] hover:bg-[#F2F2EF] dark:hover:bg-[#22262E] transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={config.onConfirm}
              disabled={busy}
              className={`h-10 px-5 text-xs font-bold rounded-[2px] transition-colors whitespace-nowrap ${
                config.destructive
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-[#F2541B] text-[#101214] hover:bg-[#ff6428]'
              } disabled:opacity-60`}
            >
              {busy ? 'Processing…' : config.confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
