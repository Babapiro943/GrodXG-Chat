import { db, isFirebaseConfigured, getLocalUsers, saveLocalUsers, getProjectStorageKey } from '../config/firebase';
import { UserProfile, AccountType } from '../types';
import { collection, doc, onSnapshot, setDoc, deleteDoc, query, orderBy } from 'firebase/firestore';

/**
 * Check if a user is currently banned
 */
export const isUserBanned = (user?: UserProfile | null): boolean => {
  if (!user) return false;
  return Boolean(user.banned || user.isBanned);
};

/**
 * Check if a user is currently muted
 */
export const isUserMuted = (user?: UserProfile | null): boolean => {
  if (!user || !user.mutedUntil) return false;
  const mutedUntilTime = new Date(user.mutedUntil).getTime();
  return mutedUntilTime > Date.now();
};

/**
 * Get human-readable text for remaining mute time
 */
export const getMuteRemainingText = (mutedUntil?: string | null): string => {
  if (!mutedUntil) return '';
  const diffMs = new Date(mutedUntil).getTime() - Date.now();
  if (diffMs <= 0) return '';
  const diffMinutes = Math.ceil(diffMs / (1000 * 60));
  if (diffMinutes < 60) {
    return `${diffMinutes} dakika`;
  }
  const diffHours = Math.ceil(diffMinutes / 60);
  return `${diffHours} saat`;
};

/**
 * Check if the current session has admin privileges
 */
export const isAdminSession = (): boolean => {
  const token = sessionStorage.getItem('grodchat_admin_token');
  return Boolean(token);
};

/**
 * Real-time subscription to all registered users for Admin panel
 */
