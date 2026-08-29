import React from 'react';
import { useBrand } from '../../context/BrandContext';

interface VerifiedBadgeProps {
  isVerified?: boolean;
  badgeType?: 'gold' | 'blue' | 'gray' | 'metallic';
  subtitle?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  accountName?: string;
  className?: string;
}

export const VerifiedBadge: React.FC<VerifiedBadgeProps> = ({
  isVerified = true,
  badgeType,
  subtitle,
  size = 'sm',
  accountName = 'GrodXG',
  className = '',
}) => {
  const { brandAssets, openVerifiedModal } = useBrand();

  if (isVerified === false) {
    return null;
  }

  const sizeClasses = {
    xs: 'w-3.5 h-3.5',
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6',
  };

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    openVerifiedModal(accountName);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    openVerifiedModal(accountName);
  };

  return (
    <span
      role="button"
      tabIndex={0}
      id={`verified-badge-${accountName}`}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          openVerifiedModal(accountName);
        }
      }}
      title="Doğrulanmış Hesap - Bilgi için tıklayın"
      aria-label="Doğrulanmış Hesap"
      className={`inline-flex items-center justify-center shrink-0 cursor-pointer focus:outline-hidden hover:scale-110 active:scale-95 transition-transform select-none ${className}`}
    >
      {brandAssets.verifiedBadgeUrl ? (
        <img
          src={brandAssets.verifiedBadgeUrl}
          alt="Verified"
          draggable={false}
          onContextMenu={(e) => e.preventDefault()}
          className={`${sizeClasses[size]} object-contain pointer-events-none drop-shadow-2xs`}
        />
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`${sizeClasses[size]} drop-shadow-2xs`}
        >
          <path
            d="M12 2L14.7 4.7L18.5 4.5L19.5 8.2L23 9.8L22 13.5L23.8 16.8L20.5 18.8L19.5 22.5L15.8 21.8L13.5 24.5L12 21.5L10.5 24.5L8.2 21.8L4.5 22.5L3.5 18.8L0.2 16.8L2 13.5L1 9.8L4.5 8.2L5.5 4.5L9.3 4.7L12 2Z"
            fill="#3B82F6"
          />
          <path
            d="M8.5 12.5L10.8 14.8L15.5 9.8"
            stroke="white"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </span>
  );
};
