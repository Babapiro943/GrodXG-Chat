import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';

const getDeletedMessageText = (msg: Message, currentUserId: string): string => {
  const isDeletedBySender = msg.deletedBy ? msg.deletedBy === msg.senderId : true;

  if (isDeletedBySender) {
    if (msg.senderId === currentUserId) {
      return 'Bu mesaj sen tarafından silindi.';
    }
    return 'Bu mesaj silindi.';
  } else {
    // Deleted by group owner (someone other than the sender)
    return 'Bu mesaj grup kurucusu tarafından silindi.';
  }
};
import EmojiPicker, { Theme } from 'emoji-picker-react';
import { Conversation, Message, UserProfile } from '../../types';
import {
  subscribeToMessages,
  sendChatMessage,
  editChatMessage,
  deleteChatMessage,
  pinChatMessage,
  setTypingStatus,
  markConversationAsRead,
  markMessagesAsDelivered,
  subscribeToUserProfile,
} from '../../services/chatService';
import { uploadImageToImgBB, uploadAudioBlob, validateImageFile } from '../../services/uploadService';
import { VoiceMessagePlayer } from './VoiceMessagePlayer';
import { AvatarDisplay } from '../common/AvatarDisplay';
import { ImageViewerModal } from './ImageViewerModal';
import { GroupInfoModal } from './GroupInfoModal';
import { formatLastSeen, formatMessageTime, formatMessageDateHeader } from '../../utils/dateUtils';
import { GRODXG_AI_UID } from '../../services/brandService';
import { streamAIChatResponse } from '../../services/aiChatService';
import { AIMarkdownContent } from './AIMarkdownContent';
import { AIThinkingShimmer } from './AIThinkingShimmer';
import { VerifiedBadge } from '../common/VerifiedBadge';
import { BusinessBadge } from '../common/BusinessBadge';
import { useBrand } from '../../context/BrandContext';
import { useAuth } from '../../context/AuthContext';
import {
  ArrowLeft,
  Send,
  Loader2,
  ChevronDown,
  Info,
  CheckCircle2,
  MessageSquare,
  Check,
  CheckCheck,
  Image as ImageIcon,
  X,
  AlertCircle,
  Maximize2,
  Smile,
  Users,
  Sparkles,
  Bot,
  LogOut,
  Mic,
  Square,
  Trash2,
  Play,
  Pause,
  CornerUpLeft,
  Edit3,
  Copy,
  Pin,
  PinOff,
  MoreVertical,
  VolumeX,
  Clock,
} from 'lucide-react';

