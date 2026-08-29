import React, { useEffect } from 'react';
import { X, ExternalLink, Download } from 'lucide-react';

interface ImageViewerModalProps {
  imageUrl: string | null;
  caption?: string;
  senderName?: string;
  timestamp?: string;
  onClose: () => void;
}

export const ImageViewerModal: React.FC<ImageViewerModalProps> = ({
  imageUrl,
  caption,
  senderName,
  timestamp,
  onClose,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!imageUrl) return null;

  return (
    <div
      id="image-viewer-modal-backdrop"
      className="fixed inset-0 z-50 flex flex-col items-center justify-between p-3 sm:p-6 bg-black/90 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      {/* Top Bar Controls */}
      <div
        className="w-full max-w-5xl flex items-center justify-between py-2 px-3 text-white select-none z-10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col min-w-0">
          {senderName && (
            <span className="text-sm font-semibold truncate text-slate-100">
              @{senderName}
            </span>
          )}
          {timestamp && (
            <span className="text-xs text-slate-400 font-medium">{timestamp}</span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={imageUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Orijinal Boyutta Aç"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ExternalLink className="w-5 h-5" />
          </a>
          <button
            type="button"
            id="close-image-viewer-btn"
            onClick={onClose}
            aria-label="Kapat"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Image Container */}
      <div
        className="flex-1 flex items-center justify-center w-full max-w-5xl my-auto p-1 sm:p-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={imageUrl}
          alt={caption || 'Sohbet Görseli'}
          referrerPolicy="no-referrer"
          className="max-h-[75vh] sm:max-h-[82vh] max-w-full object-contain rounded-xl shadow-2xl transition-all select-none"
        />
      </div>

      {/* Bottom Caption Bar */}
      {caption && (
        <div
          className="w-full max-w-2xl px-4 py-3 bg-slate-900/80 border border-slate-800 text-white rounded-2xl backdrop-blur-md text-xs sm:text-sm text-center shadow-lg mt-2 select-text"
          onClick={(e) => e.stopPropagation()}
        >
          <p className="whitespace-pre-wrap leading-relaxed">{caption}</p>
        </div>
      )}
    </div>
  );
};
