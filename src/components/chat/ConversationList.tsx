import React, { useState, useMemo } from 'react';
import { Conversation, UserProfile } from '../../types';
import { AvatarDisplay } from '../common/AvatarDisplay';
import { VerifiedBadge } from '../common/VerifiedBadge';
import { BusinessBadge } from '../common/BusinessBadge';
import { GRODXG_AI_UID } from '../../services/brandService';
import { formatConversationTime } from '../../utils/dateUtils';
import { MessageSquare, Search, Loader2, Check, CheckCheck, Users, Plus } from 'lucide-react';

interface ConversationListProps {
  conversations: Conversation[];
  currentUserId: string;
  selectedConversationId: string | null;
  onSelectConversation: (conversation: Conversation) => void;
  loading: boolean;
  onNavigateToUsers?: () => void;
  registeredUsers?: UserProfile[];
  onOpenCreateGroup?: () => void;
}

export const ConversationList: React.FC<ConversationListProps> = ({
  conversations,
  currentUserId,
  selectedConversationId,
  onSelectConversation,
  loading,
  onNavigateToUsers,
  registeredUsers,
  onOpenCreateGroup,
}) => {
  const [filterQuery, setFilterQuery] = useState('');

  // Map of registered users for real-time presence synchronization
  const usersMap = useMemo(() => {
    const map: Record<string, UserProfile> = {};
    if (registeredUsers) {
      for (const u of registeredUsers) {
        map[u.uid] = u;
      }
    }
    return map;
  }, [registeredUsers]);

  // Strictly sort conversations by latest activity (updatedAt or lastMessage.createdAt descending)
  const sortedConversations = [...conversations].sort((a, b) => {
    const timeA = new Date(a.updatedAt || a.lastMessage?.createdAt || 0).getTime();
    const timeB = new Date(b.updatedAt || b.lastMessage?.createdAt || 0).getTime();
    return timeB - timeA;
  });

  // Filter conversations by participant username, group name, or last message
  const filteredConversations = sortedConversations.filter((conv) => {
    if (!filterQuery.trim()) return true;
    const query = filterQuery.toLowerCase().trim();

    if (conv.isGroup) {
      const groupNameMatch = (conv.groupName || '').toLowerCase().includes(query);
      const textMatch = (conv.lastMessage?.text || conv.lastMessageText || '').toLowerCase().includes(query);
      return groupNameMatch || textMatch;
    }

    // Find other participant info
    const otherParticipantId = conv.participants.find((p) => p !== currentUserId);
    const otherInfo = otherParticipantId && conv.participantsInfo ? conv.participantsInfo[otherParticipantId] : null;
    const usernameMatch = (otherInfo?.username || '').toLowerCase().includes(query);
    const textMatch = (conv.lastMessage?.text || conv.lastMessageText || '').toLowerCase().includes(query);

    return usernameMatch || textMatch;
  });

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
      </div>
    );
  }

  return (
    <div id="conversation-list-container" className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Search & Action Bar */}
      <div className="p-3 border-b border-slate-100 dark:border-slate-800/80 space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              id="search-conversations-input"
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Sohbetlerde ara..."
              className="w-full pl-8.5 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>

          {onOpenCreateGroup && (
            <button
              type="button"
              id="create-group-btn"
              onClick={onOpenCreateGroup}
              className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1 shadow-2xs transition-colors shrink-0 cursor-pointer"
              title="Yeni Grup Oluştur"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Grup</span>
            </button>
          )}
        </div>
      </div>

      {/* Conversations Scroll View */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100/60 dark:divide-slate-800/40">
        {conversations.length === 0 ? (
          /* Empty State */
          <div
            id="empty-conversations-state"
            className="h-full flex flex-col items-center justify-center p-6 text-center"
          >
            <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-3">
              <MessageSquare className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1">
              Henüz sohbetiniz yok
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mb-4">
              Kullanıcılar sekmesinden bir kullanıcı bularak sohbet başlatabilir veya yeni bir grup oluşturabilirsiniz.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              {onOpenCreateGroup && (
                <button
                  type="button"
                  onClick={onOpenCreateGroup}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Grup Oluştur</span>
                </button>
              )}
              {onNavigateToUsers && (
                <button
                  type="button"
                  id="empty-go-to-users-btn"
                  onClick={onNavigateToUsers}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Kullanıcıları Görüntüle
                </button>
              )}
            </div>
          </div>
        ) : filteredConversations.length === 0 ? (
          /* Search Empty State */
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            "{filterQuery}" ile eşleşen sohbet bulunamadı.
          </div>
        ) : (
          filteredConversations.map((conv) => {
            const isGroup = Boolean(conv.isGroup);
            const isSelected = selectedConversationId === conv.id;
            const unreadCount = (conv.unreadCount && conv.unreadCount[currentUserId]) || 0;
            const lastMessage = conv.lastMessage;
            const lastMessageTime = lastMessage?.createdAt || conv.lastMessageAt || conv.updatedAt;

            if (isGroup) {
              const groupName = conv.groupName || 'Sohbet Grubu';
              const groupPhoto = conv.groupPhotoURL;
              const senderName = lastMessage?.senderId === currentUserId ? 'Siz' : (lastMessage?.senderUsername || '');
              let lastMsgText = lastMessage?.text || conv.lastMessageText || 'Grup oluşturuldu';
              if (lastMessage?.isDeleted) {
                lastMsgText = 'Bu mesaj silindi.';
              } else if (lastMessage?.imageUrl && !lastMessage.text) {
                lastMsgText = '📷 Fotoğraf';
              }
              const formattedLastText = senderName ? `${senderName}: ${lastMsgText}` : lastMsgText;

              return (
                <button
                  key={conv.id}
                  id={`conversation-item-${conv.id}`}
                  type="button"
                  onClick={() => onSelectConversation(conv)}
                  className={`w-full p-3 flex items-center gap-3 text-left transition-colors cursor-pointer relative group ${
                    isSelected
                      ? 'bg-blue-50/80 dark:bg-blue-950/40 border-l-3 border-blue-600'
                      : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="relative shrink-0">
                    {groupPhoto ? (
                      <div className="w-10 h-10 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 dark:border-slate-800">
                        <img src={groupPhoto} alt={groupName} className="w-full h-full object-cover" />
                      </div>
                    ) : (
                      <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                        <Users className="w-5 h-5" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {groupName}
                        </span>
                        <span className="px-1.5 py-0.2 bg-slate-100 dark:bg-slate-800 text-slate-500 text-[10px] rounded-md font-semibold shrink-0">
                          Grup
                        </span>
                      </div>
                      {lastMessageTime && (
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 shrink-0 font-medium">
                          {formatConversationTime(lastMessageTime)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center min-w-0 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        <span className={`truncate ${unreadCount > 0 ? 'font-semibold text-slate-800 dark:text-slate-200' : ''}`}>
                          {formattedLastText}
                        </span>
                      </div>

                      {/* Red Unread Count Badge */}
                      {unreadCount > 0 && (
                        <span
                          id={`unread-badge-${conv.id}`}
                          className="min-w-5 h-5 px-1.5 rounded-full bg-red-600 dark:bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0 shadow-xs ring-2 ring-white dark:ring-slate-900 animate-in zoom-in-75 duration-150"
                        >
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            }

            // 1-on-1 Conversation Item
            const otherParticipantId = conv.participants.find((p) => p !== currentUserId) || '';
            const liveUser = usersMap[otherParticipantId];
            const otherInfo = liveUser || (conv.participantsInfo ? conv.participantsInfo[otherParticipantId] : null);

            const isTyping = Boolean(
              conv.typing &&
                conv.typing[otherParticipantId] &&
                Date.now() - conv.typing[otherParticipantId] < 4000
            );

            const displayUsername = liveUser?.username || otherInfo?.username || 'Kullanıcı';
            const displayAvatar = liveUser?.photoURL || otherInfo?.photoURL || '';
            const isOnline = Boolean(
              liveUser
                ? (liveUser.isOnline || liveUser.status === 'online')
                : (otherInfo?.isOnline || otherInfo?.status === 'online')
            );

            let lastMessageText = lastMessage?.text || conv.lastMessageText || 'Sohbet başlatıldı';
            if (lastMessage?.isDeleted) {
              lastMessageText = 'Bu mesaj silindi.';
            } else if (lastMessage?.imageUrl && !lastMessage.text) {
              lastMessageText = '📷 Fotoğraf';
            }
            const isMineLastMessage = lastMessage?.senderId === currentUserId;
            const isAIBot =
              otherParticipantId === GRODXG_AI_UID ||
              displayUsername === 'GrodXG_AI' ||
              displayUsername === 'GrodXG AI' ||
              Boolean(liveUser?.isAI || (otherInfo as any)?.isAI);

            return (
              <button
                key={conv.id}
                id={`conversation-item-${conv.id}`}
                type="button"
                onClick={() => onSelectConversation(conv)}
                className={`w-full p-3 flex items-center gap-3 text-left transition-colors cursor-pointer relative group ${
                  isSelected
                    ? 'bg-blue-50/80 dark:bg-blue-950/40 border-l-3 border-blue-600'
                    : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                }`}
              >
                <AvatarDisplay
                  photoURL={displayAvatar}
                  username={displayUsername}
                  size="md"
                  status={isAIBot ? undefined : isOnline ? 'online' : 'offline'}
                  showStatus={!isAIBot}
                  isAI={isAIBot}
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        @{displayUsername}
                      </span>
                      <VerifiedBadge
                        isVerified={isAIBot || Boolean(liveUser?.isVerified ?? otherInfo?.isVerified)}
                        badgeType={liveUser?.verifiedBadgeType ?? otherInfo?.verifiedBadgeType}
                        subtitle={liveUser?.subtitle ?? otherInfo?.subtitle}
                        size="xs"
                        accountName={displayUsername}
                      />
                    </div>
                    {lastMessageTime && (
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 shrink-0 font-medium">
                        {formatConversationTime(lastMessageTime)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    {isTyping ? (
                      <span className="text-[11px] text-blue-600 dark:text-blue-400 font-medium truncate flex items-center gap-1 animate-pulse">
                        <span>yazıyor...</span>
                      </span>
                    ) : (
                      <div className="flex items-center min-w-0 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {isMineLastMessage && lastMessage && (
                          <span
                            title={
                              lastMessage.status === 'read'
                                ? 'Okundu (Mavi ✓✓)'
                                : lastMessage.status === 'delivered'
                                ? 'Teslim Edildi (✓✓)'
                                : 'Gönderildi (✓)'
                            }
                            className="mr-1 inline-flex items-center shrink-0"
                          >
                            {lastMessage.status === 'read' ? (
                              <CheckCheck className="w-3.5 h-3.5 text-sky-500 stroke-[2.5]" />
                            ) : lastMessage.status === 'delivered' ? (
                              <CheckCheck className="w-3.5 h-3.5 text-slate-400 stroke-2" />
                            ) : (
                              <Check className="w-3.5 h-3.5 text-slate-400 stroke-2" />
                            )}
                          </span>
                        )}
                        <span className={`truncate ${unreadCount > 0 ? 'font-semibold text-slate-800 dark:text-slate-200' : ''}`}>
                          {lastMessageText}
                        </span>
                      </div>
                    )}

                    {/* Red Unread Count Badge */}
                    {unreadCount > 0 && (
                      <span
                        id={`unread-badge-${conv.id}`}
                        className="min-w-5 h-5 px-1.5 rounded-full bg-red-600 dark:bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0 shadow-xs ring-2 ring-white dark:ring-slate-900 animate-in zoom-in-75 duration-150"
                      >
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
