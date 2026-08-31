import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  User as FirebaseUser,
  Auth,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  onSnapshot,
  query,
  limit,
  Firestore,
} from 'firebase/firestore';
import { UserProfile, UserStatus } from '../types';

// Firebase credentials directly baked in and overridable by environment variables
export const FIREBASE_APP_CONFIG = {
  apiKey: 'AIzaSyDFvK6Q5j9jyloMuB17Q1DkOXF6VfCNcOA',
  authDomain: 'ai-studio-applet-webapp-daf7a.firebaseapp.com',
  projectId: 'ai-studio-applet-webapp-daf7a',
  firestoreDatabaseId: 'ai-studio-grodchatcore-c1ed28ea-d74c-4606-bed4-83995792d165',
  storageBucket: 'ai-studio-applet-webapp-daf7a.firebasestorage.app',
  messagingSenderId: '729443313251',
  appId: '1:729443313251:web:5d0741bd9769939c6a7a56',
};

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || FIREBASE_APP_CONFIG.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || FIREBASE_APP_CONFIG.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || FIREBASE_APP_CONFIG.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || FIREBASE_APP_CONFIG.storageBucket,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || FIREBASE_APP_CONFIG.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || FIREBASE_APP_CONFIG.appId,
};

export const firestoreDatabaseId =
  import.meta.env.VITE_FIREBASE_DATABASE_ID || FIREBASE_APP_CONFIG.firestoreDatabaseId;

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    if (firestoreDatabaseId) {
      db = getFirestore(app, firestoreDatabaseId);
    } else {
      db = getFirestore(app);
    }
  } catch (error) {
    console.error('Firebase initialization error:', error);
  }
}

// Project-scoped local storage keys to ensure clean project isolation
export const getProjectStorageKey = (suffix: string): string => {
  const pid = firebaseConfig.projectId || 'default';
  return `grodchat_${pid}_${suffix}`;
};

const LOCAL_USERS_KEY = getProjectStorageKey('users');
const LOCAL_USERNAMES_KEY = getProjectStorageKey('usernames');
const LOCAL_CURRENT_UID_KEY = getProjectStorageKey('current_uid');

export const getLocalUsers = (): Record<string, UserProfile> => {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export const saveLocalUsers = (users: Record<string, UserProfile>) => {
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
};

const getLocalUsernames = (): Record<string, string> => {
  try {
    const raw = localStorage.getItem(LOCAL_USERNAMES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const saveLocalUsernames = (usernames: Record<string, string>) => {
  localStorage.setItem(LOCAL_USERNAMES_KEY, JSON.stringify(usernames));
};

import { GRODXG_AI_UID, getGrodXGAIUserProfile } from '../services/brandService';

/**
 * Check if a username is available (unique check)
 */
export const checkUsernameAvailability = async (
  username: string,
  excludeUid?: string
): Promise<{ available: boolean; message?: string }> => {
  const clean = username.trim().toLowerCase();

  // Reserved system usernames
  if (clean === 'grodxg_ai' || clean === 'grodxg-ai' || clean === 'grodxg' || clean === 'admin' || clean === 'ai') {
    return { available: false, message: 'Bu kullanıcı adı sistem tarafından ayrılmıştır.' };
  }

  // Basic validation rules
  if (clean.length < 3) {
    return { available: false, message: 'Kullanıcı adı en az 3 karakter olmalıdır.' };
  }
  if (clean.length > 20) {
    return { available: false, message: 'Kullanıcı adı en fazla 20 karakter olabilir.' };
  }
  if (!/^[a-zA-Z0-9_]+$/.test(clean)) {
    return {
      available: false,
      message: 'Yalnızca harf, rakam ve alt çizgi (_) kullanabilirsiniz.',
    };
  }

  if (isFirebaseConfigured && db) {
    try {
      const usernameDocRef = doc(db, 'usernames', clean);
      const snapshot = await getDoc(usernameDocRef);
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (excludeUid && data.uid === excludeUid) {
          return { available: true };
        }
        return { available: false, message: 'Bu kullanıcı adı zaten alınmış.' };
      }
    } catch {
      // Fallback local check if permission or network error
    }
  }

  // Local fallback check
  const usernames = getLocalUsernames();
  const existingOwnerUid = usernames[clean];
  if (existingOwnerUid) {
    if (excludeUid && existingOwnerUid === excludeUid) {
      return { available: true };
    }
    return { available: false, message: 'Bu kullanıcı adı zaten alınmış.' };
  }

  return { available: true };
};

/**
 * Fetch a User Profile by UID (Instant local cache + async Firestore sync)
 */
export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
  if (uid === GRODXG_AI_UID) {
    return getGrodXGAIUserProfile();
  }

  const localUsers = getLocalUsers();
  const cached = localUsers[uid] || null;

  if (isFirebaseConfigured && db) {
    try {
      const userDocRef = doc(db, 'users', uid);
      // Fetch with quick timeout so it never blocks or slows the app down
      const fetchPromise = getDoc(userDocRef);
      const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500));
      const snapshot = await Promise.race([fetchPromise, timeoutPromise]);

      if (snapshot && 'exists' in snapshot && snapshot.exists()) {
        const firestoreProfile = snapshot.data() as UserProfile;
        localUsers[uid] = { ...localUsers[uid], ...firestoreProfile };
        saveLocalUsers(localUsers);
        return firestoreProfile;
      }
    } catch {
      // Silently fall back to cached profile
    }
  }

  return cached;
};

/**
 * Save / Update User Profile
 */
