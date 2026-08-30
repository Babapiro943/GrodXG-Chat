import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  increment,
  Unsubscribe,
} from 'firebase/firestore';
import { db, isFirebaseConfigured, getUserProfile, getProjectStorageKey, getLocalUsers, saveLocalUsers } from '../config/firebase';
import { getMuteRemainingText } from './adminUserService';
import { GRODXG_AI_UID } from './brandService';
import { Conversation, Message, UserProfile } from '../types';

export const LOCAL_CONVERSATIONS_KEY = getProjectStorageKey('conversations');
export const LOCAL_MESSAGES_KEY = getProjectStorageKey('messages');
export const LOCAL_CHAT_EVENT = 'grodchat_local_chat_update';

// Local storage fallback helpers
export const getLocalConversations = (): Record<string, Conversation> => {
  try {
    const raw = localStorage.getItem(LOCAL_CONVERSATIONS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export const saveLocalConversations = (data: Record<string, Conversation>) => {
  localStorage.setItem(LOCAL_CONVERSATIONS_KEY, JSON.stringify(data));
  window.dispatchEvent(new CustomEvent(LOCAL_CHAT_EVENT));
};

export const getLocalMessages = (): Record<string, Message[]> => {
  try {
    const raw = localStorage.getItem(LOCAL_MESSAGES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export const saveLocalMessages = (data: Record<string, Message[]>) => {
  localStorage.setItem(LOCAL_MESSAGES_KEY, JSON.stringify(data));
  window.dispatchEvent(new CustomEvent(LOCAL_CHAT_EVENT));
};

/**
 * Generates a deterministic conversation ID for 1-on-1 chats
 */
export const getConversationId = (uid1: string, uid2: string): string => {
  return [uid1, uid2].sort().join('_');
};

/**
 * Get or create a 1-on-1 conversation between two real users
 */
export const getOrCreateConversation = async (
  currentUser: UserProfile,
  otherUser: UserProfile
): Promise<Conversation> => {
  const conversationId = getConversationId(currentUser.uid, otherUser.uid);

  const initialConversation: Conversation = {
    id: conversationId,
    participants: [currentUser.uid, otherUser.uid],
    participantDetails: {
      [currentUser.uid]: {
        uid: currentUser.uid,
        username: currentUser.username,
        displayName: currentUser.displayName || '',
        photoURL: currentUser.photoURL || '',
        isOnline: true,
        lastSeen: new Date().toISOString(),
      },
      [otherUser.uid]: {
        uid: otherUser.uid,
        username: otherUser.username,
        displayName: otherUser.displayName || '',
        photoURL: otherUser.photoURL || '',
        isOnline: Boolean(otherUser.isOnline || otherUser.status === 'online'),
        lastSeen: otherUser.lastSeen || new Date().toISOString(),
      },
    },
    participantsInfo: {
      [currentUser.uid]: {
        uid: currentUser.uid,
        username: currentUser.username,
        displayName: currentUser.displayName || '',
        photoURL: currentUser.photoURL || '',
        isOnline: true,
        lastSeen: new Date().toISOString(),
      },
      [otherUser.uid]: {
        uid: otherUser.uid,
        username: otherUser.username,
        displayName: otherUser.displayName || '',
        photoURL: otherUser.photoURL || '',
        isOnline: Boolean(otherUser.isOnline || otherUser.status === 'online'),
        lastSeen: otherUser.lastSeen || new Date().toISOString(),
      },
    },
    updatedAt: new Date().toISOString(),
    typing: {},
  };

  if (isFirebaseConfigured && db) {
    try {
      const convRef = doc(db, 'conversations', conversationId);
      const snap = await getDoc(convRef);
      if (!snap.exists()) {
        await setDoc(convRef, initialConversation);
        return initialConversation;
      } else {
        const existingData = snap.data() as Conversation;
        // Update participant details cache seamlessly
        await updateDoc(convRef, {
          [`participantDetails.${currentUser.uid}`]: initialConversation.participantDetails![currentUser.uid],
          [`participantDetails.${otherUser.uid}`]: initialConversation.participantDetails![otherUser.uid],
          [`participantsInfo.${currentUser.uid}`]: initialConversation.participantsInfo![currentUser.uid],
          [`participantsInfo.${otherUser.uid}`]: initialConversation.participantsInfo![otherUser.uid],
        });
        return { ...existingData, id: conversationId };
      }
    } catch (err) {
      console.error('Firestore getOrCreateConversation error:', err);
    }
  }

  // Local storage fallback
  const convs = getLocalConversations();
  if (!convs[conversationId]) {
    convs[conversationId] = initialConversation;
    saveLocalConversations(convs);
  }
  return convs[conversationId] || initialConversation;
};

/**
 * Subscribes to real-time conversations of a user
 */
export const subscribeToUserConversations = (
  userId: string,
  onUpdate: (conversations: Conversation[]) => void
): (() => void) => {
  let fbUnsubscribe: (() => void) | null = null;

  // Local storage real-time listener
  const readLocal = () => {
    const all = getLocalConversations();
    const list = Object.values(all)
      .filter((c) => c.participants && c.participants.includes(userId))
      .sort((a, b) => {
        const timeA = new Date(a.lastMessage?.createdAt || a.lastMessageAt || a.updatedAt || 0).getTime();
        const timeB = new Date(b.lastMessage?.createdAt || b.lastMessageAt || b.updatedAt || 0).getTime();
        return timeB - timeA;
      });
    onUpdate(list);
  };

  readLocal();
  const handler = () => readLocal();
  window.addEventListener(LOCAL_CHAT_EVENT, handler);
  window.addEventListener('storage', handler);

  if (isFirebaseConfigured && db && userId) {
    try {
      const convsRef = collection(db, 'conversations');
      const q = query(
        convsRef,
        where('participants', 'array-contains', userId)
      );

      fbUnsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const list: Conversation[] = [];
          snapshot.forEach((d) => {
            const data = d.data() as Conversation;
            list.push({ ...data, id: d.id });
          });
          
          // 1. Instantly update UI with actual Firebase snapshot
          const sortedList = list.sort((a, b) => {
            const timeA = new Date(a.lastMessage?.createdAt || a.lastMessageAt || a.updatedAt || 0).getTime();
            const timeB = new Date(b.lastMessage?.createdAt || b.lastMessageAt || b.updatedAt || 0).getTime();
            return timeB - timeA;
          });
          onUpdate(sortedList);
          
          // 2. Background sync to local cache
          try {
            const localMap = getLocalConversations();
            list.forEach((c) => {
              localMap[c.id] = { ...(localMap[c.id] || {}), ...c };
            });
            saveLocalConversations(localMap);
          } catch (e) {
            // Ignore quota errors
          }
        },
        () => {
          readLocal();
        }
      );
    } catch {
      // Local storage fallback
    }
  }

  return () => {
    if (fbUnsubscribe) {
      try {
        fbUnsubscribe();
      } catch {
        // Ignored
      }
    }
    window.removeEventListener(LOCAL_CHAT_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
};

/**
 * Subscribes to real-time messages in a conversation
 */
export const subscribeToMessages = (
  conversationId: string,
  onUpdate: (messages: Message[]) => void
): (() => void) => {
  let fbUnsubscribe: (() => void) | null = null;

  // Local storage real-time listener
  const readLocal = () => {
    const all = getLocalMessages();
    const list = all[conversationId] || [];
    onUpdate(list);
  };

  readLocal();
  const handler = () => readLocal();
  window.addEventListener(LOCAL_CHAT_EVENT, handler);
  window.addEventListener('storage', handler);

  if (isFirebaseConfigured && db && conversationId) {
    try {
      const messagesRef = collection(db, 'conversations', conversationId, 'messages');
      const q = query(messagesRef, orderBy('createdAt', 'asc'));

      fbUnsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const list: Message[] = [];
          snapshot.forEach((d) => {
            list.push({ ...d.data(), id: d.id } as Message);
          });
          
          // 1. Immediately update UI with true server state
          onUpdate(list);
          
          // 2. Background sync to local cache
          try {
            const all = getLocalMessages();
            all[conversationId] = list;
            saveLocalMessages(all);
          } catch (e) {
            // Ignore quota errors
          }
        },
        () => {
          readLocal();
        }
      );
    } catch {
      // Local fallback active
    }
  }

  return () => {
    if (fbUnsubscribe) {
      try {
        fbUnsubscribe();
      } catch {
        // Ignored
      }
    }
    window.removeEventListener(LOCAL_CHAT_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
};

export interface SendMessageOptions {
  conversationId: string;
  senderId: string;
  text?: string;
  imageUrl?: string;
  imageWidth?: number;
  imageHeight?: number;
  audioUrl?: string;
  audioDuration?: number;
  type?: 'text' | 'image' | 'audio';
  senderUsername?: string;
  senderDisplayName?: string;
  senderPhotoURL?: string;
  recipientId?: string;
  replyToId?: string;
  replyToSenderId?: string;
  replyToSenderName?: string;
  replyToText?: string;
  replyToType?: 'text' | 'image' | 'audio';
}

/**
 * Sends a real-time message to a conversation (text, photo, or voice message)
 */
export const sendChatMessage = async (
  arg1: string | SendMessageOptions,
  arg2?: string,
  arg3?: string,
  arg4?: string
): Promise<void> => {
  let conversationId = '';
  let senderId = '';
  let text = '';
  let imageUrl: string | undefined = undefined;
  let imageWidth: number | undefined = undefined;
  let imageHeight: number | undefined = undefined;
  let audioUrl: string | undefined = undefined;
  let audioDuration: number | undefined = undefined;
  let type: 'text' | 'image' | 'audio' | undefined = undefined;
  let recipientId = '';
  let senderUsername: string | undefined = undefined;
  let senderDisplayName: string | undefined = undefined;
  let senderPhotoURL: string | undefined = undefined;
  let replyToId: string | undefined = undefined;
  let replyToSenderId: string | undefined = undefined;
  let replyToSenderName: string | undefined = undefined;
  let replyToText: string | undefined = undefined;
  let replyToType: 'text' | 'image' | 'audio' | undefined = undefined;

  if (typeof arg1 === 'object') {
    conversationId = arg1.conversationId;
    senderId = arg1.senderId;
    text = arg1.text || '';
    imageUrl = arg1.imageUrl;
    imageWidth = arg1.imageWidth;
    imageHeight = arg1.imageHeight;
    audioUrl = arg1.audioUrl;
    audioDuration = arg1.audioDuration;
    type = arg1.type;
    recipientId = arg1.recipientId || '';
    senderUsername = arg1.senderUsername;
    senderDisplayName = arg1.senderDisplayName;
    senderPhotoURL = arg1.senderPhotoURL;
    replyToId = arg1.replyToId;
    replyToSenderId = arg1.replyToSenderId;
    replyToSenderName = arg1.replyToSenderName;
    replyToText = arg1.replyToText;
    replyToType = arg1.replyToType;
  } else {
    conversationId = arg1;
    senderId = arg2 || '';
    text = arg3 || '';
    imageUrl = arg4;
  }

  const trimmed = (text || '').trim();
  const hasImage = Boolean(imageUrl && imageUrl.trim());
  const hasAudio = Boolean(audioUrl && audioUrl.trim());

  // Message must have either text, image or audio
  if ((!trimmed && !hasImage && !hasAudio) || !conversationId || !senderId) return;

  // Check if sender is banned or muted
  if (senderId && senderId !== GRODXG_AI_UID) {
    const senderProfile = await getUserProfile(senderId);
    if (senderProfile) {
      if (senderProfile.banned || senderProfile.isBanned) {
        throw new Error('Hesabınız erişime kapatılmıştır (banlanmıştır). Mesaj gönderemezsiniz.');
      }
      if (senderProfile.mutedUntil && new Date(senderProfile.mutedUntil).getTime() > Date.now()) {
        const remainingStr = getMuteRemainingText(senderProfile.mutedUntil);
        throw new Error(`Hesabınız ${remainingStr} boyunca susturulmuştur. Mesaj gönderemezsiniz.`);
      }
    }
  }

  if (!recipientId && !conversationId.startsWith('group_')) {
    const parts = conversationId.split('_');
    recipientId = parts.find((p) => p !== senderId) || '';
  }

  const msgType: 'text' | 'image' | 'audio' = type || (hasAudio ? 'audio' : hasImage ? 'image' : 'text');

  const now = new Date().toISOString();
  const messageData: Omit<Message, 'id'> = {
    conversationId,
    senderId,
    type: msgType,
    ...(senderUsername ? { senderUsername } : {}),
    ...(senderDisplayName ? { senderDisplayName } : {}),
    ...(senderPhotoURL ? { senderPhotoURL } : {}),
    text: trimmed,
    createdAt: now,
    status: 'sent',
    ...(hasImage ? { imageUrl: imageUrl!.trim(), imageWidth, imageHeight } : {}),
    ...(hasAudio ? { audioUrl: audioUrl!.trim(), audioDuration: audioDuration || 0 } : {}),
    ...(replyToId
      ? {
          replyToId,
          replyToSenderId,
          replyToSenderName,
          replyToText,
          replyToType,
        }
      : {}),
  };

  let previewText = trimmed;
  if (hasAudio) {
    const durSecs = Math.round(audioDuration || 0);
    const m = Math.floor(durSecs / 60).toString().padStart(2, '0');
    const s = Math.floor(durSecs % 60).toString().padStart(2, '0');
    previewText = `🎤 Sesli Mesaj (${m}:${s})`;
  } else if (hasImage) {
    previewText = trimmed ? `📷 ${trimmed}` : '📷 Fotoğraf';
  }

  if (isFirebaseConfigured && db) {
    try {
      const messagesRef = collection(db, 'conversations', conversationId, 'messages');
      const addedDoc = await addDoc(messagesRef, messageData);

      const convRef = doc(db, 'conversations', conversationId);
      const convSnap = await getDoc(convRef);
      const convData = convSnap.exists() ? (convSnap.data() as Conversation) : null;

      const updateData: Record<string, any> = {
        lastMessage: {
          id: addedDoc.id,
          text: previewText,
          type: msgType,
          ...(hasImage ? { imageUrl: imageUrl!.trim() } : {}),
          ...(hasAudio ? { audioUrl: audioUrl!.trim() } : {}),
          senderId,
          ...(senderUsername ? { senderUsername } : {}),
          createdAt: now,
          status: 'sent',
          isEdited: false,
          isDeleted: false,
        },
        lastMessageText: previewText,
        ...(hasImage ? { lastMessageImageUrl: imageUrl!.trim() } : {}),
        lastMessageAt: now,
        updatedAt: now,
        [`typing.${senderId}`]: 0,
        [`unreadCount.${senderId}`]: 0,
      };

      if (convData?.isGroup && convData.participants) {
        convData.participants.forEach((p) => {
          if (p !== senderId) {
            updateData[`unreadCount.${p}`] = increment(1);
          }
        });
      } else if (recipientId) {
        updateData[`unreadCount.${recipientId}`] = increment(1);
      }

      await setDoc(convRef, updateData, { merge: true });
      return;
    } catch (err) {
      console.error('Firestore sendChatMessage error:', err);
    }
  }

  // Local fallback
  const allMsgs = getLocalMessages();
  const list = allMsgs[conversationId] || [];
  const newMsg: Message = {
    ...messageData,
    id: `local_msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
  };
  list.push(newMsg);
  allMsgs[conversationId] = list;
  saveLocalMessages(allMsgs);

  const convs = getLocalConversations();
  if (convs[conversationId]) {
    const conv = convs[conversationId];
    conv.lastMessage = {
      text: previewText,
      ...(hasImage ? { imageUrl: imageUrl!.trim() } : {}),
      senderId,
      ...(senderUsername ? { senderUsername } : {}),
      createdAt: now,
      status: 'sent',
    };
    conv.lastMessageText = previewText;
    if (hasImage) {
      conv.lastMessageImageUrl = imageUrl!.trim();
    }
    conv.lastMessageAt = now;
    conv.updatedAt = now;
    if (!conv.unreadCount) conv.unreadCount = {};

    if (conv.isGroup && conv.participants) {
      conv.participants.forEach((p) => {
        if (p !== senderId) {
          conv.unreadCount![p] = (conv.unreadCount![p] || 0) + 1;
        }
      });
    } else if (recipientId) {
      conv.unreadCount[recipientId] = (conv.unreadCount[recipientId] || 0) + 1;
    }
    if (conv.typing) {
      conv.typing[senderId] = 0;
    }
    saveLocalConversations(convs);
  }
};

/**
 * Helper to sync the lastMessage preview of a conversation with its latest message in Firestore & LocalStorage
 */
export const syncConversationLastMessage = async (conversationId: string): Promise<void> => {
  if (!conversationId) return;

  if (isFirebaseConfigured && db) {
    try {
      const messagesRef = collection(db, 'conversations', conversationId, 'messages');
      const snap = await getDocs(messagesRef);

      const convRef = doc(db, 'conversations', conversationId);

      if (!snap.empty) {
        const docs = snap.docs.map((d) => ({ ...d.data(), id: d.id } as Message));
        docs.sort((a, b) => {
          const parseTime = (val: any) => {
            if (!val) return 0;
            if (val.toDate && typeof val.toDate === 'function') return val.toDate().getTime();
            if (val.seconds) return val.seconds * 1000;
            return new Date(val).getTime() || 0;
          };
          return parseTime(a.createdAt) - parseTime(b.createdAt);
        });

        const msg = docs[docs.length - 1];

        let previewText = msg.text || '';
        if (msg.isDeleted) {
          previewText = 'Bu mesaj silindi.';
        } else if (msg.type === 'audio' || msg.audioUrl) {
          const durSecs = Math.round(msg.audioDuration || 0);
          const m = Math.floor(durSecs / 60).toString().padStart(2, '0');
          const s = Math.floor(durSecs % 60).toString().padStart(2, '0');
          previewText = `🎤 Sesli Mesaj (${m}:${s})`;
        } else if (msg.type === 'image' || msg.imageUrl) {
          previewText = msg.text ? `📷 ${msg.text}` : '📷 Fotoğraf';
        }

        const lastMessageObj: Record<string, any> = {
          id: msg.id,
          text: msg.isDeleted ? 'Bu mesaj silindi.' : (msg.text || previewText),
          type: msg.type || 'text',
          senderId: msg.senderId,
          ...(msg.senderUsername ? { senderUsername: msg.senderUsername } : {}),
          createdAt: msg.createdAt,
          status: msg.status || 'sent',
          isEdited: Boolean(msg.isEdited),
          isDeleted: Boolean(msg.isDeleted),
          ...(msg.imageUrl && !msg.isDeleted ? { imageUrl: msg.imageUrl } : {}),
          ...(msg.audioUrl && !msg.isDeleted ? { audioUrl: msg.audioUrl } : {}),
        };

        await setDoc(
          convRef,
          {
            lastMessage: lastMessageObj,
            lastMessageText: previewText,
            lastMessageAt: msg.createdAt,
            updatedAt: msg.createdAt,
          },
          { merge: true }
        );
      } else {
        await setDoc(
          convRef,
          {
            lastMessage: null,
            lastMessageText: '',
          },
          { merge: true }
        );
      }
    } catch (err) {
      console.error('syncConversationLastMessage Firestore error:', err);
    }
  }

  // Also sync LocalStorage
  try {
    const allMsgs = getLocalMessages();
    const list = allMsgs[conversationId] || [];
    const sorted = [...list].sort((a, b) => {
      const parseTime = (val: any) => {
        if (!val) return 0;
        if (val.toDate && typeof val.toDate === 'function') return val.toDate().getTime();
        if (val.seconds) return val.seconds * 1000;
        return new Date(val).getTime() || 0;
      };
      return parseTime(a.createdAt) - parseTime(b.createdAt);
    });
    const lastMsg = sorted.length > 0 ? sorted[sorted.length - 1] : null;

    const convs = getLocalConversations();
    if (convs[conversationId]) {
      if (lastMsg) {
        let previewText = lastMsg.text || '';
        if (lastMsg.isDeleted) {
          previewText = 'Bu mesaj silindi.';
        } else if (lastMsg.type === 'audio' || lastMsg.audioUrl) {
          const durSecs = Math.round(lastMsg.audioDuration || 0);
          const m = Math.floor(durSecs / 60).toString().padStart(2, '0');
          const s = Math.floor(durSecs % 60).toString().padStart(2, '0');
          previewText = `🎤 Sesli Mesaj (${m}:${s})`;
        } else if (lastMsg.type === 'image' || lastMsg.imageUrl) {
          previewText = lastMsg.text ? `📷 ${lastMsg.text}` : '📷 Fotoğraf';
        }

        convs[conversationId].lastMessage = {
          id: lastMsg.id,
          text: lastMsg.isDeleted ? 'Bu mesaj silindi.' : (lastMsg.text || previewText),
          type: lastMsg.type || 'text',
          senderId: lastMsg.senderId,
          ...(lastMsg.senderUsername ? { senderUsername: lastMsg.senderUsername } : {}),
          createdAt: lastMsg.createdAt,
          status: lastMsg.status || 'sent',
          isEdited: Boolean(lastMsg.isEdited),
          isDeleted: Boolean(lastMsg.isDeleted),
          ...(lastMsg.imageUrl && !lastMsg.isDeleted ? { imageUrl: lastMsg.imageUrl } : {}),
          ...(lastMsg.audioUrl && !lastMsg.isDeleted ? { audioUrl: lastMsg.audioUrl } : {}),
        };
        convs[conversationId].lastMessageText = previewText;
        convs[conversationId].lastMessageAt = lastMsg.createdAt;
        convs[conversationId].updatedAt = lastMsg.createdAt;
      } else {
        convs[conversationId].lastMessage = undefined;
        convs[conversationId].lastMessageText = '';
      }
      saveLocalConversations(convs);
    }
  } catch (err) {
    console.error('syncConversationLastMessage LocalStorage error:', err);
  }
};

/**
 * Edits a text message in a conversation.
 */
export const editChatMessage = async (
  conversationId: string,
  messageId: string,
  newText: string
): Promise<void> => {
  if (!conversationId || !messageId || !newText.trim()) return;
  const now = new Date().toISOString();
  const trimmed = newText.trim();

  if (isFirebaseConfigured && db) {
    try {
      const msgRef = doc(db, 'conversations', conversationId, 'messages', messageId);
      await setDoc(msgRef, { text: trimmed, isEdited: true, updatedAt: now }, { merge: true });
    } catch (err) {
      console.error('Firestore editChatMessage error:', err);
    }
  }

  // Local storage update
  const allMsgs = getLocalMessages();
  const list = allMsgs[conversationId] || [];
  const idx = list.findIndex((m) => m.id === messageId);
  if (idx !== -1) {
    list[idx].text = trimmed;
    list[idx].isEdited = true;
    list[idx].updatedAt = now;
    allMsgs[conversationId] = list;
    saveLocalMessages(allMsgs);
  }

  await syncConversationLastMessage(conversationId);
};

/**
 * Marks a message as deleted in a conversation with deletion metadata.
 */
export const deleteChatMessage = async (
  conversationId: string,
  messageId: string,
  deletedByUserId?: string,
  deletedByRole?: 'owner' | 'admin' | 'member'
): Promise<void> => {
  if (!conversationId || !messageId) return;
  const now = new Date().toISOString();

  const updateData: Record<string, any> = {
    isDeleted: true,
    text: 'Bu mesaj silindi.',
    isEdited: false,
    updatedAt: now,
    deletedAt: now,
  };

  if (deletedByUserId) {
    updateData.deletedBy = deletedByUserId;
  }
  if (deletedByRole) {
    updateData.deletedByRole = deletedByRole;
  }

  if (isFirebaseConfigured && db) {
    try {
      const msgRef = doc(db, 'conversations', conversationId, 'messages', messageId);
      await setDoc(msgRef, updateData, { merge: true });
    } catch (err) {
      console.error('Firestore deleteChatMessage error:', err);
    }
  }

  // Local storage update
  const allMsgs = getLocalMessages();
  const list = allMsgs[conversationId] || [];
  const idx = list.findIndex((m) => m.id === messageId);
  if (idx !== -1) {
    list[idx].isDeleted = true;
    if (deletedByUserId) list[idx].deletedBy = deletedByUserId;
    if (deletedByRole) list[idx].deletedByRole = deletedByRole;
    list[idx].deletedAt = now;
    list[idx].text = 'Bu mesaj silindi.';
    list[idx].isEdited = false;
    delete list[idx].imageUrl;
    delete list[idx].audioUrl;
    list[idx].updatedAt = now;
    allMsgs[conversationId] = list;
    saveLocalMessages(allMsgs);
  }

  await syncConversationLastMessage(conversationId);
};

/**
 * Pins or unpins a message in a conversation.
 */
export const pinChatMessage = async (
  conversationId: string,
  message: Message | null
): Promise<void> => {
  if (!conversationId) return;
  const now = new Date().toISOString();

  const pinnedData = message
    ? {
        pinnedMessageId: message.id,
        pinnedMessage: {
          id: message.id,
          text:
            message.text ||
            (message.type === 'audio' ? '🎤 Sesli Mesaj' : '📷 Fotoğraf'),
          senderName: message.senderDisplayName || message.senderUsername || 'Kullanıcı',
        },
        updatedAt: now,
      }
    : {
        pinnedMessageId: null,
        pinnedMessage: null,
        updatedAt: now,
      };

  if (isFirebaseConfigured && db) {
    try {
      const convRef = doc(db, 'conversations', conversationId);
      await setDoc(convRef, pinnedData, { merge: true });
    } catch (err) {
      console.error('Firestore pinChatMessage error:', err);
    }
  }

  // Local storage update
  const convs = getLocalConversations();
  if (convs[conversationId]) {
    convs[conversationId].pinnedMessageId = pinnedData.pinnedMessageId;
    convs[conversationId].pinnedMessage = pinnedData.pinnedMessage;
    saveLocalConversations(convs);
  }
};

/**
 * Marks all incoming messages in a conversation as READ by current user
 * and resets unread counter for current user.
 */
export const markConversationAsRead = async (
  conversationId: string,
  currentUserId: string
): Promise<void> => {
  if (!conversationId || !currentUserId) return;
  const now = new Date().toISOString();

  // 1. Always update local storage so local state is instantly in sync
  const convs = getLocalConversations();
  if (convs[conversationId]) {
    const conv = convs[conversationId];
    if (!conv.unreadCount) conv.unreadCount = {};
    conv.unreadCount[currentUserId] = 0;
    if (conv.lastMessage && conv.lastMessage.senderId !== currentUserId) {
      conv.lastMessage.status = 'read';
    }
    saveLocalConversations(convs);
  }

  const allMsgs = getLocalMessages();
  if (allMsgs[conversationId]) {
    let hasChanges = false;
    allMsgs[conversationId] = allMsgs[conversationId].map((m) => {
      if (m.senderId !== currentUserId && m.status !== 'read') {
        hasChanges = true;
        return { ...m, status: 'read', readAt: now };
      }
      return m;
    });
    if (hasChanges) {
      saveLocalMessages(allMsgs);
    }
  }

  // 2. Real Firestore Update (uses dot notation key to only target currentUserId's unread counter)
  if (isFirebaseConfigured && db) {
    try {
      const convRef = doc(db, 'conversations', conversationId);

      // Reset unreadCount ONLY for current user without destroying other participants' counts!
      await setDoc(
        convRef,
        {
          [`unreadCount.${currentUserId}`]: 0,
        },
        { merge: true }
      );

      // Fetch recent messages in conversation to update unread status
      const messagesRef = collection(db, 'conversations', conversationId, 'messages');
      const q = query(messagesRef, orderBy('createdAt', 'desc'), limit(50));
      const snap = await getDocs(q);

      const updatePromises: Promise<any>[] = [];
      snap.forEach((d) => {
        const msg = d.data() as Message;
        if (msg.senderId !== currentUserId && msg.status !== 'read') {
          updatePromises.push(
            updateDoc(doc(db, 'conversations', conversationId, 'messages', d.id), {
              status: 'read',
              readAt: now,
            })
          );
        }
      });

      if (updatePromises.length > 0) {
        await Promise.all(updatePromises);
      }

      // If last message was from the other user, mark lastMessage.status as read
      const convSnap = await getDoc(convRef);
      if (convSnap.exists()) {
        const convData = convSnap.data() as Conversation;
        if (
          convData.lastMessage &&
          convData.lastMessage.senderId !== currentUserId &&
          convData.lastMessage.status !== 'read'
        ) {
          await setDoc(
            convRef,
            {
              lastMessage: {
                ...convData.lastMessage,
                status: 'read',
              },
            },
            { merge: true }
          );
        }
      }
    } catch (err) {
      console.error('Firestore markConversationAsRead error:', err);
    }
  }
};

/**
 * Marks incoming messages as DELIVERED when recipient is reachable/receives them
 */
export const markMessagesAsDelivered = async (
  conversationId: string,
  currentUserId: string
): Promise<void> => {
  if (!conversationId || !currentUserId) return;
  const now = new Date().toISOString();

  if (isFirebaseConfigured && db) {
    try {
      const messagesRef = collection(db, 'conversations', conversationId, 'messages');
      const q = query(messagesRef, orderBy('createdAt', 'desc'), limit(50));
      const snap = await getDocs(q);

      const updatePromises: Promise<any>[] = [];
      snap.forEach((d) => {
        const msg = d.data() as Message;
        if (msg.senderId !== currentUserId && (!msg.status || msg.status === 'sent')) {
          updatePromises.push(
            updateDoc(doc(db, 'conversations', conversationId, 'messages', d.id), {
              status: 'delivered',
              deliveredAt: now,
            })
          );
        }
      });

      if (updatePromises.length > 0) {
        await Promise.all(updatePromises);
      }

      // Also mark lastMessage.status as delivered if sent
      const convRef = doc(db, 'conversations', conversationId);
      const convSnap = await getDoc(convRef);
      if (convSnap.exists()) {
        const convData = convSnap.data() as Conversation;
        if (
          convData.lastMessage &&
          convData.lastMessage.senderId !== currentUserId &&
          convData.lastMessage.status === 'sent'
        ) {
          await setDoc(
            convRef,
            {
              lastMessage: {
                ...convData.lastMessage,
                status: 'delivered',
              },
            },
            { merge: true }
          );
        }
      }
      return;
    } catch (err) {
      // Handled silently
    }
  }

  // Local fallback
  const allMsgs = getLocalMessages();
  if (allMsgs[conversationId]) {
    let hasChanges = false;
    allMsgs[conversationId] = allMsgs[conversationId].map((m) => {
      if (m.senderId !== currentUserId && (!m.status || m.status === 'sent')) {
        hasChanges = true;
        return { ...m, status: 'delivered', deliveredAt: now };
      }
      return m;
    });
    if (hasChanges) {
      saveLocalMessages(allMsgs);
    }
  }
};

/**
 * Updates typing status for a user in a conversation
 */
export const updateTypingStatus = async (
  conversationId: string,
  userId: string,
  isTyping: boolean
): Promise<void> => {
  const typingValue = isTyping ? Date.now() : 0;

  if (isFirebaseConfigured && db) {
    try {
      const convRef = doc(db, 'conversations', conversationId);
      await updateDoc(convRef, {
        [`typing.${userId}`]: typingValue,
      });
      return;
    } catch (err) {
      // Typing updates can fail gracefully if conversation not yet persisted
    }
  }

  // Local fallback
  const convs = getLocalConversations();
  if (convs[conversationId]) {
    if (!convs[conversationId].typing) convs[conversationId].typing = {};
    convs[conversationId].typing![userId] = typingValue;
    saveLocalConversations(convs);
  }
};

export const setTypingStatus = updateTypingStatus;

/**
 * Subscribes to another user's live profile & presence (isOnline, lastSeen)
 */
export const subscribeToUserProfile = (
  userId: string,
  onUpdate: (profile: UserProfile | null) => void
): (() => void) => {
  if (!userId) return () => {};

  let fbUnsubscribe: (() => void) | null = null;

  // Local storage listener
  const readLocal = () => {
    const users = getLocalUsers();
    onUpdate(users[userId] || null);
  };

  readLocal();
  window.addEventListener('storage', readLocal);
  window.addEventListener('grodchat_presence_update', readLocal);

  if (isFirebaseConfigured && db && userId) {
    try {
      const userRef = doc(db, 'users', userId);
      fbUnsubscribe = onSnapshot(
        userRef,
        (snap) => {
          if (snap.exists()) {
            onUpdate(snap.data() as UserProfile);
          } else {
            readLocal();
          }
        },
        () => {
          readLocal();
        }
      );
    } catch {
      // Local fallback active
    }
  }

  return () => {
    if (fbUnsubscribe) {
      try {
        fbUnsubscribe();
      } catch {
        // Ignored
      }
    }
    window.removeEventListener('storage', readLocal);
    window.removeEventListener('grodchat_presence_update', readLocal);
  };
};

/**
 * Updates automatic user presence (isOnline, status, lastSeen)
 */
export const updateUserPresence = async (
  userId: string,
  isOnline: boolean
): Promise<void> => {
  if (!userId) return;
  const now = new Date().toISOString();
  const presenceData = {
    uid: userId,
    isOnline,
    status: isOnline ? ('online' as const) : ('offline' as const),
    lastSeen: now,
    updatedAt: now,
  };

  // 1. Update local presence immediately for zero latency
  try {
    const users = getLocalUsers();
    if (users[userId]) {
      users[userId] = {
        ...users[userId],
        ...presenceData,
      };
      saveLocalUsers(users);
      window.dispatchEvent(new CustomEvent('grodchat_presence_update'));
    }
  } catch {
    // Ignored
  }

  // 2. Sync with Firebase
  if (isFirebaseConfigured && db) {
    try {
      const userRef = doc(db, 'users', userId);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        await updateDoc(userRef, {
          isOnline: presenceData.isOnline,
          status: presenceData.status,
          lastSeen: presenceData.lastSeen,
          updatedAt: presenceData.updatedAt,
        });
      }
    } catch {
      // Silently fall back to local presence
    }
  }
};

/**
 * Creates a new Group Conversation
 */
export interface CreateGroupOptions {
  groupName: string;
  groupPhotoURL?: string;
  creator: UserProfile;
  selectedMembers: UserProfile[];
}

export const createGroupConversation = async (options: CreateGroupOptions): Promise<Conversation> => {
  const { groupName, groupPhotoURL, creator, selectedMembers } = options;
  const groupId = `group_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

  const allMembersMap: Record<string, UserProfile> = {};
  allMembersMap[creator.uid] = creator;
  selectedMembers.forEach((m) => {
    allMembersMap[m.uid] = m;
  });

  const participants = Object.keys(allMembersMap);

  const participantDetails: Record<string, any> = {};
  const participantsInfo: Record<string, any> = {};

  participants.forEach((uid) => {
    const user = allMembersMap[uid];
    const info = {
      uid: user.uid,
      username: user.username,
      displayName: user.displayName || user.username,
      photoURL: user.photoURL || '',
      isOnline: Boolean(user.isOnline || user.status === 'online'),
      lastSeen: user.lastSeen || new Date().toISOString(),
      isVerified: user.isVerified,
      verifiedBadgeType: user.verifiedBadgeType,
    };
    participantDetails[uid] = info;
    participantsInfo[uid] = info;
  });

  const now = new Date().toISOString();
  const groupConv: Conversation = {
    id: groupId,
    isGroup: true,
    groupName: groupName.trim(),
    groupPhotoURL: groupPhotoURL || '',
    groupOwnerId: creator.uid,
    participants,
    participantDetails,
    participantsInfo,
    createdAt: now,
    updatedAt: now,
    lastMessageAt: now,
    unreadCount: {},
  };

  if (isFirebaseConfigured && db) {
    try {
      const convRef = doc(db, 'conversations', groupId);
      await setDoc(convRef, groupConv);

      const messagesRef = collection(db, 'conversations', groupId, 'messages');
      await addDoc(messagesRef, {
        conversationId: groupId,
        senderId: 'system',
        text: `${creator.displayName || creator.username} "${groupName}" grubunu oluşturdu.`,
        createdAt: now,
        status: 'read',
      });

      return groupConv;
    } catch (err) {
      console.error('Firestore createGroupConversation error:', err);
    }
  }

  // Local storage fallback
  const convs = getLocalConversations();
  convs[groupId] = groupConv;
  saveLocalConversations(convs);

  const allMsgs = getLocalMessages();
  allMsgs[groupId] = [
    {
      id: `sys_${Date.now()}`,
      conversationId: groupId,
      senderId: 'system',
      text: `${creator.displayName || creator.username} "${groupName}" grubunu oluşturdu.`,
      createdAt: now,
      status: 'read',
    },
  ];
  saveLocalMessages(allMsgs);

  return groupConv;
};

/**
 * Updates group name and/or group photo (Creator/Owner only)
 */
export const updateGroupDetails = async (
  groupId: string,
  requesterId: string,
  updates: { groupName?: string; groupPhotoURL?: string }
): Promise<void> => {
  const now = new Date().toISOString();
  const convs = getLocalConversations();
  const localConv = convs[groupId];

  if (localConv && localConv.groupOwnerId && localConv.groupOwnerId !== requesterId) {
    throw new Error('Yalnızca grup kurucusu grup bilgilerini değiştirebilir.');
  }

  // 1. Update local state immediately
  if (localConv) {
    if (updates.groupName !== undefined) localConv.groupName = updates.groupName.trim();
    if (updates.groupPhotoURL !== undefined) localConv.groupPhotoURL = updates.groupPhotoURL;
    localConv.updatedAt = now;
    saveLocalConversations(convs);
  }

  // 2. Sync with Firebase Firestore safely
  if (isFirebaseConfigured && db) {
    try {
      const convRef = doc(db, 'conversations', groupId);
      const snap = await getDoc(convRef);
      if (snap.exists()) {
        const data = snap.data() as Conversation;
        if (data.groupOwnerId && data.groupOwnerId !== requesterId) {
          throw new Error('Yalnızca grup kurucusu grup bilgilerini değiştirebilir.');
        }
        await updateDoc(convRef, {
          ...(updates.groupName !== undefined ? { groupName: updates.groupName.trim() } : {}),
          ...(updates.groupPhotoURL !== undefined ? { groupPhotoURL: updates.groupPhotoURL } : {}),
          updatedAt: now,
        });
      }
    } catch (err: any) {
      if (err?.message?.includes('Yalnızca')) {
        throw err;
      }
      // Silently fall back to local update
    }
  }
};

/**
 * Adds members to a group (Creator/Owner only)
 */
export const addGroupMembers = async (
  groupId: string,
  requesterId: string,
  newUsers: UserProfile[]
): Promise<void> => {
  const now = new Date().toISOString();
  const convs = getLocalConversations();
  const localConv = convs[groupId];

  if (localConv && localConv.groupOwnerId && localConv.groupOwnerId !== requesterId) {
    throw new Error('Yalnızca grup kurucusu üye ekleyebilir.');
  }

  const existingSet = new Set(localConv?.participants || []);
  const usersToAdd = newUsers.filter((u) => !existingSet.has(u.uid));
  if (usersToAdd.length === 0) return;

  // 1. Update local state immediately
  if (localConv) {
    localConv.participants = [...Array.from(existingSet), ...usersToAdd.map((u) => u.uid)];
    if (!localConv.participantDetails) localConv.participantDetails = {};
    if (!localConv.participantsInfo) localConv.participantsInfo = {};
    usersToAdd.forEach((u) => {
      const info = {
        uid: u.uid,
        username: u.username,
        displayName: u.displayName || u.username,
        photoURL: u.photoURL || '',
        isOnline: Boolean(u.isOnline || u.status === 'online'),
        lastSeen: u.lastSeen || now,
        isVerified: u.isVerified,
        verifiedBadgeType: u.verifiedBadgeType,
      };
      localConv.participantDetails![u.uid] = info;
      localConv.participantsInfo![u.uid] = info;
    });
    localConv.updatedAt = now;
    saveLocalConversations(convs);

    const allMsgs = getLocalMessages();
    const list = allMsgs[groupId] || [];
    const names = usersToAdd.map((u) => u.displayName || u.username).join(', ');
    list.push({
      id: `sys_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      conversationId: groupId,
      senderId: 'system',
      text: `${names} gruba eklendi.`,
      createdAt: now,
      status: 'read',
    });
    allMsgs[groupId] = list;
    saveLocalMessages(allMsgs);
  }

  // 2. Sync with Firebase Firestore safely
  if (isFirebaseConfigured && db) {
    try {
      const convRef = doc(db, 'conversations', groupId);
      const snap = await getDoc(convRef);
      if (snap.exists()) {
        const data = snap.data() as Conversation;
        if (data.groupOwnerId && data.groupOwnerId !== requesterId) {
          throw new Error('Yalnızca grup kurucusu üye ekleyebilir.');
        }

        const existingParticipants = new Set(data.participants || []);
        const toAdd = newUsers.filter((u) => !existingParticipants.has(u.uid));

        if (toAdd.length > 0) {
          const updatedParticipants = [...Array.from(existingParticipants), ...toAdd.map((u) => u.uid)];
          const updatedDetails = { ...(data.participantDetails || {}) };
          const updatedInfo = { ...(data.participantsInfo || {}) };

          toAdd.forEach((u) => {
            const info = {
              uid: u.uid,
              username: u.username,
              displayName: u.displayName || u.username,
              photoURL: u.photoURL || '',
              isOnline: Boolean(u.isOnline || u.status === 'online'),
              lastSeen: u.lastSeen || now,
              isVerified: u.isVerified,
              verifiedBadgeType: u.verifiedBadgeType,
            };
            updatedDetails[u.uid] = info;
            updatedInfo[u.uid] = info;
          });

          await updateDoc(convRef, {
            participants: updatedParticipants,
            participantDetails: updatedDetails,
            participantsInfo: updatedInfo,
            updatedAt: now,
          });

          const names = toAdd.map((u) => u.displayName || u.username).join(', ');
          const messagesRef = collection(db, 'conversations', groupId, 'messages');
          await addDoc(messagesRef, {
            conversationId: groupId,
            senderId: 'system',
            text: `${names} gruba eklendi.`,
            createdAt: now,
            status: 'read',
          });
        }
      }
    } catch (err: any) {
      if (err?.message?.includes('Yalnızca')) {
        throw err;
      }
      // Silently fall back to local update
    }
  }
};

/**
 * Removes a member from a group (Owner or Admin)
 */
export const removeGroupMember = async (
  groupId: string,
  requesterId: string,
  targetUserId: string
): Promise<void> => {
  const now = new Date().toISOString();
  const convs = getLocalConversations();
  const localConv = convs[groupId];

  if (localConv) {
    const isOwner = localConv.groupOwnerId === requesterId;
    if (!isOwner) {
      throw new Error('Yalnızca grup kurucusu üye çıkarabilir.');
    }
    if (targetUserId === localConv.groupOwnerId) {
      throw new Error('Grup kurucusu gruptan çıkarılamaz.');
    }
    if (targetUserId === requesterId) {
      throw new Error('Kendinizi gruptan çıkaramazsınız. Lütfen "Gruptan Ayrıl" seçeneğini kullanın.');
    }

    const targetUser =
      localConv.participantsInfo?.[targetUserId]?.displayName ||
      localConv.participantsInfo?.[targetUserId]?.username ||
      'Kullanıcı';
    localConv.participants = (localConv.participants || []).filter((p) => p !== targetUserId);
    if (localConv.participantDetails) delete localConv.participantDetails[targetUserId];
    if (localConv.participantsInfo) delete localConv.participantsInfo[targetUserId];
    localConv.updatedAt = now;
    saveLocalConversations(convs);

    const allMsgs = getLocalMessages();
    const list = allMsgs[groupId] || [];
    list.push({
      id: `sys_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      conversationId: groupId,
      senderId: 'system',
      text: `${targetUser} gruptan çıkarıldı.`,
      createdAt: now,
      status: 'read',
    });
    allMsgs[groupId] = list;
    saveLocalMessages(allMsgs);
  }

  // 2. Sync with Firebase Firestore safely
  if (isFirebaseConfigured && db) {
    try {
      const convRef = doc(db, 'conversations', groupId);
      const snap = await getDoc(convRef);
      if (snap.exists()) {
        const data = snap.data() as Conversation;
        const isOwner = data.groupOwnerId === requesterId;

        if (!isOwner) {
          throw new Error('Yalnızca grup kurucusu üye çıkarabilir.');
        }
        if (targetUserId === data.groupOwnerId) {
          throw new Error('Grup kurucusu gruptan çıkarılamaz.');
        }
        if (targetUserId === requesterId) {
          throw new Error('Kendinizi gruptan çıkaramazsınız. Lütfen "Gruptan Ayrıl" seçeneğini kullanın.');
        }

        const updatedParticipants = (data.participants || []).filter((p) => p !== targetUserId);
        const targetUser =
          data.participantsInfo?.[targetUserId]?.displayName ||
          data.participantsInfo?.[targetUserId]?.username ||
          'Kullanıcı';

        await updateDoc(convRef, {
          participants: updatedParticipants,
          updatedAt: now,
        });

        const messagesRef = collection(db, 'conversations', groupId, 'messages');
        await addDoc(messagesRef, {
          conversationId: groupId,
          senderId: 'system',
          text: `${targetUser} gruptan çıkarıldı.`,
          createdAt: now,
          status: 'read',
        });
      }
    } catch (err: any) {
      if (err?.message?.includes('Yalnızca') || err?.message?.includes('çıkarılamaz') || err?.message?.includes('Kendinizi')) {
        throw err;
      }
      // Silently fall back to local update
    }
  }
};

/**
 * Leaves a group
 */
export const leaveGroup = async (groupId: string, userId: string): Promise<void> => {
  const now = new Date().toISOString();
  const convs = getLocalConversations();
  const localConv = convs[groupId];

  if (localConv) {
    const participants = localConv.participants || [];
    if (localConv.groupOwnerId === userId && participants.length > 1) {
      throw new Error('Grup kurucusu gruptan ayrılamaz. Lütfen gruptan ayrılmadan önce kuruculuğu başka bir üyeye devredin.');
    }
    const userName =
      localConv.participantsInfo?.[userId]?.displayName ||
      localConv.participantsInfo?.[userId]?.username ||
      'Kullanıcı';
    localConv.participants = participants.filter((p) => p !== userId);
    if (localConv.participantDetails) delete localConv.participantDetails[userId];
    if (localConv.participantsInfo) delete localConv.participantsInfo[userId];
    localConv.updatedAt = now;
    saveLocalConversations(convs);

    const allMsgs = getLocalMessages();
    const list = allMsgs[groupId] || [];
    list.push({
      id: `sys_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      conversationId: groupId,
      senderId: 'system',
      text: `${userName} gruptan ayrıldı.`,
      createdAt: now,
      status: 'read',
    });
    allMsgs[groupId] = list;
    saveLocalMessages(allMsgs);
  }

  // 2. Sync with Firebase Firestore safely
  if (isFirebaseConfigured && db) {
    try {
      const convRef = doc(db, 'conversations', groupId);
      const snap = await getDoc(convRef);
      if (snap.exists()) {
        const data = snap.data() as Conversation;
        const participants = data.participants || [];

        if (data.groupOwnerId === userId && participants.length > 1) {
          throw new Error('Grup kurucusu gruptan ayrılamaz. Lütfen gruptan ayrılmadan önce kuruculuğu başka bir üyeye devredin.');
        }

        const userName =
          data.participantsInfo?.[userId]?.displayName ||
          data.participantsInfo?.[userId]?.username ||
          'Kullanıcı';

        const updatedParticipants = participants.filter((p) => p !== userId);

        await updateDoc(convRef, {
          participants: updatedParticipants,
          updatedAt: now,
        });

        const messagesRef = collection(db, 'conversations', groupId, 'messages');
        await addDoc(messagesRef, {
          conversationId: groupId,
          senderId: 'system',
          text: `${userName} gruptan ayrıldı.`,
          createdAt: now,
          status: 'read',
        });
      }
    } catch (err: any) {
      if (err?.message?.includes('ayrılamaz')) {
        throw err;
      }
      // Silently fall back to local update
    }
  }
};

/**
 * Transfers group ownership to another member
 */
export const transferGroupOwnership = async (
  groupId: string,
  requesterId: string,
  newOwnerId: string
): Promise<void> => {
  const now = new Date().toISOString();
  const convs = getLocalConversations();
  const localConv = convs[groupId];

  if (localConv) {
    if (localConv.groupOwnerId && localConv.groupOwnerId !== requesterId) {
      throw new Error('Yalnızca mevcut kurucu yetki devri yapabilir.');
    }
    if (newOwnerId === requesterId) {
      throw new Error('Zaten grup kurucususunuz.');
    }
    if (localConv.participants && !localConv.participants.includes(newOwnerId)) {
      throw new Error('Yeni kurucu grup üyesi olmalıdır.');
    }
    const newOwnerName =
      localConv.participantsInfo?.[newOwnerId]?.displayName ||
      localConv.participantsInfo?.[newOwnerId]?.username ||
      'Kullanıcı';

    localConv.groupOwnerId = newOwnerId;
    localConv.updatedAt = now;
    saveLocalConversations(convs);

    const allMsgs = getLocalMessages();
    const list = allMsgs[groupId] || [];
    list.push({
      id: `sys_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      conversationId: groupId,
      senderId: 'system',
      text: `Grup kuruculuğu ${newOwnerName} kullanıcısına devredildi.`,
      createdAt: now,
      status: 'read',
    });
    allMsgs[groupId] = list;
    saveLocalMessages(allMsgs);
  }

  // 2. Sync with Firebase Firestore safely
  if (isFirebaseConfigured && db) {
    try {
      const convRef = doc(db, 'conversations', groupId);
      const snap = await getDoc(convRef);
      if (snap.exists()) {
        const data = snap.data() as Conversation;
        if (data.groupOwnerId && data.groupOwnerId !== requesterId) {
          throw new Error('Yalnızca mevcut kurucu yetki devri yapabilir.');
        }
        if (!data.participants.includes(newOwnerId)) {
          throw new Error('Yeni kurucu grup üyesi olmalıdır.');
        }
        if (newOwnerId === requesterId) {
          throw new Error('Zaten grup kurucususunuz.');
        }

        const newOwnerName =
          data.participantsInfo?.[newOwnerId]?.displayName ||
          data.participantsInfo?.[newOwnerId]?.username ||
          'Kullanıcı';

        await updateDoc(convRef, {
          groupOwnerId: newOwnerId,
          updatedAt: now,
        });

        const messagesRef = collection(db, 'conversations', groupId, 'messages');
        await addDoc(messagesRef, {
          conversationId: groupId,
          senderId: 'system',
          text: `Grup kuruculuğu ${newOwnerName} kullanıcısına devredildi.`,
          createdAt: now,
          status: 'read',
        });
      }
    } catch (err: any) {
      if (err?.message?.includes('Yalnızca') || err?.message?.includes('kurucususunuz') || err?.message?.includes('üyesi olmalıdır')) {
        throw err;
      }
      // Silently fall back to local update
    }
  }
};
