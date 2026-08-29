import React from 'react';
import { Bot, Sparkles } from 'lucide-react';
import { AvatarDisplay } from '../common/AvatarDisplay';
import { useBrand } from '../../context/BrandContext';

interface AIThinkingShimmerProps {
  photoURL?: string;
}

export const AIThinkingShimmer: React.FC<AIThinkingShimmerProps> = ({ photoURL }) => {
  const { brandAssets } = useBrand();
  const avatarUrl = photoURL || brandAssets.aiPhotoUrl;

  return (
    <div
      id="ai-thinking-indicator"
      className="flex items-end gap-2 justify-start animate-in fade-in duration-200"
    >
      <AvatarDisplay
        photoURL={avatarUrl}
        username="GrodXG_AI"
        size="xs"
        isAI
      />

      <div className="relative overflow-hidden rounded-2xl rounded-bl-xs bg-linear-to-r from-blue-900/10 via-cyan-900/20 to-blue-900/10 dark:from-slate-800 dark:via-slate-750 dark:to-slate-800 border border-blue-200/60 dark:border-blue-800/50 px-4 py-2.5 shadow-2xs">
        {/* Shimmer sweep overlay */}
        <div className="absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/30 dark:via-cyan-400/20 to-transparent animate-shimmer pointer-events-none" />

        <div className="relative flex items-center gap-2 text-xs">
          <Sparkles className="w-3.5 h-3.5 text-cyan-500 animate-spin" style={{ animationDuration: '3s' }} />
          <span className="font-semibold bg-linear-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent dark:from-blue-400 dark:to-cyan-300 tracking-wide">
            GrodXG AI düşünüyor...
          </span>
          <span className="inline-flex gap-1 items-center ml-1">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-bounce" style={{ animationDelay: '150ms' }} />
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-bounce" style={{ animationDelay: '300ms' }} />
          </span>
        </div>
      </div>
    </div>
  );
};