export const saveUserProfile = async (
  profile: UserProfile,
  previousUsername?: string
): Promise<void> => {
  const safeUsername = profile.username?.trim() || profile.displayName?.trim() || profile.email?.split('@')[0] || `user_${profile.uid.substring(0, 5)}`;
  const usernameLower = safeUsername.toLowerCase();
  const profileWithMeta: UserProfile = {
    ...profile,
    username: safeUsername,
    displayName: profile.displayName?.trim() || safeUsername,
    usernameLower,
    updatedAt: new Date().toISOString(),
  };

  // 1. Always save to local storage immediately for zero-delay UI and resilience
  const users = getLocalUsers();
  users[profile.uid] = profileWithMeta;
  saveLocalUsers(users);

  const usernames = getLocalUsernames();
  if (previousUsername && previousUsername.toLowerCase() !== usernameLower) {
    delete usernames[previousUsername.toLowerCase()];
  }
  usernames[usernameLower] = profile.uid;
  saveLocalUsernames(usernames);
  window.dispatchEvent(new CustomEvent('grodchat_local_users_update'));

  // 2. Sync to Firebase (Firestore users doc and usernames index)
  if (isFirebaseConfigured && db) {
    try {
      const userDocRef = doc(db, 'users', profile.uid);
      await setDoc(userDocRef, profileWithMeta, { merge: true });

      if (previousUsername && previousUsername.toLowerCase() !== usernameLower) {
        const oldRef = doc(db, 'usernames', previousUsername.toLowerCase());
        await deleteDoc(oldRef).catch(() => {});
      }

      if (usernameLower) {
        const newRef = doc(db, 'usernames', usernameLower);
        await setDoc(newRef, {
          uid: profile.uid,
          createdAt: profile.createdAt || new Date().toISOString(),
        }).catch(() => {});
      }
    } catch (e) {
      console.warn('Firebase saveUserProfile sync warning:', e);
    }
  }
};

/**
 * Fetch all registered users (excluding current user) from real Firestore
 */
export const getAllRegisteredUsers = async (currentUid?: string): Promise<UserProfile[]> => {
  const aiBot = getGrodXGAIUserProfile();
  const list: UserProfile[] = [];

  if (currentUid !== GRODXG_AI_UID) {
    list.push(aiBot);
  }

  if (isFirebaseConfigured && db) {
    try {
      const usersRef = collection(db, 'users');
      const q = query(usersRef, limit(100));
      const snap = await getDocs(q);
      snap.forEach((d) => {
        const data = d.data() as UserProfile;
        if (data.uid !== GRODXG_AI_UID && (!currentUid || data.uid !== currentUid) && !data.banned && !data.isBanned) {
          list.push(data);
        }
      });
      return list;
    } catch {
      // Fall through to local users only if Firestore query failed
    }
  }

  const localUsers = getLocalUsers();
  Object.values(localUsers).forEach((u) => {
    if (u.uid !== GRODXG_AI_UID && (!currentUid || u.uid !== currentUid)) {
      list.push(u);
    }
  });
  return list;
};

/**
 * Real-time listener for registered users across devices
 */
export const subscribeToAllRegisteredUsers = (
  currentUid: string | undefined,
  callback: (users: UserProfile[]) => void
): (() => void) => {
  const buildCombinedList = (rawUsers: UserProfile[]): UserProfile[] => {
    const aiBot = getGrodXGAIUserProfile();
    const result: UserProfile[] = [];
    if (currentUid !== GRODXG_AI_UID) {
      result.push(aiBot);
    }
    const map = new Map<string, UserProfile>();

    // 1. Add Firestore users
    rawUsers.forEach((u) => {
      if (u.uid && u.uid !== GRODXG_AI_UID && (!currentUid || u.uid !== currentUid) && !u.banned && !u.isBanned) {
        const cleanUsername = u.username?.trim() || u.displayName?.trim() || u.email?.split('@')[0] || `user_${u.uid.substring(0, 5)}`;
        const cleanDisplayName = u.displayName?.trim() || cleanUsername;
        map.set(u.uid, {
          ...u,
          username: cleanUsername,
          displayName: cleanDisplayName,
        });
      }
    });

    // 2. Add local storage users if not already present
    const localUsers = getLocalUsers();
    Object.values(localUsers).forEach((u) => {
      if (u.uid && u.uid !== GRODXG_AI_UID && (!currentUid || u.uid !== currentUid) && !u.banned && !u.isBanned) {
        if (!map.has(u.uid)) {
          const cleanUsername = u.username?.trim() || u.displayName?.trim() || u.email?.split('@')[0] || `user_${u.uid.substring(0, 5)}`;
          const cleanDisplayName = u.displayName?.trim() || cleanUsername;
          map.set(u.uid, {
            ...u,
            username: cleanUsername,
            displayName: cleanDisplayName,
          });
        }
      }
    });

    map.forEach((user) => result.push(user));
    return result;
  };

  let fbUnsubscribe: (() => void) | null = null;

  // Instant local read for zero initial delay
  const readLocal = () => {
    const localUsers = getLocalUsers();
    callback(buildCombinedList(Object.values(localUsers)));
  };

  // Immediate emission
  readLocal();

  window.addEventListener('storage', readLocal);
  window.addEventListener('grodchat_presence_update', readLocal);
  window.addEventListener('grodchat_local_users_update', readLocal);

  if (isFirebaseConfigured && db) {
    try {
      const usersRef = collection(db, 'users');
      const q = query(usersRef, limit(100));
      fbUnsubscribe = onSnapshot(
        q,
        (snap) => {
          const raw: UserProfile[] = [];
          snap.forEach((d) => {
            const data = d.data() as UserProfile;
            raw.push(data);
          });
          callback(buildCombinedList(raw));
        },
        (err) => {
          console.warn('Firestore user subscription warning, using cached users:', err);
          readLocal();
        }
      );
    } catch {
      readLocal();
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
    window.removeEventListener('grodchat_local_users_update', readLocal);
  };
};

export { auth, db, app };
