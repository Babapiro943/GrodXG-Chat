import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { Conversation, Message } from '../types';
import {
  getLocalConversations,
  getLocalMessages,
  LOCAL_CHAT_EVENT,
} from './chatService';

/**
 * Checks if current user is in an admin session
 */
export const isAdminSession = (): boolean => {
  return Boolean(sessionStorage.getItem('grodchat_admin_token'));
};

/**
 * Real-time subscription to ALL conversations for Admin Chat Logs
 */
export const subscribeToAllConversationsForAdmin = (
  onUpdate: (conversations: Conversation[]) => void
): (() => void) => {
  let fbUnsubscribe: (() => void) | null = null;

  // Local storage real-time listener fallback
  const readLocal = () => {
    const all = getLocalConversations();
    const list = Object.values(all).sort((a, b) => {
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

  if (isFirebaseConfigured && db) {
    try {
      const convsRef = collection(db, 'conversations');

      fbUnsubscribe = onSnapshot(
        convsRef,
        (snapshot) => {
          const list: Conversation[] = [];
          snapshot.forEach((d) => {
            const data = d.data() as Conversation;
            list.push({ ...data, id: d.id });
          });

          // Sort descending by last message timestamp or updatedAt/createdAt
          list.sort((a, b) => {
            const parseTime = (val: any) => {
              if (!val) return 0;
              if (val.toDate && typeof val.toDate === 'function') return val.toDate().getTime();
              if (val.seconds) return val.seconds * 1000;
              return new Date(val).getTime() || 0;
            };

            const timeA = Math.max(
              parseTime(a.lastMessage?.createdAt),
              parseTime(a.lastMessageAt),
              parseTime(a.updatedAt),
              parseTime(a.createdAt)
            );
            const timeB = Math.max(
              parseTime(b.lastMessage?.createdAt),
              parseTime(b.lastMessageAt),
              parseTime(b.updatedAt),
              parseTime(b.createdAt)
            );
            return timeB - timeA;
          });

          onUpdate(list);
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

/**
 * Real-time subscription to ALL messages of a specific conversation for Admin Chat Logs
 */
export const subscribeToConversationMessagesForAdmin = (
  conversationId: string,
  onUpdate: (messages: Message[]) => void
): (() => void) => {
  let fbUnsubscribe: (() => void) | null = null;

  // Local storage fallback
  const readLocal = () => {
    const allMsgs = getLocalMessages();
    const list = allMsgs[conversationId] || [];
    list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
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

          // Extra safety sort by time
          list.sort((a, b) => {
            const parseTime = (val: any) => {
              if (!val) return 0;
              if (val.toDate && typeof val.toDate === 'function') return val.toDate().getTime();
              if (val.seconds) return val.seconds * 1000;
              return new Date(val).getTime() || 0;
            };
            return parseTime(a.createdAt) - parseTime(b.createdAt);
          });

          onUpdate(list);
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
