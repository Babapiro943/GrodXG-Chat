import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Conversation, UserProfile, SettingsTab } from '../../types';
import {
  subscribeToUserConversations,
  getOrCreateConversation,
  markConversationAsRead,
} from '../../services/chatService';
import { subscribeToAllRegisteredUsers } from '../../config/firebase';
import { ConversationList } from '../chat/ConversationList';
import { ChatWindow } from '../chat/ChatWindow';
import { UserProfileModal } from '../chat/UserProfileModal';
import { CreateGroupModal } from '../chat/CreateGroupModal';
import { AvatarDisplay } from '../common/AvatarDisplay';
import { VerifiedBadge } from '../common/VerifiedBadge';
import { GRODXG_AI_UID } from '../../services/brandService';
import { formatLastSeen } from '../../utils/dateUtils';
import {
  MessageSquare,
  Users,
  Search,
  CheckCircle2,
  Inbox,
  LogOut,
  UserPlus,
  ArrowRight,
  ShieldCheck,
  Send,
  Loader2,
  Plus,
} from 'lucide-react';

interface HomeDashboardProps {
  onOpenProfile: () => void;
  onOpenEditProfile: () => void;
  onOpenSettings: (tab?: SettingsTab) => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  onOpenProfile,
  onOpenEditProfile,
  onOpenSettings,
}) => {
  const { user, logout } = useAuth();

  // Active view tab: 'chats' or 'users'
  const [activeTab, setActiveTab] = useState<'chats' | 'users'>('chats');

  // Conversations state
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [activeRecipient, setActiveRecipient] = useState<UserProfile | null>(null);

  // Users state
  const [registeredUsers, setRegisteredUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userSearchQuery, setUserSearchQuery] = useState('');

  // Modals state
  const [inspectingUser, setInspectingUser] = useState<UserProfile | null>(null);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);

  // Mobile navigation view state
  const [mobileShowChat, setMobileShowChat] = useState(false);

  // Subscribe to real-time conversations
  useEffect(() => {
    if (!user?.uid) return;
    setLoadingConversations(true);

    const unsubscribe = subscribeToUserConversations(user.uid, (updatedConversations) => {
      setConversations(updatedConversations);
      setLoadingConversations(false);

      // If a conversation is currently selected, keep its latest data synced
      setSelectedConversation((current) => {
        if (!current) return null;
        const matching = updatedConversations.find((c) => c.id === current.id);
        return matching || current;
      });
    });

    return () => unsubscribe();
  }, [user?.uid]);

  // Subscribe to real-time users list
  useEffect(() => {
    if (!user?.uid) return;
    setLoadingUsers(true);

    const unsubscribe = subscribeToAllRegisteredUsers(user.uid, (users) => {
      setRegisteredUsers(users);
      setLoadingUsers(false);

      // If active recipient is among the updated users, sync their status
      setActiveRecipient((current) => {
        if (!current) return null;
        const updated = users.find((u) => u.uid === current.uid);
        return updated || current;
      });
    });

    return () => unsubscribe();
  }, [user?.uid]);

  if (!user) return null;

  // Handle selecting a conversation from the conversation list
  const handleSelectConversation = (conv: Conversation) => {
    setSelectedConversation(conv);

    // Optimistically reset unread count for current user in state immediately
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conv.id
          ? {
              ...c,
              unreadCount: {
                ...c.unreadCount,
                [user.uid]: 0,
              },
            }
          : c
      )
    );

    // Persist unread status update to Firestore & LocalStorage
    markConversationAsRead(conv.id, user.uid);

    const otherId = conv.participants.find((p) => p !== user.uid) || '';
    const otherFromInfo = conv.participantsInfo ? conv.participantsInfo[otherId] : null;
    const otherFromDirectory = registeredUsers.find((u) => u.uid === otherId);

    if (otherFromDirectory) {
      setActiveRecipient(otherFromDirectory);
    } else if (otherFromInfo) {
      setActiveRecipient({
        uid: otherId,
        username: otherFromInfo.username,
        usernameLower: (otherFromInfo.username || '').toLowerCase(),
        email: '',
        photoURL: otherFromInfo.photoURL || '',
        bio: '',
        createdAt: '',
        status: (otherFromInfo as any).status || (otherFromInfo.isOnline ? 'online' : 'offline'),
        isOnline: otherFromInfo.isOnline,
        lastSeen: otherFromInfo.lastSeen,
        isVerified: otherFromInfo.isVerified,
        verifiedBadgeType: otherFromInfo.verifiedBadgeType,
        subtitle: otherFromInfo.subtitle,
      });
    }

    setMobileShowChat(true);
  };

  // Handle starting a 1-on-1 chat with a user
  const handleStartChatWithUser = async (targetUser: UserProfile) => {
    try {
      const conv = await getOrCreateConversation(user, targetUser);
      setSelectedConversation(conv);
      setActiveRecipient(targetUser);
      setActiveTab('chats');
      setMobileShowChat(true);
    } catch (err) {
      console.error('Failed to start conversation with user:', err);
    }
  };

  // Filter users in the "Kullanıcılar" tab
  const filteredUsers = registeredUsers.filter((u) => {
    const q = userSearchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (u.username && u.username.toLowerCase().includes(q)) ||
      (u.displayName && u.displayName.toLowerCase().includes(q)) ||
      (u.email && u.email.toLowerCase().includes(q))
    );
  });

  return (
    <main className="max-w-7xl mx-auto px-2 sm:px-4 md:px-6 py-3 sm:py-5 h-[calc(100vh-4rem)]">
      {/* Split-View Container */}
      <div
        id="chat-workspace-card"
        className="h-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs flex relative"
      >
        {/* Left Sidebar: Conversations & Users directory */}
        <aside
          id="chat-sidebar-panel"
          className={`w-full md:w-80 lg:w-96 border-r border-slate-200/80 dark:border-slate-800 flex flex-col h-full bg-white dark:bg-slate-900 z-10 shrink-0 ${
            mobileShowChat ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Top navigation tabs */}
          <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl w-full">
              <button
                type="button"
                id="sidebar-tab-chats"
                onClick={() => setActiveTab('chats')}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'chats'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Sohbetler</span>
                {conversations.reduce((acc, c) => acc + ((c.unreadCount && c.unreadCount[user.uid]) || 0), 0) > 0 ? (
                  <span className="min-w-4.5 h-4.5 px-1 bg-red-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center">
                    {conversations.reduce((acc, c) => acc + ((c.unreadCount && c.unreadCount[user.uid]) || 0), 0)}
                  </span>
                ) : conversations.length > 0 ? (
                  <span className="text-[10px] px-1.5 py-0.2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md font-bold">
                    {conversations.length}
                  </span>
                ) : null}
              </button>

              <button
                type="button"
                id="sidebar-tab-users"
                onClick={() => setActiveTab('users')}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'users'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Kullanıcılar</span>
                {registeredUsers.length > 0 && (
                  <span className="text-[10px] px-1.5 py-0.2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md font-bold">
                    {registeredUsers.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Tab Content */}
          {activeTab === 'chats' ? (
            <ConversationList
              conversations={conversations}
              currentUserId={user.uid}
              selectedConversationId={selectedConversation?.id || null}
              onSelectConversation={handleSelectConversation}
              loading={loadingConversations}
              onNavigateToUsers={() => setActiveTab('users')}
              registeredUsers={registeredUsers}
              onOpenCreateGroup={() => setIsCreateGroupOpen(true)}
            />
          ) : (
            /* Real registered users directory */
            <div id="users-directory-container" className="flex-1 flex flex-col h-full overflow-hidden">
              {/* Search user input */}
              <div className="p-3 border-b border-slate-100 dark:border-slate-800/80">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    id="search-users-input"
                    type="text"
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    placeholder="Kullanıcı ara (@kullanıcıadı)..."
                    className="w-full pl-8.5 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
              </div>

              {/* Users List Scroll */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100/60 dark:divide-slate-800/40">
                {loadingUsers ? (
                  <div className="flex-1 flex items-center justify-center p-8">
                    <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
                  </div>
                ) : filteredUsers.length === 0 ? (
                  /* Genuine Empty State */
                  <div
                    id="empty-users-state"
                    className="h-full flex flex-col items-center justify-center p-6 text-center"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
                      <Users className="w-6 h-6" />
                    </div>
                    <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1">
                      {userSearchQuery ? 'Kullanıcı bulunamadı' : 'Henüz kullanıcı bulunmuyor'}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                      {userSearchQuery
                        ? 'Arama kriterlerinize uygun kayıtlı kullanıcı bulunamadı.'
                        : 'Sisteme yeni kullanıcılar katıldığında burada listelenecektir.'}
                    </p>
                  </div>
                ) : (
                  filteredUsers.map((targetUser) => {
                    const isAIBot =
                      targetUser.isAI ||
                      targetUser.uid === GRODXG_AI_UID ||
                      targetUser.username === 'GrodXG_AI' ||
                      targetUser.username === 'GrodXG AI';
                    const isOnline = Boolean(targetUser.isOnline || targetUser.status === 'online');
                    const presenceText = formatLastSeen(targetUser.lastSeen, isOnline);

                    return (
                      <div
                        key={targetUser.uid}
                        id={`user-directory-item-${targetUser.uid}`}
                        className="p-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors flex items-center justify-between gap-3 group"
                      >
                        {/* Profile Click */}
                        <button
                          type="button"
                          id={`view-profile-btn-${targetUser.uid}`}
                          onClick={() => setInspectingUser(targetUser)}
                          className="flex items-center gap-3 min-w-0 text-left cursor-pointer flex-1"
                        >
                          <AvatarDisplay
                            photoURL={targetUser.photoURL}
                            username={targetUser.username}
                            size="md"
                            status={isAIBot ? undefined : isOnline ? 'online' : 'offline'}
                            showStatus={!isAIBot}
                            isAI={isAIBot}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1">
                              <span className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                                @{targetUser.username}
                              </span>
                              <VerifiedBadge
                                isVerified={targetUser.isVerified || isAIBot}
                                badgeType={targetUser.verifiedBadgeType}
                                subtitle={targetUser.subtitle}
                                size="xs"
                                accountName={targetUser.username}
                              />
                            </div>
                            <p
                              className={`text-[11px] font-medium truncate ${
                                isAIBot
                                  ? 'text-blue-600 dark:text-blue-400 font-semibold'
                                  : isOnline
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {isAIBot ? (targetUser.subtitle || 'AI Asistanı') : (targetUser.bio || presenceText)}
                            </p>
                          </div>
                        </button>

                        {/* Start Chat Button */}
                        <button
                          type="button"
                          id={`start-chat-btn-${targetUser.uid}`}
                          onClick={() => handleStartChatWithUser(targetUser)}
                          title="Sohbet Başlat"
                          className="p-2 rounded-xl bg-slate-100 hover:bg-blue-600 dark:bg-slate-800 dark:hover:bg-blue-600 text-slate-600 hover:text-white dark:text-slate-300 dark:hover:text-white transition-all cursor-pointer shrink-0 active:scale-95"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </aside>

        {/* Right Main Pane: Active Chat Window or Empty State */}
        <section
          id="chat-main-panel"
          className={`flex-1 flex flex-col h-full bg-slate-50/50 dark:bg-slate-950/20 ${
            !mobileShowChat ? 'hidden md:flex' : 'flex'
          }`}
        >
          <ChatWindow
            conversation={selectedConversation}
            activeRecipient={activeRecipient}
            currentUserId={user.uid}
            currentUsername={user.username}
            currentUserPhotoURL={user.photoURL}
            registeredUsers={registeredUsers}
            onBack={() => setMobileShowChat(false)}
            onOpenUserProfile={(u) => setInspectingUser(u)}
            onLeaveGroup={() => {
              setSelectedConversation(null);
              setMobileShowChat(false);
            }}
          />
        </section>
      </div>

      {/* Create Group Modal */}
      <CreateGroupModal
        isOpen={isCreateGroupOpen}
        onClose={() => setIsCreateGroupOpen(false)}
        currentUser={user}
        registeredUsers={registeredUsers}
        onGroupCreated={(conv) => {
          setSelectedConversation(conv);
          setActiveRecipient(null);
          setActiveTab('chats');
          setMobileShowChat(true);
        }}
      />

      {/* User Profile Inspection Modal */}
      <UserProfileModal
        user={inspectingUser}
        isOpen={Boolean(inspectingUser)}
        onClose={() => setInspectingUser(null)}
        onStartChat={(targetUser) => {
          setInspectingUser(null);
          handleStartChatWithUser(targetUser);
        }}
      />
    </main>
  );
};
