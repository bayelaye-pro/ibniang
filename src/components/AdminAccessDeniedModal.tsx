import { useEffect } from 'react';
import { LogOut, ShieldAlert, X } from 'lucide-react';

interface AdminAccessDeniedModalProps {
  isOpen: boolean;
  userEmail?: string | null;
  onClose: () => void;
  onSignOut?: () => void;
}

export function AdminAccessDeniedModal({
  isOpen,
  userEmail,
  onClose,
  onSignOut,
}: AdminAccessDeniedModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="admin-access-denied-title"
      aria-describedby="admin-access-denied-message"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
      onClick={onClose}
    >
      <div
        data-testid="admin-access-denied-modal"
        className="w-full max-w-md rounded-xl bg-white p-6 text-slate-900 shadow-2xl border border-slate-200 space-y-4"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-red-50 border border-red-200 text-red-700 shrink-0">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="admin-access-denied-title"
                className="font-display text-lg font-semibold text-slate-900"
              >
                Accès refusé
              </h2>
              <p
                id="admin-access-denied-message"
                className="mt-1 text-sm text-slate-700 leading-relaxed"
              >
                Vous ne disposez pas des droits d&apos;accès requis pour ouvrir cette page.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {userEmail && (
          <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            Compte connecté : <strong className="font-medium text-slate-800">{userEmail}</strong>
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Se déconnecter</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="px-5 py-2 min-h-[40px] text-sm font-semibold text-white bg-[#0b2247] hover:bg-[#1e3a8a] rounded-lg transition-colors cursor-pointer"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
