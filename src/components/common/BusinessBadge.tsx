import React from 'react';
import { Building2 } from 'lucide-react';

interface BusinessBadgeProps {
  category?: string;
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
}

export const BusinessBadge: React.FC<BusinessBadgeProps> = ({
  category,
  size = 'sm',
  showLabel = true,
  className = '',
}) => {
  const sizeConfig = {
    xs: {
      container: 'px-1.5 py-0.5 text-[9px] gap-1',
      icon: 'w-2.5 h-2.5',
    },
    sm: {
      container: 'px-2 py-0.5 text-[10px] gap-1',
      icon: 'w-3 h-3',
    },
    md: {
      container: 'px-2.5 py-1 text-xs gap-1.5',
      icon: 'w-3.5 h-3.5',
    },
  };

  const currentSize = sizeConfig[size];

  return (
    <span
      id="business-account-badge"
      title={category ? `İşletme Hesabı • ${category}` : 'İşletme Hesabı'}
      className={`inline-flex items-center rounded-full font-medium bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 shrink-0 select-none ${currentSize.container} ${className}`}
    >
      <Building2 className={`${currentSize.icon} shrink-0 text-emerald-600 dark:text-emerald-400`} />
      {showLabel && <span>İşletme Hesabı</span>}
      {category && showLabel && (
        <>
          <span className="opacity-40">•</span>
          <span className="opacity-90 truncate max-w-[120px]">{category}</span>
        </>
      )}
    </span>
  );
};