interface ChatWindowProps {
  conversation: Conversation | null;
  activeRecipient: UserProfile | null;
  currentUserId: string;
  currentUsername: string;
  currentUserPhotoURL?: string;
  registeredUsers?: UserProfile[];
  onBack?: () => void;
  onOpenUserProfile: (user: UserProfile) => void;
  onGroupUpdated?: () => void;
  onLeaveGroup?: () => void;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  conversation,
  activeRecipient,
  currentUserId,
  currentUsername,
  currentUserPhotoURL,
  registeredUsers = [],
  onBack,
  onOpenUserProfile,
  onGroupUpdated,
  onLeaveGroup,
}) => {
  const { user } = useAuth();
  const { brandAssets } = useBrand();
  const [messages, setMessages] = useState<Message[]>([]);

  // Mute state timer
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    if (!user?.mutedUntil) return;
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [user?.mutedUntil]);

  const mutedUntilTime = user?.mutedUntil ? new Date(user.mutedUntil).getTime() : 0;
  const isUserMutedNow = Boolean(mutedUntilTime && mutedUntilTime > nowMs);

  const getRemainingMuteString = () => {
    if (!mutedUntilTime || mutedUntilTime <= nowMs) return '';
    const diffSec = Math.max(0, Math.ceil((mutedUntilTime - nowMs) / 1000));
    const mins = Math.floor(diffSec / 60);
    const secs = diffSec % 60;
    const padSecs = secs < 10 ? `0${secs}` : `${secs}`;
    const padMins = mins < 10 ? `0${mins}` : `${mins}`;
    return `${padMins}:${padSecs}`;
  };
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [showScrollBottomBtn, setShowScrollBottomBtn] = useState(false);

  // Group Info Modal state
  const [showGroupInfoModal, setShowGroupInfoModal] = useState(false);

  // Emoji Picker state
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const emojiPickerRef = useRef<HTMLDivElement>(null);

  // Mention Suggestions state
  const [showMentions, setShowMentions] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const mentionRef = useRef<HTMLDivElement>(null);

  // AI Chat states
  const [isAIThinking, setIsAIThinking] = useState(false);
  const [streamingAIText, setStreamingAIText] = useState('');

  // Photo sending states
  const [selectedPhotoFile, setSelectedPhotoFile] = useState<File | null>(null);
  const [selectedPhotoPreview, setSelectedPhotoPreview] = useState<string | null>(null);
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Voice Recording states & refs
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [recordingError, setRecordingError] = useState<string | null>(null);

  // 3C Message Actions states
  const [replyingToMessage, setReplyingToMessage] = useState<Message | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [contextMenuMsg, setContextMenuMsg] = useState<Message | null>(null);
  const [contextMenuPos, setContextMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [copySuccessId, setCopySuccessId] = useState<string | null>(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);

  const touchTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Scroll to referenced message
  const scrollToMessage = (msgId: string) => {
    const el = document.getElementById(`message-bubble-${msgId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMsgId(msgId);
      setTimeout(() => setHighlightedMsgId(null), 1800);
    }
  };

  // Touch handlers for mobile long-press
  const handleTouchStart = (msg: Message, e: React.TouchEvent) => {
    if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
    const touch = e.touches[0];
    const posX = touch.clientX;
    const posY = touch.clientY;

    touchTimerRef.current = setTimeout(() => {
      setContextMenuMsg(msg);
      setContextMenuPos({ x: posX, y: posY });
      if (typeof window !== 'undefined' && window.navigator && window.navigator.vibrate) {
        window.navigator.vibrate(40);
      }
    }, 400);
  };

  const handleTouchEnd = () => {
    if (touchTimerRef.current) {
      clearTimeout(touchTimerRef.current);
      touchTimerRef.current = null;
    }
  };

  const handleTouchMove = () => {
    if (touchTimerRef.current) {
      clearTimeout(touchTimerRef.current);
      touchTimerRef.current = null;
    }
  };

  const handleContextMenu = (msg: Message, e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenuMsg(msg);
    setContextMenuPos({ x: e.clientX, y: e.clientY });
  };

  const handleCopyMessage = async (msg: Message) => {
    if (msg.text) {
      try {
        await navigator.clipboard.writeText(msg.text);
        setCopySuccessId(msg.id);
        setTimeout(() => setCopySuccessId(null), 2000);
      } catch (err) {
        console.error('Copy error:', err);
      }
    }
    setContextMenuMsg(null);
  };

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Fullscreen photo viewer state
  const [viewingImage, setViewingImage] = useState<{
    url: string;
    caption?: string;
    senderName?: string;
    timestamp?: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isTypingRef = useRef<boolean>(false);

  const recipientId = activeRecipient?.uid || '';
  const [liveRecipient, setLiveRecipient] = useState<UserProfile | null>(activeRecipient);

  const isGroup = Boolean(conversation?.isGroup);
  const isMember = isGroup ? conversation?.participants?.includes(currentUserId) : true;

  // Group permissions
  const isGroupOwner = Boolean(isGroup && conversation?.groupOwnerId === currentUserId);

  useEffect(() => {
    setLiveRecipient(activeRecipient);
  }, [activeRecipient]);

  useEffect(() => {
    if (!recipientId || isGroup) return;
    const unsub = subscribeToUserProfile(recipientId, (profile) => {
      if (profile) {
        setLiveRecipient(profile);
      }
    });
    return () => unsub();
  }, [recipientId, isGroup]);

  // Click outside listener for Emoji Picker & Mentions
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target as Node)) {
        setShowEmojiPicker(false);
      }
      if (mentionRef.current && !mentionRef.current.contains(e.target as Node)) {
        setShowMentions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentRecipient = liveRecipient || activeRecipient;
  const isAIRecipient =
    !isGroup &&
    (currentRecipient?.isAI ||
      currentRecipient?.uid === GRODXG_AI_UID ||
      currentRecipient?.username === 'GrodXG_AI' ||
      currentRecipient?.username === 'GrodXG AI');
  const isRecipientOnline = Boolean(currentRecipient?.isOnline || currentRecipient?.status === 'online');
  const recipientPresenceText = formatLastSeen(currentRecipient?.lastSeen, isRecipientOnline);

  // Check if recipient is currently typing (for 1-on-1)
  const isRecipientTyping = Boolean(
    !isGroup &&
      conversation?.typing &&
      conversation.typing[recipientId] &&
      Date.now() - conversation.typing[recipientId] < 4000
  );

  // Auto-scroll handler
  const scrollToBottom = useCallback((smooth = true) => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({
        behavior: smooth ? 'smooth' : 'auto',
        block: 'end',
      });
    }
  }, []);

  // Handle scroll events
  const handleScroll = () => {
    if (!scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    const distanceToBottom = scrollHeight - scrollTop - clientHeight;
    setShowScrollBottomBtn(distanceToBottom > 100);
  };

  // Track message count and pinned state to prevent unwanted scroll jumps
  const prevMessagesCountRef = useRef<number>(0);
  const prevLastMsgIdRef = useRef<string | null>(null);
  const prevPinnedMsgIdRef = useRef<string | null | undefined>(conversation?.pinnedMessageId);
  const isInitialLoadRef = useRef<boolean>(true);

  // Preserve scroll position on pin/unpin changes
  useLayoutEffect(() => {
    if (prevPinnedMsgIdRef.current !== conversation?.pinnedMessageId) {
      prevPinnedMsgIdRef.current = conversation?.pinnedMessageId;
      if (scrollContainerRef.current) {
        const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
        const distanceToBottom = scrollHeight - scrollTop - clientHeight;
        if (distanceToBottom < 60) {
          scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
        }
      }
    }
  }, [conversation?.pinnedMessageId]);

  // Subscribe to real-time messages for this conversation
  useEffect(() => {
    if (!conversation?.id) {
      setMessages([]);
      setLoading(false);
      isInitialLoadRef.current = true;
      prevMessagesCountRef.current = 0;
      prevLastMsgIdRef.current = null;
      return;
    }

    setLoading(true);
    isInitialLoadRef.current = true;

    const unsubscribe = subscribeToMessages(conversation.id, (incomingMessages) => {
      setMessages(incomingMessages);
      setLoading(false);

      if (incomingMessages.length > 0) {
        const hasUnreadFromOther = incomingMessages.some(
          (m) => m.senderId !== currentUserId && m.status !== 'read'
        );

        if (hasUnreadFromOther) {
          if (!document.hidden) {
            markConversationAsRead(conversation.id, currentUserId);
          } else {
            markMessagesAsDelivered(conversation.id, currentUserId);
          }
        }
      }

      const lastMsg = incomingMessages[incomingMessages.length - 1];
      const isNewMessage =
        incomingMessages.length > prevMessagesCountRef.current ||
        (lastMsg && lastMsg.id !== prevLastMsgIdRef.current);

      prevMessagesCountRef.current = incomingMessages.length;
      prevLastMsgIdRef.current = lastMsg ? lastMsg.id : null;

      if (isInitialLoadRef.current) {
        isInitialLoadRef.current = false;
        setTimeout(() => scrollToBottom(false), 50);
      } else if (isNewMessage) {
        if (scrollContainerRef.current) {
          const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
          const distanceToBottom = scrollHeight - scrollTop - clientHeight;
          const isMyMessage = lastMsg?.senderId === currentUserId;

          if (isMyMessage || distanceToBottom < 120) {
            setTimeout(() => scrollToBottom(true), 50);
          }
        }
      }
    });

    if (!document.hidden) {
      markConversationAsRead(conversation.id, currentUserId);
    }

    const handleVisibilityOrFocus = () => {
      if (!document.hidden && conversation.id) {
        markConversationAsRead(conversation.id, currentUserId);
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      unsubscribe();
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      if (isTypingRef.current && conversation?.id) {
        setTypingStatus(conversation.id, currentUserId, false);
        isTypingRef.current = false;
      }
    };
  }, [conversation?.id, currentUserId, scrollToBottom]);

  // Handle Photo Selection
  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isUserMutedNow) return;
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = '';
    setPhotoError(null);

    const validation = validateImageFile(file);
    if (!validation.valid) {
      setPhotoError(validation.error || 'Geçersiz görsel dosyası.');
      return;
    }

    if (selectedPhotoPreview) {
      URL.revokeObjectURL(selectedPhotoPreview);
    }

    const previewUrl = URL.createObjectURL(file);
    setSelectedPhotoFile(file);
    setSelectedPhotoPreview(previewUrl);
  };

  const handleRemoveSelectedPhoto = () => {
    if (selectedPhotoPreview) {
      URL.revokeObjectURL(selectedPhotoPreview);
    }
    setSelectedPhotoFile(null);
    setSelectedPhotoPreview(null);
    setPhotoError(null);
  };

  // Detect `@` for Mention Popup
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setText(val);

    // Mention detection
    const lastAtPos = val.lastIndexOf('@');
    if (lastAtPos !== -1) {
      const textAfterAt = val.slice(lastAtPos + 1);
      // Ensure no spaces after `@` for continuous typing
      if (!textAfterAt.includes(' ')) {
        setMentionQuery(textAfterAt.toLowerCase());
        setShowMentions(true);
      } else {
        setShowMentions(false);
      }
    } else {
      setShowMentions(false);
    }

    if (!conversation?.id) return;

    if (val.trim().length > 0) {
      if (!isTypingRef.current) {
        isTypingRef.current = true;
        setTypingStatus(conversation.id, currentUserId, true);
      }

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      typingTimeoutRef.current = setTimeout(() => {
        if (isTypingRef.current && conversation?.id) {
          isTypingRef.current = false;
          setTypingStatus(conversation.id, currentUserId, false);
        }
      }, 2500);
    } else {
      if (isTypingRef.current) {
        isTypingRef.current = false;
        setTypingStatus(conversation.id, currentUserId, false);
      }
    }
  };

  // Select a Mention Candidate
  const handleSelectMention = (candidateName: string) => {
    const lastAtPos = text.lastIndexOf('@');
    if (lastAtPos !== -1) {
      const prefix = text.slice(0, lastAtPos);
      const newText = `${prefix}@${candidateName} `;
      setText(newText);
    }
    setShowMentions(false);
  };

  // Candidates for Mentions
  const mentionCandidates = useCallback(() => {
    const candidates: Array<{ id: string; username: string; displayName: string; isAI?: boolean }> = [
      { id: GRODXG_AI_UID, username: 'GrodXG_AI', displayName: 'GrodXG AI', isAI: true },
    ];

    if (isGroup && conversation?.participantsInfo) {
      Object.values(conversation.participantsInfo).forEach((info) => {
        if (info.uid !== currentUserId && info.username !== 'GrodXG_AI') {
          candidates.push({
            id: info.uid,
            username: info.username,
            displayName: info.displayName || info.username,
          });
        }
      });
    }

    return candidates.filter((c) => {
      if (!mentionQuery) return true;
      return (
        c.username.toLowerCase().includes(mentionQuery) ||
        c.displayName.toLowerCase().includes(mentionQuery)
      );
    });
  }, [conversation?.participantsInfo, currentUserId, isGroup, mentionQuery]);

  // Format Duration Helper
  const formatDurationStr = (secs: number): string => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = Math.floor(secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Start Voice Recording
  const startRecording = async () => {
    if (isUserMutedNow) return;
    setRecordingError(null);
    setAudioBlob(null);
    if (audioPreviewUrl) {
      URL.revokeObjectURL(audioPreviewUrl);
      setAudioPreviewUrl(null);
    }
    setRecordingDuration(0);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setRecordingError('Bu tarayıcı veya cihaz ses kaydını desteklemiyor.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      let mimeType = '';
      if (typeof MediaRecorder !== 'undefined') {
        const candidateTypes = [
          'audio/webm;codecs=opus',
          'audio/webm',
          'audio/mp4',
          'audio/aac',
          'audio/ogg;codecs=opus',
          'audio/ogg',
        ];
        for (const t of candidateTypes) {
          if (MediaRecorder.isTypeSupported(t)) {
            mimeType = t;
            break;
          }
        }
      }

      const mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const recordedType = mediaRecorder.mimeType || mimeType || 'audio/webm';
        const finalBlob = new Blob(audioChunksRef.current, { type: recordedType });
        setAudioBlob(finalBlob);
        const url = URL.createObjectURL(finalBlob);
        setAudioPreviewUrl(url);
      };

      mediaRecorder.start(100);
      setIsRecording(true);

      recordingTimerRef.current = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.error('Microphone access error:', err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setRecordingError('Mikrofon erişimi reddedildi. Lütfen tarayıcınızın mikrofon iznini verin.');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setRecordingError('Mikrofon bulunamadı. Lütfen bir mikrofon bağlı olduğundan emin olun.');
      } else {
        setRecordingError('Mikrofon erişimi sağlanamadı. Lütfen cihaz izinlerini kontrol edin.');
      }
      setIsRecording(false);
    }
  };

  // Stop Recording & Enter Preview Mode
  const stopRecording = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    setIsRecording(false);
  };

  // Cancel Recording
  const cancelRecording = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }

    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.onstop = null;
      if (mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    setIsRecording(false);
    setRecordingDuration(0);
    setAudioBlob(null);
    if (audioPreviewUrl) {
      URL.revokeObjectURL(audioPreviewUrl);
      setAudioPreviewUrl(null);
    }
  };

  // Delete Voice Recording Preview
  const deletePreview = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    setIsPreviewPlaying(false);
    setAudioBlob(null);
    if (audioPreviewUrl) {
      URL.revokeObjectURL(audioPreviewUrl);
      setAudioPreviewUrl(null);
    }
    setRecordingDuration(0);
  };

  // Toggle Preview Play / Pause
  const togglePreviewPlay = () => {
    if (!previewAudioRef.current) return;
    if (isPreviewPlaying) {
      previewAudioRef.current.pause();
      setIsPreviewPlaying(false);
    } else {
      previewAudioRef.current
        .play()
        .then(() => setIsPreviewPlaying(true))
        .catch(() => setIsPreviewPlaying(false));
    }
  };

  // Send Voice Message
  const handleSendVoiceMessage = async () => {
    if (isUserMutedNow || !audioBlob || !conversation?.id || sending) return;

    setSending(true);
    setRecordingError(null);

    try {
      const uploadRes = await uploadAudioBlob(audioBlob);
      if (!uploadRes.url) {
        throw new Error('Ses dosyası sunucuya yüklenemedi.');
      }

      await sendChatMessage({
        conversationId: conversation.id,
        senderId: currentUserId,
        senderUsername: currentUsername,
        senderPhotoURL: currentUserPhotoURL,
        recipientId: activeRecipient?.uid,
        audioUrl: uploadRes.url,
        audioDuration: recordingDuration,
        type: 'audio',
      });

      deletePreview();
      setTimeout(() => scrollToBottom(true), 60);
    } catch (err: any) {
      console.error('Failed to send voice message:', err);
      setRecordingError(err.message || 'Sesli mesaj gönderilirken bir hata oluştu.');
    } finally {
      setSending(false);
    }
  };

  // Handle send message
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isUserMutedNow) return;
    const cleanText = text.trim();
    const hasPhoto = Boolean(selectedPhotoFile);

    if ((!cleanText && !hasPhoto) || sending || !conversation?.id || (!isGroup && !activeRecipient)) {
      return;
    }

    // Handle Editing existing message
    if (editingMessage) {
      setSending(true);
      try {
        await editChatMessage(conversation.id, editingMessage.id, cleanText);
        setEditingMessage(null);
        setText('');
      } catch (err) {
        console.error('Failed to edit message:', err);
      } finally {
        setSending(false);
      }
      return;
    }

    if (isTypingRef.current) {
      isTypingRef.current = false;
      setTypingStatus(conversation.id, currentUserId, false);
    }
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    setSending(true);
    setPhotoError(null);
    setShowEmojiPicker(false);
    setShowMentions(false);

    let uploadedImageUrl: string | undefined = undefined;
    let uploadedImageWidth: number | undefined = undefined;
    let uploadedImageHeight: number | undefined = undefined;

    try {
      if (selectedPhotoFile) {
        setUploadProgressText('Fotoğraf yükleniyor...');
        const uploadResult = await uploadImageToImgBB(selectedPhotoFile, (status) => {
          setUploadProgressText(status);
        });

        if (!uploadResult.url) {
          throw new Error('Fotoğraf yüklenemedi.');
        }

        uploadedImageUrl = uploadResult.url;
        uploadedImageWidth = uploadResult.width;
        uploadedImageHeight = uploadResult.height;
      }

      const replyToOptions = replyingToMessage
        ? {
            replyToId: replyingToMessage.id,
            replyToSenderId: replyingToMessage.senderId,
            replyToSenderName:
              replyingToMessage.senderDisplayName ||
              replyingToMessage.senderUsername ||
              'Kullanıcı',
            replyToText:
              replyingToMessage.text ||
              (replyingToMessage.type === 'audio' ? '🎤 Sesli Mesaj' : '📷 Fotoğraf'),
            replyToType:
              replyingToMessage.type ||
              (replyingToMessage.audioUrl ? 'audio' : replyingToMessage.imageUrl ? 'image' : 'text'),
          }
        : {};

      await sendChatMessage({
        conversationId: conversation.id,
        senderId: currentUserId,
        senderUsername: currentUsername,
        senderPhotoURL: currentUserPhotoURL,
        recipientId: activeRecipient?.uid,
        text: cleanText,
        imageUrl: uploadedImageUrl,
        imageWidth: uploadedImageWidth,
        imageHeight: uploadedImageHeight,
        ...replyToOptions,
      });

      setText('');
      setReplyingToMessage(null);
      if (selectedPhotoPreview) {
        URL.revokeObjectURL(selectedPhotoPreview);
      }
      setSelectedPhotoFile(null);
      setSelectedPhotoPreview(null);
      setUploadProgressText(null);

      setTimeout(() => scrollToBottom(true), 60);

      // Check if AI should be triggered
      const isAIRecipientDirect =
        !isGroup &&
        activeRecipient &&
        (activeRecipient.uid === GRODXG_AI_UID ||
          activeRecipient.username === 'GrodXG_AI' ||
          activeRecipient.isAI);

      const isAIMentionedInGroup =
        isGroup &&
        (cleanText.toLowerCase().includes('@grodxg ai') ||
          cleanText.toLowerCase().includes('@grodxg_ai'));

      if ((isAIRecipientDirect || isAIMentionedInGroup) && cleanText) {
        setIsAIThinking(true);
        setStreamingAIText('');

        const historyForAI = [
          ...messages,
          {
            id: 'temp_user_msg',
            conversationId: conversation.id,
            senderId: currentUserId,
            senderUsername: currentUsername,
            text: cleanText,
            createdAt: new Date().toISOString(),
          },
        ];

        streamAIChatResponse(cleanText, historyForAI, {
          onStart: () => {
            setIsAIThinking(true);
            setTimeout(() => scrollToBottom(true), 50);
          },
          onChunk: (_chunk, fullText) => {
            setIsAIThinking(false);
            setStreamingAIText(fullText);
            setTimeout(() => scrollToBottom(true), 30);
          },
          onComplete: async (fullText) => {
            setIsAIThinking(false);
            setStreamingAIText('');
            if (fullText && conversation.id) {
              await sendChatMessage({
                conversationId: conversation.id,
                senderId: GRODXG_AI_UID,
                senderUsername: 'GrodXG_AI',
                senderPhotoURL: brandAssets.aiPhotoUrl,
                recipientId: isGroup ? undefined : currentUserId,
                text: fullText,
              });
              await markConversationAsRead(conversation.id, currentUserId);
              setTimeout(() => scrollToBottom(true), 60);
            }
          },
          onError: async (err) => {
            console.warn('AI Stream Notice:', err?.message || err);
            setIsAIThinking(false);
            setStreamingAIText('');
            if (conversation.id) {
              await sendChatMessage({
                conversationId: conversation.id,
                senderId: GRODXG_AI_UID,
                senderUsername: 'GrodXG_AI',
                senderPhotoURL: brandAssets.aiPhotoUrl,
                recipientId: isGroup ? undefined : currentUserId,
                text: err.message || 'GrodXG AI şu anda kullanılamıyor.',
              });
              await markConversationAsRead(conversation.id, currentUserId);
              setTimeout(() => scrollToBottom(true), 60);
            }
          },
        });
      }
    } catch (err: any) {
      console.error('Failed to send chat message:', err);
      setPhotoError(err.message || 'Mesaj veya fotoğraf gönderilemedi.');
    } finally {
      setSending(false);
      setUploadProgressText(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isUserMutedNow) {
      e.preventDefault();
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Helper to format text with styled mentions
  const renderMessageContent = (msgText: string, isSenderMine: boolean) => {
    const parts = msgText.split(/(@GrodXG AI|@GrodXG_AI|@[\w._-]+)/g);
    return parts.map((part, i) => {
      if (part.toLowerCase() === '@grodxg ai' || part.toLowerCase() === '@grodxg_ai') {
        return (
          <span
            key={i}
            className="inline-flex items-center gap-1 font-bold text-blue-600 dark:text-blue-400 bg-blue-500/15 dark:bg-blue-400/20 px-1.5 py-0.5 rounded-md text-[11px] sm:text-xs mx-0.5 shadow-2xs"
          >
            <Sparkles className="w-3 h-3 text-blue-500 shrink-0" />
            @GrodXG AI
          </span>
        );
      }
      if (part.startsWith('@') && part.length > 1) {
        return (
          <span
            key={i}
            className="inline-flex items-center font-bold text-blue-600 dark:text-blue-400 bg-blue-500/10 dark:bg-blue-400/15 px-1.5 py-0.5 rounded-md text-[11px] sm:text-xs mx-0.5"
          >
            {part}
          </span>
        );
      }
      return <span key={i}>{part}</span>;
    });
  };

  if (!conversation) {
    return (
      <div
        id="empty-chat-placeholder"
        className="flex-1 h-full flex flex-col items-center justify-center p-8 text-center bg-slate-50/50 dark:bg-slate-900/30"
      >
        <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-4 shadow-xs">
          <MessageSquare className="w-8 h-8" />
        </div>
        <h3 className="text-base font-bold text-slate-800 dark:text-slate-200 mb-1">
          Sohbet Başlatın
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">
          Mesajlaşmak için soldaki listeden bir sohbet seçin veya yeni bir grup oluşturun.
        </p>
      </div>
    );
  }

  return (
    <div
      id="active-chat-window"
      className="flex-1 flex flex-col h-full bg-white dark:bg-slate-900 relative overflow-hidden"
    >
      {/* Fullscreen Photo Lightbox Modal */}
      {viewingImage && (
        <ImageViewerModal
          imageUrl={viewingImage.url}
          caption={viewingImage.caption}
          senderName={viewingImage.senderName}
          timestamp={viewingImage.timestamp}
          onClose={() => setViewingImage(null)}
        />
      )}

      {/* Group Info Modal */}
      {isGroup && (
        <GroupInfoModal
          isOpen={showGroupInfoModal}
          onClose={() => setShowGroupInfoModal(false)}
          conversation={conversation}
          currentUserId={currentUserId}
          registeredUsers={registeredUsers}
          onGroupUpdated={onGroupUpdated}
          onLeaveGroup={onLeaveGroup}
        />
      )}

      {/* Top Chat Header */}
      <div
        id="chat-header-bar"
        className="h-16 px-4 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md flex items-center justify-between z-10 shrink-0"
      >
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              id="chat-back-btn"
              onClick={onBack}
              aria-label="Geri"
              className="md:hidden p-1.5 -ml-1 rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          {isGroup ? (
            /* Group Header Info */
            <button
              type="button"
              onClick={() => setShowGroupInfoModal(true)}
              className="flex items-center gap-2.5 text-left group min-w-0 cursor-pointer"
            >
              {conversation.groupPhotoURL ? (
                <div className="w-10 h-10 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 dark:border-slate-800 shrink-0">
                  <img
                    src={conversation.groupPhotoURL}
                    alt={conversation.groupName}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
                  <Users className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {conversation.groupName || 'Sohbet Grubu'}
                  </span>
                </div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block truncate">
                  {(conversation.participants?.length || 0)} üye
                </span>
              </div>
            </button>
          ) : currentRecipient ? (
            /* 1-on-1 Direct Chat Header Info */
            <button
              type="button"
              id="chat-recipient-profile-btn"
              onClick={() => onOpenUserProfile(currentRecipient)}
              className="flex items-center gap-2.5 text-left group min-w-0 cursor-pointer"
            >
              <AvatarDisplay
                photoURL={currentRecipient.photoURL}
                username={currentRecipient.username}
                size="md"
                status={isAIRecipient ? undefined : isRecipientOnline ? 'online' : 'offline'}
                showStatus={!isAIRecipient}
                isAI={isAIRecipient}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {currentRecipient.accountType === 'business' && currentRecipient.businessName
                      ? currentRecipient.businessName
                      : `@${currentRecipient.username}`}
                  </span>
                  <VerifiedBadge
                    isVerified={currentRecipient.isVerified || isAIRecipient}
                    badgeType={currentRecipient.verifiedBadgeType}
                    subtitle={currentRecipient.subtitle}
                    size="sm"
                    accountName={currentRecipient.username}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  {isAIRecipient ? (
                    <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400 truncate">
                      {currentRecipient.subtitle || 'AI Asistanı'}
                    </span>
                  ) : isRecipientTyping ? (
                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 animate-pulse">
                      yazıyor...
                    </span>
                  ) : currentRecipient.accountType === 'business' ? (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      İşletme Hesabı
                    </span>
                  ) : (
                    <span
                      className={`text-[11px] font-medium truncate ${
                        isRecipientOnline
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {recipientPresenceText}
                    </span>
                  )}
                </div>
              </div>
            </button>
          ) : null}
        </div>

        {/* Action button */}
        {isGroup ? (
          <button
            type="button"
            onClick={() => setShowGroupInfoModal(true)}
            title="Grup Bilgileri"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Info className="w-4 h-4" />
          </button>
        ) : currentRecipient ? (
          <button
            type="button"
            id="view-chat-user-info-btn"
            onClick={() => onOpenUserProfile(currentRecipient)}
            title="Profili Görüntüle"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Info className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      {/* Pinned Message Bar */}
      {conversation?.pinnedMessage && (
        <div
          id="pinned-message-bar"
          className="px-4 py-2 bg-blue-50/90 dark:bg-slate-800/90 border-b border-blue-200/70 dark:border-slate-700/80 flex items-center justify-between text-xs z-10 animate-in slide-in-from-top-1 duration-150 shrink-0 select-none"
        >
          <button
            type="button"
            onClick={() => conversation.pinnedMessage?.id && scrollToMessage(conversation.pinnedMessage.id)}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
          >
            <Pin className="w-4 h-4 text-amber-500 shrink-0 fill-amber-500/20" />
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-blue-600 dark:text-blue-400 text-[11px] truncate">
                Sabitlenmiş Mesaj ({conversation.pinnedMessage.senderName})
              </span>
              <span className="text-slate-600 dark:text-slate-300 truncate text-[11px]">
                {conversation.pinnedMessage.text}
              </span>
            </div>
          </button>
          {(isGroupOwner || !isGroup) && (
            <button
              type="button"
              onClick={() => pinChatMessage(conversation.id, null)}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer transition-colors"
              title="Sabitlemeyi Kaldır"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Messages Scroll Area */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        id="chat-messages-container"
        className="flex-1 overflow-y-auto px-3 sm:px-4 py-4 space-y-3 bg-slate-50/40 dark:bg-slate-950/20"
      >
        {loading ? (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
          </div>
        ) : messages.length === 0 ? (
          <div
            id="empty-messages-state"
            className="h-full flex flex-col items-center justify-center p-6 text-center"
          >
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
              <MessageSquare className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1">
              Henüz mesaj yok
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
              {isGroup
                ? 'Grupta ilk mesajı göndererek sohbeti başlatın. @GrodXG AI yazarak yapay zekayı da çağırabilirsiniz!'
                : `İlk mesajı göndererek @${activeRecipient?.username} ile sohbeti başlatın.`}
            </p>
          </div>
        ) : (
          <>
            {messages.map((msg, index) => {
              const isMine = msg.senderId === currentUserId;
              const prevMsg = index > 0 ? messages[index - 1] : null;

              const showDateHeader =
                !prevMsg ||
                new Date(msg.createdAt).toDateString() !==
                  new Date(prevMsg.createdAt).toDateString();

              const hasImage = Boolean(msg.imageUrl);
              const hasAudio = Boolean(msg.audioUrl || msg.type === 'audio');
              const isSystemMessage = msg.senderId === 'system';

              if (isSystemMessage) {
                return (
                  <div key={msg.id || `sys-${index}`} className="flex justify-center my-2">
                    <span className="px-3 py-1 rounded-full bg-slate-200/80 dark:bg-slate-800/90 text-slate-600 dark:text-slate-400 text-[10px] font-semibold text-center max-w-md">
                      {msg.text}
                    </span>
                  </div>
                );
              }

              // Sender profile info for group messages
              const senderInfo = isGroup && !isMine
                ? conversation.participantsInfo?.[msg.senderId]
                : null;
              const senderName =
                msg.senderDisplayName ||
                senderInfo?.displayName ||
                msg.senderUsername ||
                senderInfo?.username ||
                'Kullanıcı';
              const senderPhoto = msg.senderPhotoURL || senderInfo?.photoURL || '';

              return (
                <React.Fragment key={msg.id || `msg-${index}`}>
                  {showDateHeader && (
                    <div className="flex justify-center my-3">
                      <span className="px-2.5 py-1 rounded-full bg-slate-200/70 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 text-[10px] font-semibold tracking-wide">
                        {formatMessageDateHeader(msg.createdAt)}
                      </span>
                    </div>
                  )}

                  <div
                    id={`message-bubble-${msg.id || index}`}
                    className={`flex items-end gap-1.5 group ${isMine ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isMine && (
                      <AvatarDisplay
                        photoURL={isGroup ? senderPhoto : activeRecipient?.photoURL}
                        username={isGroup ? senderName : activeRecipient?.username}
                        size="xs"
                        isAI={msg.senderId === GRODXG_AI_UID || msg.senderUsername === 'GrodXG_AI'}
                      />
                    )}

                    {/* PC Quick Options Button (Hover) */}
                    {!msg.isDeleted && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleContextMenu(msg, e);
                        }}
                        className={`opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-750 cursor-pointer ${
                          isMine ? 'order-first' : 'order-last'
                        }`}
                        title="İşlemler"
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <div
                      onContextMenu={(e) => handleContextMenu(msg, e)}
                      onTouchStart={(e) => handleTouchStart(msg, e)}
                      onTouchEnd={handleTouchEnd}
                      onTouchMove={handleTouchMove}
                      className={`max-w-[85%] sm:max-w-[70%] md:max-w-[65%] rounded-2xl text-xs sm:text-sm leading-relaxed shadow-2xs transition-all no-select-bubble select-none ${
                        highlightedMsgId === msg.id
                          ? 'ring-2 ring-blue-500 ring-offset-2 scale-[1.01]'
                          : ''
                      } ${
                        hasImage && !msg.isDeleted ? 'p-1.5 sm:p-2' : 'px-3.5 py-2.5'
                      } ${
                        isMine
                          ? 'bg-blue-600 text-white rounded-br-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700/60 rounded-bl-xs'
                      }`}
                    >
                      {/* Sender Name in Group Chat */}
                      {isGroup && !isMine && (
                        <div className="text-[10px] font-bold text-blue-600 dark:text-blue-400 mb-1 flex items-center gap-1">
                          <span>{senderName}</span>
                          {msg.senderId === GRODXG_AI_UID && (
                            <VerifiedBadge isVerified badgeType="gold" size="xs" />
                          )}
                        </div>
                      )}

                      {/* Reply Quote Banner inside Message */}
                      {msg.replyToId && !msg.isDeleted && (
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            scrollToMessage(msg.replyToId!);
                          }}
                          className={`mb-2 p-2 rounded-xl border-l-4 text-xs cursor-pointer transition-opacity hover:opacity-90 ${
                            isMine
                              ? 'bg-blue-700/60 border-white/80 text-blue-100'
                              : 'bg-slate-100 dark:bg-slate-750 border-blue-500 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <div className="font-bold text-[11px] flex items-center gap-1">
                            <CornerUpLeft className="w-3 h-3 shrink-0 opacity-80" />
                            <span>{msg.replyToSenderName || 'Yanıtlanan Mesaj'}</span>
                          </div>
                          <div className="truncate text-[11px] mt-0.5 opacity-90 font-normal">
                            {msg.replyToText || 'Mesaj'}
                          </div>
                        </div>
                      )}

                      {/* DELETED MESSAGE PLACEHOLDER */}
                      {msg.isDeleted ? (
                        <div className="flex items-center gap-1.5 italic opacity-75 py-0.5 text-xs">
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{getDeletedMessageText(msg, currentUserId)}</span>
                        </div>
                      ) : (
                        <>
                          {/* Photo Display if Message contains an Image */}
                          {hasImage && (
                            <div
                              id={`chat-photo-${msg.id || index}`}
                              onClick={() =>
                                setViewingImage({
                                  url: msg.imageUrl!,
                                  caption: msg.text,
                                  senderName: isMine ? currentUsername : senderName,
                                  timestamp: formatMessageTime(msg.createdAt),
                                })
                              }
                              className="relative group/img cursor-pointer overflow-hidden rounded-xl bg-black/10 dark:bg-black/30 mb-1"
                            >
                              <img
                                src={msg.imageUrl}
                                alt={msg.text || 'Sohbet Görseli'}
                                referrerPolicy="no-referrer"
                                className="w-full max-h-72 sm:max-h-80 object-cover rounded-xl transition-transform duration-200 group-hover/img:scale-[1.015]"
                              />
                              <div className="absolute inset-0 bg-black/0 group-hover/img:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover/img:opacity-100 rounded-xl">
                                <span className="p-2 rounded-full bg-black/60 text-white backdrop-blur-xs shadow-md">
                                  <Maximize2 className="w-4 h-4" />
                                </span>
                              </div>
                            </div>
                          )}

                          {/* Voice Message Display if Message contains Audio */}
                          {hasAudio && msg.audioUrl && (
                            <div className="mb-1">
                              <VoiceMessagePlayer
                                audioUrl={msg.audioUrl}
                                audioDuration={msg.audioDuration}
                                isOutgoing={isMine}
                              />
                            </div>
                          )}

                          {/* Text / Caption */}
                          {msg.text && (
                            <div className={hasImage ? 'px-2 pt-1 pb-0.5' : ''}>
                              {msg.senderId === GRODXG_AI_UID || msg.senderUsername === 'GrodXG_AI' ? (
                                <AIMarkdownContent content={msg.text} />
                              ) : (
                                <p className="whitespace-pre-wrap break-words">
                                  {renderMessageContent(msg.text, isMine)}
                                </p>
                              )}
                            </div>
                          )}
                        </>
                      )}

                      {/* Timestamp and Status Ticks */}
                      <div
                        className={`text-[10px] text-right flex items-center justify-end gap-1 ${
                          hasImage && !msg.isDeleted ? 'px-2 pb-0.5 pt-0.5' : 'mt-1'
                        } ${
                          isMine ? 'text-blue-100/90' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {msg.isEdited && !msg.isDeleted && (
                          <span className="text-[9px] font-medium opacity-80 mr-0.5">
                            (Düzenlendi)
                          </span>
                        )}
                        <span>{formatMessageTime(msg.createdAt)}</span>

                        {isMine && (
                          <span
                            id={`msg-status-${msg.id || index}`}
                            className="inline-flex items-center ml-0.5 shrink-0 select-none"
                          >
                            {msg.status === 'read' ? (
                              <CheckCheck className="w-3.5 h-3.5 text-cyan-300 drop-shadow-[0_0_2px_rgba(34,211,238,0.5)] stroke-[2.5]" />
                            ) : msg.status === 'delivered' ? (
                              <CheckCheck className="w-3.5 h-3.5 text-white/90 stroke-2" />
                            ) : (
                              <Check className="w-3.5 h-3.5 text-blue-200/80 stroke-2" />
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}

            {/* Recipient Typing Indicator */}
            {isRecipientTyping && (
              <div className="flex items-end gap-2 justify-start animate-in fade-in duration-200">
                <AvatarDisplay
                  photoURL={activeRecipient?.photoURL}
                  username={activeRecipient?.username}
                  size="xs"
                />
                <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-xs bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-1.5 shadow-2xs">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    @{activeRecipient?.username} yazıyor
                  </span>
                  <span className="inline-flex gap-1 items-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                  </span>
                </div>
              </div>
            )}

            {/* AI Thinking Shimmer Indicator */}
            {isAIThinking && (
              <AIThinkingShimmer photoURL={brandAssets.aiPhotoUrl} />
            )}

            {/* Live Streaming AI Response Bubble */}
            {streamingAIText && (
              <div className="flex items-end gap-2 justify-start animate-in fade-in duration-150">
                <AvatarDisplay
                  photoURL={brandAssets.aiPhotoUrl}
                  username="GrodXG_AI"
                  size="xs"
                  isAI
                />
                <div className="max-w-[85%] sm:max-w-[70%] md:max-w-[65%] rounded-2xl text-xs sm:text-sm leading-relaxed px-3.5 py-2.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700/60 rounded-bl-xs shadow-2xs">
                  <AIMarkdownContent content={streamingAIText} isStreaming={true} />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} className="h-1" />
          </>
        )}
      </div>

      {/* Floating Scroll to Bottom Button */}
      {showScrollBottomBtn && (
        <button
          type="button"
          id="scroll-to-bottom-btn"
          onClick={() => scrollToBottom(true)}
          className="absolute bottom-24 right-6 p-2 rounded-full bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 shadow-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all z-20 cursor-pointer animate-in fade-in zoom-in-90"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      )}

      {/* Non-Member Banner (if user left or was removed from group) */}
      {!isMember && (
        <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border-t border-amber-200 dark:border-amber-900/50 flex items-center justify-center text-xs font-semibold text-amber-700 dark:text-amber-400 gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Bu gruptan ayrıldınız veya çıkarıldınız. Artık mesaj gönderemezsiniz.</span>
        </div>
      )}

      {/* Photo Upload / Send Error Banner */}
      {photoError && (
        <div
          id="chat-photo-error-banner"
          className="px-4 py-2 bg-rose-50 dark:bg-rose-950/70 border-t border-rose-200 dark:border-rose-800 flex items-center justify-between text-xs text-rose-700 dark:text-rose-300"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span className="truncate">{photoError}</span>
          </div>
          <button
            type="button"
            onClick={() => setPhotoError(null)}
            className="p-1 text-rose-500 hover:text-rose-700 dark:hover:text-rose-200 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Photo Attachment Preview Bar */}
      {selectedPhotoPreview && (
        <div
          id="chat-photo-attachment-preview"
          className="px-4 py-3 bg-slate-100/90 dark:bg-slate-850/90 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-slate-300 dark:border-slate-700 shadow-2xs">
              <img
                src={selectedPhotoPreview}
                alt="Önizleme"
                className="w-full h-full object-cover"
              />
              {uploadProgressText && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white">
                  <Loader2 className="w-4 h-4 animate-spin" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block truncate">
                {selectedPhotoFile?.name || 'Görsel eklendi'}
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {uploadProgressText || 'Aşağıya bir açıklama yazıp Gönder\'e basabilirsiniz.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            id="cancel-photo-attachment-btn"
            disabled={sending}
            onClick={handleRemoveSelectedPhoto}
            className="p-1.5 rounded-xl bg-slate-200/80 dark:bg-slate-750 text-slate-600 dark:text-slate-300 hover:text-rose-600 transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Recording Error Banner */}
      {recordingError && (
        <div
          id="chat-recording-error-banner"
          className="px-4 py-2 bg-rose-50 dark:bg-rose-950/70 border-t border-rose-200 dark:border-rose-800 flex items-center justify-between text-xs text-rose-700 dark:text-rose-300 z-10"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span className="truncate">{recordingError}</span>
          </div>
          <button
            type="button"
            onClick={() => setRecordingError(null)}
            className="p-1 text-rose-500 hover:text-rose-700 dark:hover:text-rose-200 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Reply Preview Banner */}
      {replyingToMessage && (
        <div
          id="chat-reply-preview-banner"
          className="px-4 py-2 bg-blue-50/90 dark:bg-slate-800/90 border-t border-blue-200 dark:border-slate-700 flex items-center justify-between text-xs text-slate-800 dark:text-slate-200 z-10 animate-in slide-in-from-bottom-1 duration-150 shrink-0 select-none"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <CornerUpLeft className="w-4 h-4 text-blue-500 shrink-0" />
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-blue-600 dark:text-blue-400 text-[11px] truncate">
                Yanıtlanıyor: {replyingToMessage.senderDisplayName || replyingToMessage.senderUsername || 'Kullanıcı'}
              </span>
              <span className="text-slate-600 dark:text-slate-300 truncate text-[11px]">
                {replyingToMessage.text || (replyingToMessage.type === 'audio' ? '🎤 Sesli Mesaj' : '📷 Fotoğraf')}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReplyingToMessage(null)}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Edit Preview Banner */}
      {editingMessage && (
        <div
          id="chat-edit-preview-banner"
          className="px-4 py-2 bg-emerald-50/90 dark:bg-slate-800/90 border-t border-emerald-200 dark:border-slate-700 flex items-center justify-between text-xs text-slate-800 dark:text-slate-200 z-10 animate-in slide-in-from-bottom-1 duration-150 shrink-0 select-none"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <Edit3 className="w-4 h-4 text-emerald-500 shrink-0" />
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-emerald-600 dark:text-emerald-400 text-[11px]">
                Mesaj Düzenleniyor
              </span>
              <span className="text-slate-600 dark:text-slate-300 truncate text-[11px]">
                {editingMessage.text}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingMessage(null);
              setText('');
            }}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Input Bar Section */}
      {isMember && (
        <div
          id="chat-input-bar"
          className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800 shrink-0 relative"
        >
          {/* Hidden Preview Audio Element */}
          {audioPreviewUrl && (
            <audio
              ref={previewAudioRef}
              src={audioPreviewUrl}
              onEnded={() => setIsPreviewPlaying(false)}
              onPause={() => setIsPreviewPlaying(false)}
              onPlay={() => setIsPreviewPlaying(true)}
              onError={() => setIsPreviewPlaying(false)}
              className="hidden"
            />
          )}

          {/* MODE 1: ACTIVE RECORDING BAR */}
          {isUserMutedNow ? (
            /* LOCKED MUTE BAR FOR MUTED USERS */
            <div
              id="chat-muted-locked-bar"
              className="bg-amber-500/10 dark:bg-amber-950/40 border border-amber-500/30 rounded-2xl p-3 sm:p-3.5 text-center flex flex-col sm:flex-row items-center justify-between gap-3 animate-in fade-in"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <VolumeX className="w-5 h-5" />
                </div>
                <div className="text-left min-w-0">
                  <span className="text-xs font-bold text-amber-800 dark:text-amber-300 block truncate">
                    Susturuldunuz — {getRemainingMuteString()} kaldı
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                    {getRemainingMuteString()
                      ? 'Bu süre boyunca mesaj gönderemezsiniz.'
                      : 'Susturma süreniz dolmak üzere...'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 bg-amber-500/15 dark:bg-amber-500/20 px-3 py-1.5 rounded-xl border border-amber-500/30 text-xs font-mono font-bold text-amber-700 dark:text-amber-300">
                <Clock className="w-4 h-4" />
                <span>{getRemainingMuteString() || '00:00'}</span>
              </div>
            </div>
          ) : isRecording ? (
            <div className="flex items-center justify-between gap-3 bg-rose-50 dark:bg-rose-950/40 p-2.5 rounded-2xl border border-rose-200 dark:border-rose-900/60 animate-in fade-in duration-150">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="relative flex h-3 w-3 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-600"></span>
                </span>
                <span className="font-mono text-xs sm:text-sm font-bold text-rose-600 dark:text-rose-400">
                  {formatDurationStr(recordingDuration)}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
                  (Ses kaydediliyor...)
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  id="cancel-voice-recording-btn"
                  onClick={cancelRecording}
                  className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5 text-slate-500" />
                  <span>İptal</span>
                </button>

                <button
                  type="button"
                  id="stop-voice-recording-btn"
                  onClick={stopRecording}
                  className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Durdur</span>
                </button>
              </div>
            </div>
          ) : audioPreviewUrl ? (
            /* MODE 2: RECORDING PREVIEW & SEND BAR */
            <div className="flex items-center justify-between gap-3 bg-blue-50/80 dark:bg-slate-800 p-2.5 rounded-2xl border border-blue-200 dark:border-slate-700 animate-in fade-in duration-150">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <button
                  type="button"
                  id="play-voice-preview-btn"
                  onClick={togglePreviewPlay}
                  className="w-9 h-9 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer shadow-xs"
                >
                  {isPreviewPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>

                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 font-mono">
                    🎤 Ses Kaydı ({formatDurationStr(recordingDuration)})
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Göndermeden önce dinleyebilirsiniz
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  id="delete-voice-preview-btn"
                  onClick={deletePreview}
                  disabled={sending}
                  className="px-3 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 dark:bg-rose-950/60 dark:hover:bg-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Sil</span>
                </button>

                <button
                  type="button"
                  id="send-voice-message-btn"
                  onClick={handleSendVoiceMessage}
                  disabled={sending}
                  className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
                >
                  {sending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>Gönder</span>
                </button>
              </div>
            </div>
          ) : (
            /* MODE 3: NORMAL TEXT / PHOTO / VOICE INPUT FORM */
            <>
              {/* Emoji Picker Popover */}
              {showEmojiPicker && (
                <div
                  ref={emojiPickerRef}
                  className="absolute bottom-16 left-3 z-50 shadow-2xl rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-in fade-in slide-in-from-bottom-2 duration-150"
                >
                  <EmojiPicker
                    theme={Theme.AUTO}
                    onEmojiClick={(emojiData) => {
                      setText((prev) => prev + emojiData.emoji);
                    }}
                    autoFocusSearch={false}
                    width={320}
                    height={380}
                  />
                </div>
              )}

              {/* Mention Suggestions Popover */}
              {showMentions && mentionCandidates().length > 0 && (
                <div
                  ref={mentionRef}
                  className="absolute bottom-16 left-12 z-50 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden max-h-48 w-64 divide-y divide-slate-100 dark:divide-slate-700/60 animate-in fade-in duration-150"
                >
                  <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/90 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                    Bahset / Mention
                  </div>
                  <div className="max-h-40 overflow-y-auto">
                    {mentionCandidates().map((candidate) => (
                      <button
                        key={candidate.id}
                        type="button"
                        onClick={() => handleSelectMention(candidate.displayName)}
                        className="w-full px-3 py-2 flex items-center justify-between hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {candidate.isAI ? (
                            <div className="w-6 h-6 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                              <Bot className="w-3.5 h-3.5" />
                            </div>
                          ) : (
                            <AvatarDisplay username={candidate.username} size="xs" />
                          )}
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                            @{candidate.displayName}
                          </span>
                        </div>
                        {candidate.isAI && <VerifiedBadge isVerified badgeType="gold" size="xs" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Hidden File Input */}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handlePhotoSelect}
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                id="chat-image-file-input"
              />

              <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                {/* Emoji Toggle Button */}
                <button
                  type="button"
                  onClick={() => setShowEmojiPicker((prev) => !prev)}
                  title="Emoji Ekle"
                  className={`p-2.5 rounded-xl transition-colors shrink-0 cursor-pointer ${
                    showEmojiPicker
                      ? 'bg-blue-100 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                      : 'text-slate-500 dark:text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Smile className="w-5 h-5" />
                </button>

                {/* Photo Select Button */}
                <button
                  type="button"
                  id="attach-photo-btn"
                  disabled={sending}
                  onClick={() => fileInputRef.current?.click()}
                  title="Fotoğraf Ekle"
                  className="p-2.5 rounded-xl text-slate-500 dark:text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <ImageIcon className="w-5 h-5" />
                </button>

                {/* Voice Recording Microphone Button */}
                <button
                  type="button"
                  id="start-voice-recording-btn"
                  disabled={sending || Boolean(selectedPhotoFile)}
                  onClick={startRecording}
                  title="Sesli Mesaj Kaydet"
                  className="p-2.5 rounded-xl text-slate-500 dark:text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Mic className="w-5 h-5" />
                </button>

                {/* Text Input */}
                <div className="flex-1 relative">
                  <input
                    id="chat-message-input"
                    type="text"
                    value={text}
                    disabled={sending}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    placeholder={
                      selectedPhotoFile
                        ? 'Fotoğraf açıklaması yazın...'
                        : isGroup
                        ? 'Mesaj yazın (@GrodXG AI bahsedin)...'
                        : `@${activeRecipient?.username} kullanıcısına mesaj yazın...`
                    }
                    autoComplete="off"
                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all disabled:opacity-60"
                  />
                </div>

                {/* Send Button */}
                <button
                  type="submit"
                  id="send-message-btn"
                  disabled={(!text.trim() && !selectedPhotoFile) || sending}
                  className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:hover:bg-blue-600 text-white font-medium transition-colors flex items-center justify-center shrink-0 cursor-pointer shadow-xs"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* Message Context Menu Popover */}
      {contextMenuMsg && contextMenuPos && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center select-none"
          onClick={() => setContextMenuMsg(null)}
        >
          {/* Backdrop */}
          <div className="fixed inset-0 bg-black/25 backdrop-blur-[1px] animate-in fade-in duration-150" />

          {/* Context Menu Box */}
          <div
            style={{
              position: 'fixed',
              left: `${Math.min(Math.max(12, contextMenuPos.x - 70), (typeof window !== 'undefined' ? window.innerWidth : 400) - 190)}px`,
              top: `${Math.min(Math.max(12, contextMenuPos.y - 30), (typeof window !== 'undefined' ? window.innerHeight : 600) - 230)}px`,
            }}
            onClick={(e) => e.stopPropagation()}
            className="z-50 w-48 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200/90 dark:border-slate-700 py-1.5 text-xs sm:text-sm font-medium animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Reply */}
            <button
              type="button"
              onClick={() => {
                const msg = contextMenuMsg;
                setContextMenuMsg(null);
                setEditingMessage(null);
                setReplyingToMessage(msg);
                setTimeout(() => {
                  document.getElementById('chat-message-input')?.focus();
                }, 50);
              }}
              className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 transition-colors text-left cursor-pointer"
            >
              <CornerUpLeft className="w-4 h-4 text-blue-500 shrink-0" />
              <span>Yanıtla</span>
            </button>

            {/* Copy (only if has text & not deleted) */}
            {Boolean(contextMenuMsg.text) && !contextMenuMsg.isDeleted && (
              <button
                type="button"
                onClick={() => handleCopyMessage(contextMenuMsg)}
                className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 transition-colors text-left cursor-pointer"
              >
                <Copy className="w-4 h-4 text-slate-500 shrink-0" />
                <span>{copySuccessId === contextMenuMsg.id ? 'Kopyalandı!' : 'Kopyala'}</span>
              </button>
            )}

            {/* Pin / Unpin */}
            {(isGroupOwner || !isGroup) && !contextMenuMsg.isDeleted && (
              <button
                type="button"
                onClick={async () => {
                  const msg = contextMenuMsg;
                  const isPinned = conversation?.pinnedMessageId === msg.id;
                  setContextMenuMsg(null);
                  await pinChatMessage(conversation.id, isPinned ? null : msg);
                }}
                className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 transition-colors text-left cursor-pointer"
              >
                {conversation?.pinnedMessageId === contextMenuMsg.id ? (
                  <>
                    <PinOff className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>Sabitlemeyi Kaldır</span>
                  </>
                ) : (
                  <>
                    <Pin className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>Sabitle</span>
                  </>
                )}
              </button>
            )}

            {/* Edit (only own text message & not deleted & not AI) */}
            {contextMenuMsg.senderId === currentUserId &&
              !contextMenuMsg.isDeleted &&
              contextMenuMsg.type === 'text' &&
              contextMenuMsg.senderId !== GRODXG_AI_UID && (
                <button
                  type="button"
                  onClick={() => {
                    const msg = contextMenuMsg;
                    setContextMenuMsg(null);
                    setReplyingToMessage(null);
                    setEditingMessage(msg);
                    setText(msg.text);
                    setTimeout(() => {
                      document.getElementById('chat-message-input')?.focus();
                    }, 50);
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 transition-colors text-left cursor-pointer"
                >
                  <Edit3 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Düzenle</span>
                </button>
              )}

            {/* Delete */}
            {(contextMenuMsg.senderId === currentUserId || isGroupOwner || isGroupOwner) &&
              !contextMenuMsg.isDeleted && (
                <button
                  type="button"
                  onClick={async () => {
                    const msgId = contextMenuMsg.id;
                    setContextMenuMsg(null);
                    const role: 'owner' | 'admin' | 'member' = isGroupOwner
                      ? 'owner'
                      : isGroupOwner
                      ? 'admin'
                      : 'member';
                    await deleteChatMessage(conversation.id, msgId, currentUserId, role);
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors text-left cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>Mesajı Sil</span>
                </button>
              )}
          </div>
        </div>
      )}
    </div>
  );
};