export const subscribeToAllUsersForAdmin = (
  callback: (users: UserProfile[]) => void
): (() => void) => {
  let fbUnsubscribe: (() => void) | null = null;

  const readLocal = () => {
    const local = getLocalUsers();
    const list = Object.values(local).filter((u) => u.uid !== 'grodxg-ai-system-uid');
    list.sort((a, b) => (a.username || '').localeCompare(b.username || ''));
    callback(list);
  };

  readLocal();
  window.addEventListener('storage', readLocal);
  window.addEventListener('grodchat_local_users_update', readLocal);

  if (isFirebaseConfigured && db) {
    try {
      const usersRef = collection(db, 'users');
      fbUnsubscribe = onSnapshot(
        usersRef,
        (snap) => {
          const users: UserProfile[] = [];
          snap.forEach((d) => {
            const data = d.data() as UserProfile;
            if (data.uid !== 'grodxg-ai-system-uid') {
              users.push(data);
            }
          });
          users.sort((a, b) => (a.username || '').localeCompare(b.username || ''));
          callback(users);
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
    window.removeEventListener('grodchat_local_users_update', readLocal);
  };
};

/**
 * Admin updates a user's accountType ('business' | 'personal')
 * Must NOT change or affect isVerified status!
 */
export const adminUpdateAccountType = async (
  targetUid: string,
  accountType: AccountType
): Promise<void> => {
  if (!isAdminSession()) {
    throw new Error('Bu işlemi yalnızca yetkili yöneticiler gerçekleştirebilir.');
  }

  const now = new Date().toISOString();
  const updateData: Partial<UserProfile> = {
    accountType,
    updatedAt: now,
  };

  // If reverting to personal, keep business fields or clear them gracefully
  if (accountType === 'personal') {
    updateData.businessName = undefined;
    updateData.businessUsername = undefined;
    updateData.businessCategory = undefined;
    updateData.businessDescription = undefined;
  }

  if (isFirebaseConfigured && db) {
    try {
      const userRef = doc(db, 'users', targetUid);
      await setDoc(userRef, updateData, { merge: true });
    } catch (err: any) {
      console.error('Firestore adminUpdateAccountType error:', err);
      throw new Error('Kullanıcı hesap türü güncellenirken bir hata oluştu: ' + (err.message || ''));
    }
  }

  // Local storage update
  const localUsers = getLocalUsers();
  if (localUsers[targetUid]) {
    localUsers[targetUid] = {
      ...localUsers[targetUid],
      ...updateData,
    };
    saveLocalUsers(localUsers);
  }
};

/**
 * Admin updates a user's isVerified status (true | false)
 * Must NOT change or affect accountType status!
 */
export const adminUpdateVerifiedStatus = async (
  targetUid: string,
  isVerified: boolean
): Promise<void> => {
  if (!isAdminSession()) {
    throw new Error('Bu işlemi yalnızca yetkili yöneticiler gerçekleştirebilir.');
  }

  const now = new Date().toISOString();
  const updateData: Partial<UserProfile> = {
    isVerified,
    updatedAt: now,
  };

  if (isFirebaseConfigured && db) {
    try {
      const userRef = doc(db, 'users', targetUid);
      await setDoc(userRef, updateData, { merge: true });
    } catch (err: any) {
      console.error('Firestore adminUpdateVerifiedStatus error:', err);
      throw new Error('Kullanıcı doğrulanma durumu güncellenirken bir hata oluştu: ' + (err.message || ''));
    }
  }

  // Local storage update
  const localUsers = getLocalUsers();
  if (localUsers[targetUid]) {
    localUsers[targetUid] = {
      ...localUsers[targetUid],
      ...updateData,
    };
    saveLocalUsers(localUsers);
  }
};

/**
 * Admin updates a user's Ban status (banned: true | false)
 */
export const adminUpdateBanStatus = async (
  targetUid: string,
  banned: boolean
): Promise<void> => {
  if (!isAdminSession()) {
    throw new Error('Bu işlemi yalnızca yetkili yöneticiler gerçekleştirebilir.');
  }

  const now = new Date().toISOString();
  const updateData: Partial<UserProfile> = {
    banned,
    isBanned: banned,
    updatedAt: now,
  };

  if (isFirebaseConfigured && db) {
    try {
      const userRef = doc(db, 'users', targetUid);
      await setDoc(userRef, updateData, { merge: true });
    } catch (err: any) {
      console.error('Firestore adminUpdateBanStatus error:', err);
      throw new Error('Kullanıcı ban durumu güncellenirken bir hata oluştu: ' + (err.message || ''));
    }
  }

  // Local storage update
  const localUsers = getLocalUsers();
  if (localUsers[targetUid]) {
    localUsers[targetUid] = {
      ...localUsers[targetUid],
      ...updateData,
    };
    saveLocalUsers(localUsers);
  }
};

/**
 * Admin updates a user's Mute status (mutedUntil: ISOString | null)
 */
export const adminUpdateMuteStatus = async (
  targetUid: string,
  mutedUntil: string | null
): Promise<void> => {
  if (!isAdminSession()) {
    throw new Error('Bu işlemi yalnızca yetkili yöneticiler gerçekleştirebilir.');
  }

  const now = new Date().toISOString();
  const updateData: Partial<UserProfile> = {
    mutedUntil,
    updatedAt: now,
  };

  if (isFirebaseConfigured && db) {
    try {
      const userRef = doc(db, 'users', targetUid);
      await setDoc(userRef, updateData, { merge: true });
    } catch (err: any) {
      console.error('Firestore adminUpdateMuteStatus error:', err);
      throw new Error('Kullanıcı susturma durumu güncellenirken bir hata oluştu: ' + (err.message || ''));
    }
  }

  // Local storage update
  const localUsers = getLocalUsers();
  if (localUsers[targetUid]) {
    localUsers[targetUid] = {
      ...localUsers[targetUid],
      ...updateData,
    };
    saveLocalUsers(localUsers);
  }
};

/**
 * Admin permanently deletes a user document from Firestore / local storage
 * Note: Does NOT delete chat messages or logs (preserves 4C).
 */
export const adminDeleteUser = async (
  targetUid: string,
  usernameLower?: string
): Promise<void> => {
  if (!isAdminSession()) {
    throw new Error('Bu işlemi yalnızca yetkili yöneticiler gerçekleştirebilir.');
  }

  if (isFirebaseConfigured && db) {
    try {
      // 1. Delete user document from /users
      const userRef = doc(db, 'users', targetUid);
      await deleteDoc(userRef);

      // 2. Delete username index if usernameLower provided
      if (usernameLower) {
        const usernameRef = doc(db, 'usernames', usernameLower.toLowerCase());
        await deleteDoc(usernameRef);
      }
    } catch (err: any) {
      console.error('Firestore adminDeleteUser error:', err);
      throw new Error('Kullanıcı silinirken bir hata oluştu: ' + (err.message || ''));
    }
  }

  // Local storage deletion
  const localUsers = getLocalUsers();
  if (localUsers[targetUid]) {
    delete localUsers[targetUid];
    saveLocalUsers(localUsers);
  }

  try {
    const rawUsernames = localStorage.getItem(getProjectStorageKey('usernames'));
    if (rawUsernames) {
      const usernames: Record<string, string> = JSON.parse(rawUsernames);
      if (usernameLower && usernames[usernameLower.toLowerCase()]) {
        delete usernames[usernameLower.toLowerCase()];
        localStorage.setItem(getProjectStorageKey('usernames'), JSON.stringify(usernames));
      }
    }
  } catch (err) {
    console.error('Failed to clean local username index:', err);
  }
};

