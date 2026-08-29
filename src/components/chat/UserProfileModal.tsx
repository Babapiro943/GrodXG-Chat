import React from 'react';
import { UserProfile } from '../../types';
import { AvatarDisplay } from '../common/AvatarDisplay';
import { VerifiedBadge } from '../common/VerifiedBadge';
import { BusinessBadge } from '../common/BusinessBadge';
import { formatLastSeen } from '../../utils/dateUtils';
import { GRODXG_AI_UID } from '../../services/brandService';
import {
  X,
  User,
  MessageSquare,
  Calendar,
  Sparkles,
  Bot,
  Info,
  ShieldCheck,
  Building2,
  Tag,
} from 'lucide-react';

interface UserProfileModalProps {
  user: UserProfile | null;
  isOpen: boolean;
  onClose: () => void;
  onStartChat: (user: UserProfile) => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  user,
  isOpen,
  onClose,
  onStartChat,
}) => {
  if (!isOpen || !user) return null;

  const isAI = Boolean(user.isAI || user.uid === GRODXG_AI_UID || user.username === 'GrodXG_AI');
  const isBusiness = Boolean(user.accountType === 'business');
  const isUserOnline = isAI ? true : Boolean(user.isOnline || user.status === 'online');
  const presenceText = isAI ? 'AI Asistanı • Çevrimiçi' : formatLastSeen(user.lastSeen, isUserOnline);

  const formattedJoinDate = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString('tr-TR', {
        month: 'long',
        year: 'numeric',
      })
    : '';

  return (
    <div
      id="user-profile-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        id="user-profile-modal-card"
        className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            {isAI ? (
              <Sparkles className="w-4 h-4 text-cyan-500" />
            ) : isBusiness ? (
              <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            )}
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {isAI ? 'GrodXG AI Profili' : isBusiness ? 'İşletme Profili' : 'Kullanıcı Profili'}
            </h3>
          </div>
          <button
            type="button"
            id="close-user-profile-btn"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          {/* Avatar and Basic Info */}
          <div className="flex flex-col items-center text-center space-y-2">
            <AvatarDisplay
              photoURL={user.photoURL}
              username={user.username}
              size="xl"
              status={isAI ? undefined : isUserOnline ? 'online' : 'offline'}
              showStatus={!isAI}
              isAI={isAI}
            />
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                <h4 className="text-base font-bold text-slate-900 dark:text-white">
                  {isAI
                    ? 'GrodXG AI'
                    : isBusiness && user.businessName
                    ? user.businessName
                    : `@${user.username}`}
                </h4>
                {(user.isVerified || isAI) && (
                  <VerifiedBadge
                    isVerified={user.isVerified || isAI}
                    badgeType={user.verifiedBadgeType}
                    subtitle={user.subtitle}
                    size="sm"
                    accountName={isAI ? 'GrodXG_AI' : user.username}
                  />
                )}
              </div>

              {isBusiness && (
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  İşletme Hesabı
                </span>
              )}
            </div>

            {/* Subtitle if AI or special account */}
            {isAI && (
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 text-xs font-semibold">
                <Bot className="w-3 h-3" />
                <span>AI Asistanı</span>
              </div>
            )}

            {/* Online / Last Seen status (Users only) */}
            {!isAI && (
              <div className="flex items-center gap-1.5 text-xs">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isUserOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                  }`}
                />
                <span
                  className={`font-medium ${
                    isUserOnline
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {presenceText}
                </span>
              </div>
            )}
          </div>

          {/* Bio */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800/80">
            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400 block mb-1">
              {isBusiness ? 'İşletme Açıklaması' : 'Hakkında'}
            </span>
            <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
              {isAI
                ? '«Yapay zekâ tarafından oluşturulan yanıtlar verir. Yanıtlar hatalı olabilir.»'
                : user.bio || (isBusiness ? 'İşletme açıklaması bulunmuyor.' : 'Hakkında bilgisi bulunmuyor.')}
            </p>
          </div>

          {/* AI Notice / System Account indicator */}
          {isAI && (
            <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-start gap-2 text-[11px] text-cyan-800 dark:text-cyan-300">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>GrodXG AI sistem tarafından yönetilen resmi yapay zekâ hesabıdır.</span>
            </div>
          )}

          {/* Join Date */}
          {!isAI && formattedJoinDate && (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 px-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>{formattedJoinDate} tarihinde katıldı</span>
            </div>
          )}

          {/* Start Chat Action */}
          <button
            type="button"
            id="start-chat-from-profile-btn"
            onClick={() => {
              onClose();
              onStartChat(user);
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-[0.99]"
          >
            <MessageSquare className="w-4 h-4" />
            <span>{isAI ? 'GrodXG AI ile Sohbet Et' : 'Sohbet Başlat'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
