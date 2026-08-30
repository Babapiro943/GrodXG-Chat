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
    db = getFirestore(app);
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
 * Fetch a User Profile by UID
 */
export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
  if (uid === GRODXG_AI_UID) {
    return getGrodXGAIUserProfile();
  }

  if (isFirebaseConfigured && db) {
    try {
      const userDocRef = doc(db, 'users', uid);
      const snapshot = await getDoc(userDocRef);
      if (snapshot.exists()) {
        const firestoreProfile = snapshot.data() as UserProfile;
        // Keep local cache fresh
        const localUsers = getLocalUsers();
        localUsers[uid] = { ...localUsers[uid], ...firestoreProfile };
        saveLocalUsers(localUsers);
        return firestoreProfile;
      }
    } catch {
      // Silently fall back to local storage profile
    }
  }

  const localUsers = getLocalUsers();
  return localUsers[uid] || null;
};

/**
 * Save / Update User Profile
 */
export const saveUserProfile = async (
  profile: UserProfile,
  previousUsername?: string
): Promise<void> => {
  const usernameLower = profile.username.trim().toLowerCase();
  const profileWithMeta: UserProfile = {
    ...profile,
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

  // 2. Sync to Firebase if configured
  if (isFirebaseConfigured && db) {
    try {
      const userDocRef = doc(db, 'users', profile.uid);
      await setDoc(userDocRef, profileWithMeta, { merge: true });

      if (previousUsername && previousUsername.toLowerCase() !== usernameLower) {
        const oldRef = doc(db, 'usernames', previousUsername.toLowerCase());
        await deleteDoc(oldRef);
      }

      const newRef = doc(db, 'usernames', usernameLower);
      await setDoc(newRef, {
        uid: profile.uid,
        createdAt: profile.createdAt || new Date().toISOString(),
      });
    } catch {
      // Graceful fallback to local cache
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
 * Real-time listener for registered users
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
    rawUsers.forEach((u) => {
      if (u.uid && u.uid !== GRODXG_AI_UID && (!currentUid || u.uid !== currentUid) && !u.banned && !u.isBanned) {
        map.set(u.uid, u);
      }
    });

    // Only if Firebase is NOT configured, fallback to local users
    if (!isFirebaseConfigured || !db) {
      const localUsers = getLocalUsers();
      Object.values(localUsers).forEach((u) => {
        if (u.uid && u.uid !== GRODXG_AI_UID && (!currentUid || u.uid !== currentUid) && !u.banned && !u.isBanned) {
          map.set(u.uid, { ...(map.get(u.uid) || {}), ...u });
        }
      });
    }

    map.forEach((user) => result.push(user));
    return result;
  };

  let fbUnsubscribe: (() => void) | null = null;

  // Local storage fallback with event listeners
  const readLocal = () => {
    const localUsers = getLocalUsers();
    callback(buildCombinedList(Object.values(localUsers)));
  };

  // If Firebase is NOT configured, do initial local read
  if (!isFirebaseConfigured || !db) {
    readLocal();
  }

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
        () => {
          // Fallback to local on error
          readLocal();
        }
      );
    } catch {
      // Handled via local listeners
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
