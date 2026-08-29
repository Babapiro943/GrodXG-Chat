import React, { useState, useEffect } from 'react';
import { UserStatus } from '../../types';
import { getAvatarColor } from '../../utils/avatars';
import { Bot, Sparkles } from 'lucide-react';

interface AvatarDisplayProps {
  photoURL?: string;
  username?: string;
  status?: UserStatus;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  showStatus?: boolean;
  className?: string;
  isAI?: boolean;
}

export const AvatarDisplay: React.FC<AvatarDisplayProps> = ({
  photoURL,
  username = 'U',
  status,
  size = 'md',
  showStatus = false,
  className = '',
  isAI = false,
}) => {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [photoURL]);

  const isAIBot = isAI || username === 'GrodXG_AI' || username === 'GrodXG AI' || username === 'grodxg-ai-bot';
  const avatarOption = getAvatarColor(photoURL || '');
  const initial = username ? username.charAt(0).toUpperCase() : 'G';

  const isRealImageUrl =
    Boolean(photoURL) &&
    !imageError &&
    (photoURL!.startsWith('http://') ||
      photoURL!.startsWith('https://') ||
      photoURL!.startsWith('data:') ||
      photoURL!.startsWith('blob:'));

  const sizeClasses = {
    xs: 'w-6 h-6 text-xs',
    sm: 'w-8 h-8 text-sm',
    md: 'w-10 h-10 text-base',
    lg: 'w-14 h-14 text-xl',
    xl: 'w-20 h-20 text-3xl font-semibold',
    '2xl': 'w-28 h-28 text-4xl font-bold',
  };

  const botIconSizes = {
    xs: 'w-3.5 h-3.5',
    sm: 'w-4.5 h-4.5',
    md: 'w-5.5 h-5.5',
    lg: 'w-7 h-7',
    xl: 'w-10 h-10',
    '2xl': 'w-14 h-14',
  };

  const statusSizeClasses = {
    xs: 'w-2 h-2 border',
    sm: 'w-2.5 h-2.5 border-[1.5px]',
    md: 'w-3 h-3 border-2',
    lg: 'w-4 h-4 border-2',
    xl: 'w-5 h-5 border-[2.5px]',
    '2xl': 'w-6 h-6 border-3',
  };

  const statusColors = {
    online: 'bg-emerald-500',
    idle: 'bg-amber-500',
    dnd: 'bg-rose-500',
    offline: 'bg-slate-400 dark:bg-slate-500',
  };

  return (
    <div id={`avatar-${username}`} className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${sizeClasses[size]} rounded-2xl flex items-center justify-center font-bold shadow-xs select-none overflow-hidden transition-all duration-200`}
        style={
          isRealImageUrl
            ? { backgroundColor: '#1e293b' }
            : isAIBot
            ? {
                background: 'linear-gradient(135deg, #2563EB 0%, #3B82F6 50%, #06B6D4 100%)',
                color: '#FFFFFF',
              }
            : {
                backgroundColor: avatarOption.bgColor,
                color: avatarOption.color,
                border: `1.5px solid ${avatarOption.color}33`,
              }
        }
      >
        {isRealImageUrl ? (
          <img
            src={photoURL}
            alt={username}
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="w-full h-full object-cover rounded-2xl"
          />
        ) : isAIBot ? (
          <Bot className={`${botIconSizes[size]} text-white drop-shadow-xs`} />
        ) : (
          <span>{initial}</span>
        )}
      </div>

      {showStatus && status && !isAIBot && (
        <span
          className={`absolute bottom-0 right-0 rounded-full border-white dark:border-slate-900 ${statusSizeClasses[size]} ${statusColors[status]} transition-colors duration-200 z-1`}
          title={`Durum: ${status}`}
        />
      )}
    </div>
  );
};
