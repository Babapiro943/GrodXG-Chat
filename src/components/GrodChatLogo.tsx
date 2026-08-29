import React from 'react';
import { useBrand } from '../context/BrandContext';

interface GrodChatLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  subtitle?: boolean;
  className?: string;
  customLogoUrl?: string;
}

export const GrodChatLogo: React.FC<GrodChatLogoProps> = ({
  size = 'md',
  showText = true,
  subtitle = true,
  className = '',
  customLogoUrl,
}) => {
  const { brandAssets } = useBrand();
  const activeLogoUrl = customLogoUrl || brandAssets.logoUrl;

  const iconDimensions = {
    sm: 'w-6 h-6',
    md: 'w-9 h-9',
    lg: 'w-12 h-12',
    xl: 'w-16 h-16',
  };

  const titleSizes = {
    sm: 'text-base',
    md: 'text-xl',
    lg: 'text-2xl',
    xl: 'text-3xl',
  };

  const subtitleSizes = {
    sm: 'text-[9px]',
    md: 'text-[11px]',
    lg: 'text-xs',
    xl: 'text-sm',
  };

  return (
    <div id="grodchat-brand-logo" className={`flex items-center gap-3 select-none ${className}`}>
      {/* Central Modern Geometric Emblem or Custom Brand Logo */}
      <div className={`relative flex items-center justify-center ${iconDimensions[size]} shrink-0`}>
        {activeLogoUrl ? (
          <img
            src={activeLogoUrl}
            alt="GrodChat"
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            className="w-full h-full object-contain drop-shadow-sm rounded-xl"
          />
        ) : (
          <svg
            viewBox="0 0 48 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full drop-shadow-sm"
          >
            <defs>
              <linearGradient id="grodGradientPrimary" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
                <stop stopColor="#2563EB" />
                <stop offset="0.5" stopColor="#3B82F6" />
                <stop offset="1" stopColor="#06B6D4" />
              </linearGradient>
            </defs>
            
            {/* Hexagonal Chat Capsule */}
            <path
              d="M24 4L40 13.2376V31.7624L24 41L8 31.7624V13.2376L24 4Z"
              fill="url(#grodGradientPrimary)"
            />
            {/* Inner Chat Dialogue Matrix */}
            <path
              d="M16 18C16 15.7909 17.7909 14 20 14H28C30.2091 14 32 15.7909 32 18V26C32 28.2091 30.2091 30 28 30H22L17 34V30H20C17.7909 30 16 28.2091 16 26V18Z"
              fill="#FFFFFF"
              fillOpacity="0.95"
            />
            {/* Modern GroDXG Node Accent */}
            <circle cx="21" cy="22" r="2" fill="#2563EB" />
            <circle cx="27" cy="22" r="2" fill="#06B6D4" />
          </svg>
        )}
      </div>

      {showText && (
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5 leading-none">
            <span className={`font-bold tracking-tight text-slate-900 dark:text-white ${titleSizes[size]}`}>
              Grod<span className="text-blue-600 dark:text-blue-400">Chat</span>
            </span>
          </div>
          {subtitle && (
            <span className={`font-medium tracking-wider text-slate-400 dark:text-slate-500 uppercase mt-0.5 ${subtitleSizes[size]}`}>
              by GroDXG
            </span>
          )}
        </div>
      )}
    </div>
  );
};
