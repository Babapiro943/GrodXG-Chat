import React, { useEffect } from 'react';
import { useBrand } from '../../context/BrandContext';
import { X, ShieldCheck } from 'lucide-react';

export const VerifiedModal: React.FC = () => {
  const { verifiedModalOpen, verifiedAccountName, closeVerifiedModal, brandAssets } = useBrand();

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && verifiedModalOpen) {
        closeVerifiedModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [verifiedModalOpen, closeVerifiedModal]);

  if (!verifiedModalOpen) return null;

  return (
    <div
      id="verified-badge-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150 select-none"
      onClick={closeVerifiedModal}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        id="verified-badge-modal-card"
        className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl relative transition-all animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button in top right */}
        <button
          type="button"
          id="close-verified-modal-btn"
          onClick={closeVerifiedModal}
          aria-label="Kapat"
          className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Content */}
        <div className="flex flex-col items-center text-center space-y-4 pt-2">
          {/* Centered Verified Badge Graphic */}
          <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900/50 flex items-center justify-center shadow-xs">
            {brandAssets.verifiedBadgeUrl ? (
              <img
                src={brandAssets.verifiedBadgeUrl}
                alt="GrodXG Verified"
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                className="w-10 h-10 object-contain pointer-events-none"
              />
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-10 h-10 text-blue-500"
              >
                <path
                  d="M12 2L14.7 4.7L18.5 4.5L19.5 8.2L23 9.8L22 13.5L23.8 16.8L20.5 18.8L19.5 22.5L15.8 21.8L13.5 24.5L12 21.5L10.5 24.5L8.2 21.8L4.5 22.5L3.5 18.8L0.2 16.8L2 13.5L1 9.8L4.5 8.2L5.5 4.5L9.3 4.7L12 2Z"
                  fill="#3B82F6"
                />
                <path
                  d="M8.5 12.5L10.8 14.8L15.5 9.8"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </div>

          {/* Title */}
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center justify-center gap-1.5">
              <span>GrodXG Verified</span>
            </h3>
            {verifiedAccountName && verifiedAccountName !== 'GrodXG' && (
              <p className="text-xs text-blue-600 dark:text-blue-400 font-semibold mt-0.5">
                @{verifiedAccountName}
              </p>
            )}
          </div>

          {/* Verification Description Text */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800">
            <p className="text-xs text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
              Bu hesap GrodXG tarafından doğrulanmış resmi bir hesaptır.
            </p>
          </div>

          {/* Action button */}
          <button
            type="button"
            id="dismiss-verified-modal-btn"
            onClick={closeVerifiedModal}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-all cursor-pointer"
          >
            Anladım
          </button>
        </div>
      </div>
    </div>
  );
};
