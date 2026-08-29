import React, { useState, useEffect } from 'react';
import { Conversation, Message } from '../../types';
import {
  subscribeToAllConversationsForAdmin,
  subscribeToConversationMessagesForAdmin,
} from '../../services/adminChatService';
import { AvatarDisplay } from '../common/AvatarDisplay';
import { VerifiedBadge } from '../common/VerifiedBadge';
import { ImageViewerModal } from '../chat/ImageViewerModal';
import { VoiceMessagePlayer } from '../chat/VoiceMessagePlayer';
import {
  MessageSquare,
  Search,
  Copy,
  Check,
  AlertCircle,
  Users,
  User,
  Clock,
  Image as ImageIcon,
  Mic,
  ArrowLeft,
  ChevronRight,
  ShieldCheck,
  Building2,
  Trash2,
  Edit3,
  Calendar,
} from 'lucide-react';

export const AdminChatLogsTab: React.FC = () => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Selected conversation state
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // Copy feedback state
  const [copySuccess, setCopySuccess] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  // Image viewer modal state
  const [activeImage, setActiveImage] = useState<{
    url: string;
    caption?: string;
    senderName?: string;
    timestamp?: string;
  } | null>(null);

  // Subscribe to all conversations
  useEffect(() => {
    setLoadingConvs(true);
    const unsubscribe = subscribeToAllConversationsForAdmin((list) => {
      setConversations(list);
      setLoadingConvs(false);
    });
    return () => unsubscribe();
  }, []);

  // Sync selected conversation object when conversations array updates
  useEffect(() => {
    if (selectedConvId) {
      const found = conversations.find((c) => c.id === selectedConvId);
      if (found) {
        setSelectedConv(found);
      }
    }
  }, [conversations, selectedConvId]);

  // Subscribe to messages when a conversation is selected
  useEffect(() => {
    if (!selectedConvId) {
      setMessages([]);
      setSelectedConv(null);
      return;
    }

    setLoadingMessages(true);
    const unsubscribe = subscribeToConversationMessagesForAdmin(
      selectedConvId,
      (msgList) => {
        setMessages(msgList);
        setLoadingMessages(false);
      }
    );

    return () => unsubscribe();
  }, [selectedConvId]);

  // Filter conversations based on search query
  const filteredConversations = conversations.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();

    if (c.isGroup && c.groupName?.toLowerCase().includes(q)) {
      return true;
    }

    // Check participants details or IDs
    if (c.participantDetails) {
      const matched = Object.values(c.participantDetails).some(
        (p) =>
          p.username?.toLowerCase().includes(q) ||
          p.displayName?.toLowerCase().includes(q) ||
          p.businessName?.toLowerCase().includes(q)
      );
      if (matched) return true;
    }

    if (c.participants && c.participants.some((pUid) => pUid.toLowerCase().includes(q))) {
      return true;
    }

    if (c.id.toLowerCase().includes(q)) return true;

    return false;
  });

  // Format date helper
  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;

      const datePart = date.toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      const timePart = date.toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      });

      return `${datePart} — ${timePart}`;
    } catch {
      return dateStr;
    }
  };

  const formatTimeOnly = (dateStr?: string) => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return '';
      return date.toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  // Format Voice duration
  const formatDuration = (secs?: number) => {
    if (!secs || isNaN(secs)) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Helper to construct conversation title
  const getConversationTitle = (conv: Conversation) => {
    if (conv.isGroup) {
      return conv.groupName || 'Grup Sohbeti';
    }
    if (conv.participantDetails) {
      const details = Object.values(conv.participantDetails);
      if (details.length > 0) {
        return details.map((d) => `@${d.username || 'Kullanıcı'}`).join(', ');
      }
    }
    return `Sohbet (${conv.id.substring(0, 8)})`;
  };

  // Helper to format Copy Log content
  const handleCopyAllLogs = async () => {
    if (!selectedConv || messages.length === 0) return;

    try {
      setCopyError(null);
      const title = getConversationTitle(selectedConv);
      const nowStr = new Date().toLocaleString('tr-TR');

      let logText = `GrodChat Sohbet Logu — ${title}\n`;
      logText += `Oluşturulma Tarihi: ${nowStr}\n`;
      logText += `Kayıtlı Mesaj Sayısı: ${messages.length}\n`;
      logText += `----------------------------------------\n\n`;

      messages.forEach((m) => {
        const sender = m.senderUsername ? `@${m.senderUsername}` : m.senderDisplayName || m.senderId;
        const timeStr = formatTimeOnly(m.createdAt) || 'Tarih belirtilmedi';
        const dateStr = formatDateTime(m.createdAt);

        logText += `${sender} — ${timeStr} (${dateStr})\n`;

        if (m.isDeleted) {
          const deletedLabel = m.deletedByRole === 'admin' || m.deletedByRole === 'owner'
            ? '[Bu mesaj grup kurucusu tarafından silindi]'
            : '[Bu mesaj silindi]';
          logText += `${deletedLabel}\n\n`;
          return;
        }

        if (m.imageUrl) {
          logText += `[Fotoğraf]\n`;
          if (m.text && m.text.trim()) {
            logText += `Açıklama: ${m.text.trim()}\n`;
          }
        } else if (m.audioUrl || m.type === 'audio') {
          logText += `[Sesli mesaj — ${formatDuration(m.audioDuration)}]\n`;
        } else {
          logText += `${m.text || ''}\n`;
        }

        if (m.isEdited) {
          logText += `(Düzenlendi)\n`;
        }

        logText += `\n`;
      });

      await navigator.clipboard.writeText(logText);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 3000);
    } catch (err: any) {
      console.error('Clipboard copy error:', err);
      setCopyError('Panoya kopyalanamadı. Lütfen tarayıcı izinlerini kontrol edin.');
      setTimeout(() => setCopyError(null), 4000);
    }
  };

  return (
    <div id="admin-chat-logs-tab" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-blue-500" />
            <span>Sohbet Logları</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Gerçek konuşmaları, gönderilen tüm mesajları, fotoğrafları ve ses kayıtlarını görüntüleyin.
          </p>
        </div>
      </div>

      {/* Main Grid Layout: Conversation List & Chat Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[600px]">
        {/* Left Column: Conversation Directory */}
        <div
          className={`lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 flex flex-col gap-3 shadow-xs ${
            selectedConvId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Directory Search */}
          <div className="relative w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              id="admin-chat-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Grup veya kullanıcı adı ile sohbet ara..."
              className="w-full pl-10 pr-3 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>

          <div className="text-[11px] font-bold text-slate-400 px-1 uppercase tracking-wider flex items-center justify-between">
            <span>Aktif Konuşmalar ({filteredConversations.length})</span>
          </div>

          {/* Directory List */}
          {loadingConvs ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Sohbet verileri getiriliyor...
            </div>
          ) : filteredConversations.length === 0 ? (
            <div
              id="admin-no-conversations-state"
              className="p-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 my-auto flex flex-col items-center justify-center gap-2"
            >
              <MessageSquare className="w-8 h-8 text-slate-400 stroke-1" />
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Henüz görüntülenecek sohbet logu yok.
              </p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-2 max-h-[550px] pr-1 custom-scrollbar">
              {filteredConversations.map((c) => {
                const isSelected = selectedConvId === c.id;
                const title = getConversationTitle(c);
                const lastMsg = c.lastMessage;
                const isGroup = Boolean(c.isGroup);

                return (
                  <button
                    key={c.id}
                    type="button"
                    id={`admin-conv-item-${c.id}`}
                    onClick={() => {
                      setSelectedConvId(c.id);
                      setSelectedConv(c);
                    }}
                    className={`w-full text-left p-3 rounded-2xl border transition-all cursor-pointer flex items-center gap-3 ${
                      isSelected
                        ? 'bg-blue-600/10 dark:bg-blue-500/15 border-blue-500/40 text-slate-900 dark:text-white shadow-xs'
                        : 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    {/* Avatar / Icon */}
                    <div className="relative shrink-0">
                      {isGroup ? (
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                          <Users className="w-5 h-5" />
                        </div>
                      ) : (
                        <div className="w-10 h-10 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center font-bold text-sm border border-blue-500/20">
                          <User className="w-5 h-5" />
                        </div>
                      )}
                    </div>

                    {/* Meta & Title */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                          {title}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {formatTimeOnly(lastMsg?.createdAt || c.lastMessageAt || c.updatedAt)}
                        </span>
                      </div>

                      {/* Preview Text */}
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {lastMsg?.isDeleted ? (
                          <span className="italic text-rose-400">Bu mesaj silindi</span>
                        ) : lastMsg?.imageUrl ? (
                          <span className="flex items-center gap-1 text-blue-500 font-medium">
                            <ImageIcon className="w-3 h-3" /> Fotoğraf
                          </span>
                        ) : lastMsg?.audioUrl ? (
                          <span className="flex items-center gap-1 text-amber-500 font-medium">
                            <Mic className="w-3 h-3" /> Ses kaydı
                          </span>
                        ) : (
                          lastMsg?.text || 'Mesaj geçmişi mevcut'
                        )}
                      </p>

                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${
                            isGroup
                              ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400'
                              : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                          }`}
                        >
                          {isGroup ? 'Grup Sohbeti' : 'Özel Sohbet'}
                        </span>
                      </div>
                    </div>

                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Chat Messages Inspector Log */}
        <div
          className={`lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-5 flex flex-col shadow-xs ${
            !selectedConvId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {!selectedConvId || !selectedConv ? (
            <div
              id="admin-no-conversation-selected-state"
              className="flex-1 flex flex-col items-center justify-center text-center p-8 text-slate-400 my-auto gap-3"
            >
              <div className="w-16 h-16 rounded-3xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                <MessageSquare className="w-8 h-8 stroke-1" />
              </div>
              <h3 className="font-bold text-sm text-slate-700 dark:text-slate-300">
                Sohbet Seçilmedi
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                Sohbet mesaj loglarını detaylı şekilde incelemek için sol listeden bir sohbet seçin.
              </p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col h-full gap-4">
              {/* TOP ACTION BAR: Copy Button & Header */}
              <div className="space-y-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                {/* Mobile Back Button & Top Actions */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    id="admin-back-to-conv-list"
                    onClick={() => setSelectedConvId(null)}
                    className="lg:hidden flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white py-1 px-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Sohbetler Listesi</span>
                  </button>

                  {/* "TÜMÜNÜ KOPYALA" (COPY ALL) BUTTON AT THE VERY TOP */}
                  <div className="ml-auto flex items-center gap-2">
                    <button
                      type="button"
                      id="admin-copy-all-logs-btn"
                      onClick={handleCopyAllLogs}
                      disabled={messages.length === 0}
                      className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs disabled:opacity-50 ${
                        copySuccess
                          ? 'bg-emerald-600 text-white'
                          : 'bg-blue-600 hover:bg-blue-700 text-white'
                      }`}
                      title="O anda açık olan sohbet logunun tamamını panoya kopyala"
                    >
                      {copySuccess ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Kopyalandı</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Tümünü Kopyala</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Copy Error Alert if any */}
                {copyError && (
                  <div
                    id="admin-copy-error-alert"
                    className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                    <span>{copyError}</span>
                  </div>
                )}

                {/* Selected Conversation Info */}
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center font-bold shrink-0 border border-blue-500/20">
                    {selectedConv.isGroup ? <Users className="w-5 h-5" /> : <User className="w-5 h-5" />}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                      {getConversationTitle(selectedConv)}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      ID: {selectedConv.id} • Toplam {messages.length} mesaj
                    </p>
                  </div>
                </div>
              </div>

              {/* Messages Body */}
              {loadingMessages ? (
                <div className="flex-1 flex items-center justify-center p-8 text-xs text-slate-400">
                  Mesaj logları yükleniyor...
                </div>
              ) : messages.length === 0 ? (
                <div
                  id="admin-no-messages-state"
                  className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-slate-50 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 my-auto text-slate-400"
                >
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Bu sohbette henüz kayıtlı mesaj yok.
                  </p>
                </div>
              ) : (
                <div
                  id="admin-chat-messages-container"
                  className="flex-1 overflow-y-auto space-y-3 pr-1 max-h-[500px] custom-scrollbar"
                >
                  {messages.map((m) => {
                    const senderName = m.senderUsername ? `@${m.senderUsername}` : m.senderDisplayName || m.senderId;
                    const isDeleted = Boolean(m.isDeleted);
                    const isEdited = Boolean(m.isEdited);
                    const hasPhoto = Boolean(m.imageUrl);
                    const hasAudio = Boolean(m.audioUrl || m.type === 'audio');

                    return (
                      <div
                        key={m.id}
                        id={`admin-msg-card-${m.id}`}
                        className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 rounded-2xl p-3.5 space-y-2 text-xs transition-all hover:border-slate-300 dark:hover:border-slate-600"
                      >
                        {/* Sender & Timestamp Line */}
                        <div className="flex items-center justify-between gap-2 border-b border-slate-200/60 dark:border-slate-700/50 pb-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <AvatarDisplay
                              photoURL={m.senderPhotoURL}
                              username={m.senderUsername || m.senderDisplayName}
                              size="xs"
                            />
                            <span className="font-bold text-slate-900 dark:text-white truncate">
                              {senderName}
                            </span>
                            {m.senderId === 'grodxg-ai-system-uid' && (
                              <VerifiedBadge isVerified accountName="GrodXG_AI" size="xs" />
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0 text-[10px] text-slate-400">
                            {isEdited && (
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold border border-amber-500/20 flex items-center gap-0.5">
                                <Edit3 className="w-2.5 h-2.5" />
                                Düzenlendi
                              </span>
                            )}
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-slate-400" />
                              {formatDateTime(m.createdAt)}
                            </span>
                          </div>
                        </div>

                        {/* Content Area */}
                        {isDeleted ? (
                          <div
                            id={`deleted-msg-box-${m.id}`}
                            className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs italic flex items-center gap-2"
                          >
                            <Trash2 className="w-4 h-4 text-rose-500 shrink-0" />
                            <span>
                              {m.deletedByRole === 'admin' || m.deletedByRole === 'owner'
                                ? 'Bu mesaj grup kurucusu tarafından silindi.'
                                : 'Bu mesaj silindi.'}
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {/* Photo Content */}
                            {hasPhoto && m.imageUrl && (
                              <div className="space-y-1.5">
                                <div
                                  className="relative group max-w-sm overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-black/10 cursor-pointer"
                                  onClick={() =>
                                    setActiveImage({
                                      url: m.imageUrl!,
                                      caption: m.text,
                                      senderName: m.senderUsername || m.senderDisplayName,
                                      timestamp: formatDateTime(m.createdAt),
                                    })
                                  }
                                >
                                  <img
                                    src={m.imageUrl}
                                    alt="Gönderilen Fotoğraf"
                                    referrerPolicy="no-referrer"
                                    className="max-h-60 sm:max-h-72 w-full object-cover transition-transform duration-200 group-hover:scale-105"
                                  />
                                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-semibold">
                                    Görseli Büyüt
                                  </div>
                                </div>

                                {/* Caption if present */}
                                {m.text && m.text.trim() !== '' && (
                                  <p className="text-xs text-slate-700 dark:text-slate-200 font-medium leading-relaxed bg-white/50 dark:bg-slate-900/50 p-2 rounded-xl border border-slate-200/50 dark:border-slate-800">
                                    <span className="font-bold text-slate-500 dark:text-slate-400 block text-[10px]">Açıklama:</span>
                                    {m.text}
                                  </p>
                                )}
                              </div>
                            )}

                            {/* Voice Message Content */}
                            {hasAudio && m.audioUrl && (
                              <div className="py-1">
                                <VoiceMessagePlayer
                                  audioUrl={m.audioUrl}
                                  audioDuration={m.audioDuration}
                                />
                              </div>
                            )}

                            {/* Text Content (if not photo or photo without text) */}
                            {!hasPhoto && !hasAudio && (
                              <p className="text-xs text-slate-800 dark:text-slate-100 whitespace-pre-wrap break-words leading-relaxed font-sans select-text">
                                {m.text}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Image Lightbox Viewer Modal */}
      {activeImage && (
        <ImageViewerModal
          imageUrl={activeImage.url}
          caption={activeImage.caption}
          senderName={activeImage.senderName}
          timestamp={activeImage.timestamp}
          onClose={() => setActiveImage(null)}
        />
      )}
    </div>
  );
};
