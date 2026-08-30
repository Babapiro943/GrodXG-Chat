import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  auth,
  db,
  isFirebaseConfigured,
  checkUsernameAvailability,
  getUserProfile,
  saveUserProfile,
  getProjectStorageKey,
  getLocalUsers,
} from '../config/firebase';
import { updateUserPresence } from '../services/chatService';
import { UserProfile, UserStatus } from '../types';
import { getDefaultAvatar } from '../utils/avatars';

interface AuthContextType {
  user: UserProfile | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  isFirebaseConnected: boolean;
  error: string | null;
  clearError: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, username: string) => Promise<void>;
  logout: () => Promise<void>;
  resetPasswordEmail: (email: string) => Promise<void>;
  updateProfileData: (updates: {
    username?: string;
    bio?: string;
    photoURL?: string;
    displayName?: string;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const LOCAL_SESSION_KEY = getProjectStorageKey('session_uid');

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const userRef = useRef<UserProfile | null>(null);
  userRef.current = user;

  const clearError = () => setError(null);

  // Fast-path instant initialization from local cache
  useEffect(() => {
    const savedUid = localStorage.getItem(LOCAL_SESSION_KEY);
    if (savedUid) {
      const localUsers = getLocalUsers();
      if (localUsers[savedUid]) {
        setUser({
          ...localUsers[savedUid],
          isOnline: true,
          status: 'online',
          lastSeen: new Date().toISOString(),
        });
      }
    }
    // Hard safety timeout: Never allow loading screen to hang more than 600ms
    const safetyTimer = setTimeout(() => {
      setLoading(false);
    }, 600);

    return () => clearTimeout(safetyTimer);
  }, []);

  // Initialize auth state with Firebase & Firestore
  useEffect(() => {
    let unsubscribe = () => {};
    let unsubProfileDoc = () => {};

    const handleLocalUsersUpdate = () => {
      if (userRef.current?.uid) {
        getUserProfile(userRef.current.uid).then((updatedProfile) => {
          if (updatedProfile) {
            setUser((prev) => (prev ? { ...prev, ...updatedProfile } : updatedProfile));
          }
        });
      }
    };
    window.addEventListener('grodchat_local_users_update', handleLocalUsersUpdate);

    if (isFirebaseConfigured && auth && db) {
      unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
        setFirebaseUser(fbUser);
        unsubProfileDoc();

        if (fbUser) {
          try {
            const userDocRef = doc(db, 'users', fbUser.uid);
            unsubProfileDoc = onSnapshot(
              userDocRef,
              (snap) => {
                if (snap.exists()) {
                  const liveData = snap.data() as UserProfile;
                  setUser((prev) => (prev ? { ...prev, ...liveData } : liveData));
                }
              },
              () => {
                // Graceful fallback on permission error or offline
              }
            );

            const profile = await getUserProfile(fbUser.uid);
            if (profile) {
              const activeProfile: UserProfile = {
                ...profile,
                isOnline: true,
                status: 'online',
                lastSeen: new Date().toISOString(),
              };
              setUser(activeProfile);
              updateUserPresence(fbUser.uid, true);
            } else {
              // Fallback profile if Firestore doc doesn't exist yet
              const newProfile: UserProfile = {
                uid: fbUser.uid,
                username: fbUser.displayName || fbUser.email?.split('@')[0] || 'kullanici',
                usernameLower: (fbUser.displayName || fbUser.email?.split('@')[0] || 'kullanici').toLowerCase(),
                email: fbUser.email || '',
                displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'kullanici',
                photoURL: getDefaultAvatar(fbUser.uid),
                bio: 'GrodChat kullanıcısı',
                createdAt: new Date().toISOString(),
                status: 'online',
                isOnline: true,
                lastSeen: new Date().toISOString(),
                isVerified: false,
              };
              saveUserProfile(newProfile);
              setUser(newProfile);
            }
          } catch (err: any) {
            console.error('Error fetching user profile:', err);
          }
        } else {
          // If not logged into Firebase Auth, check local session key
          const savedUid = localStorage.getItem(LOCAL_SESSION_KEY);
          if (savedUid) {
            const localProfile = await getUserProfile(savedUid);
            if (localProfile) {
              setUser({ ...localProfile, isOnline: true, status: 'online' });
            } else {
              setUser(null);
            }
          } else {
            setUser(null);
          }
        }
        setLoading(false);
      });
    } else {
      // Local development/sandbox mode initialization
      const savedUid = localStorage.getItem(LOCAL_SESSION_KEY);
      if (savedUid) {
        getUserProfile(savedUid).then((profile) => {
          if (profile) {
            const activeProfile: UserProfile = {
              ...profile,
              isOnline: true,
              status: 'online',
              lastSeen: new Date().toISOString(),
            };
            setUser(activeProfile);
            updateUserPresence(profile.uid, true);
          }
          setLoading(false);
        });
      } else {
        setLoading(false);
      }
    }

    return () => {
      unsubscribe();
      unsubProfileDoc();
      window.removeEventListener('grodchat_local_users_update', handleLocalUsersUpdate);
    };
  }, []);

  // Automatic Presence & Heartbeat Engine
  useEffect(() => {
    if (!user?.uid) return;
    const uid = user.uid;

    const setOnline = () => {
      updateUserPresence(uid, true);
      setUser((prev) => (prev ? { ...prev, isOnline: true, status: 'online', lastSeen: new Date().toISOString() } : null));
    };

    const setOffline = () => {
      updateUserPresence(uid, false);
      setUser((prev) => (prev ? { ...prev, isOnline: false, status: 'offline', lastSeen: new Date().toISOString() } : null));
    };

    // Mark online immediately on start
    setOnline();

    // Visibility change handler
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setOnline();
      } else {
        setOffline();
      }
    };

    // Online / offline network events
    const handleOnline = () => setOnline();
    const handleOffline = () => setOffline();
    const handleFocus = () => setOnline();
    const handleBlur = () => {
      // Slight delay for window focus switch
      setTimeout(() => {
        if (!document.hasFocus()) {
          setOffline();
        }
      }, 2000);
    };

    const handleBeforeUnload = () => {
      setOffline();
    };

    // Periodic heartbeat to keep presence refreshed (every 40 seconds while active)
    const heartbeatInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        updateUserPresence(uid, true);
      }
    }, 40000);

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);

    return () => {
      clearInterval(heartbeatInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
      setOffline();
    };
  }, [user?.uid]);

  const login = async (email: string, password: string) => {
    setError(null);
    setLoading(true);

    try {
      if (isFirebaseConfigured && auth) {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const profile = await getUserProfile(userCredential.user.uid);
        if (profile) {
          const updatedProfile = { ...profile, status: 'online' as UserStatus, isOnline: true, lastSeen: new Date().toISOString() };
          await saveUserProfile(updatedProfile);
          await updateUserPresence(updatedProfile.uid, true);
          setUser(updatedProfile);
        }
      } else {
        // Local storage fallback authentication (only uses genuinely registered users)
        const users = getLocalUsers();
        const found = Object.values(users).find(
          (u) => u.email.toLowerCase() === email.trim().toLowerCase()
        );

        if (!found) {
          throw new Error('Bu e-posta adresi ile kayıtlı kullanıcı bulunamadı.');
        }

        const updated: UserProfile = {
          ...found,
          status: 'online',
          isOnline: true,
          lastSeen: new Date().toISOString(),
        };
        await saveUserProfile(updated);
        localStorage.setItem(LOCAL_SESSION_KEY, updated.uid);
        await updateUserPresence(updated.uid, true);
        setUser(updated);
      }
    } catch (err: any) {
      let msg = 'Giriş yapılamadı. Lütfen bilgilerinizi kontrol edin.';
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password') {
        msg = 'Hatalı e-posta veya şifre girdiniz.';
      } else if (err.code === 'auth/user-not-found') {
        msg = 'Bu e-posta adresine ait bir hesap bulunamadı.';
      } else if (err.code === 'auth/too-many-requests') {
        msg = 'Çok fazla başarısız deneme yapıldı. Lütfen biraz sonra tekrar deneyin.';
      } else if (err.message) {
        msg = err.message;
      }
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  };

  const register = async (email: string, password: string, username: string) => {
    setError(null);
    setLoading(true);

    try {
      const cleanUsername = username.trim();
      // 1. Check unique username first
      const check = await checkUsernameAvailability(cleanUsername);
      if (!check.available) {
        throw new Error(check.message || 'Bu kullanıcı adı zaten alınmış.');
      }

      if (isFirebaseConfigured && auth) {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const uid = userCredential.user.uid;

        const newProfile: UserProfile = {
          uid,
          username: cleanUsername,
          usernameLower: cleanUsername.toLowerCase(),
          email: email.trim().toLowerCase(),
          displayName: cleanUsername,
          photoURL: getDefaultAvatar(cleanUsername),
          bio: 'Merhaba! GrodChat üzerindeyim.',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          status: 'online',
          isOnline: true,
          lastSeen: new Date().toISOString(),
          isVerified: false,
        };

        await saveUserProfile(newProfile);
        await updateUserPresence(uid, true);
        setUser(newProfile);
      } else {
        // Local mode registration
        const uid = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const newProfile: UserProfile = {
          uid,
          username: cleanUsername,
          usernameLower: cleanUsername.toLowerCase(),
          email: email.trim().toLowerCase(),
          displayName: cleanUsername,
          photoURL: getDefaultAvatar(cleanUsername),
          bio: 'Merhaba! GrodChat üzerindeyim.',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          status: 'online',
          isOnline: true,
          lastSeen: new Date().toISOString(),
          isVerified: false,
        };

        await saveUserProfile(newProfile);
        localStorage.setItem(LOCAL_SESSION_KEY, uid);
        await updateUserPresence(uid, true);
        setUser(newProfile);
      }
    } catch (err: any) {
      let msg = 'Kayıt işlemi gerçekleştirilemedi.';
      if (err.code === 'auth/email-already-in-use') {
        msg = 'Bu e-posta adresi zaten başka bir hesap tarafından kullanılıyor.';
      } else if (err.code === 'auth/weak-password') {
        msg = 'Şifreniz çok zayıf. En az 6 karakter olmalıdır.';
      } else if (err.code === 'auth/invalid-email') {
        msg = 'Lütfen geçerli bir e-posta adresi girin.';
      } else if (err.message) {
        msg = err.message;
      }
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      if (user?.uid) {
        await updateUserPresence(user.uid, false);
      }
      if (isFirebaseConfigured && auth) {
        await fbSignOut(auth);
      } else {
        localStorage.removeItem(LOCAL_SESSION_KEY);
      }
      setUser(null);
      setFirebaseUser(null);
    } catch (err: any) {
      console.error('Logout error:', err);
    } finally {
      setLoading(false);
    }
  };

  const resetPasswordEmail = async (email: string) => {
    setError(null);
    if (!email || !email.includes('@')) {
      throw new Error('Lütfen geçerli bir e-posta adresi girin.');
    }

    try {
      if (isFirebaseConfigured && auth) {
        await sendPasswordResetEmail(auth, email);
      } else {
        // Simulate delay and success in sandbox mode
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
    } catch (err: any) {
      let msg = 'Şifre sıfırlama bağlantısı gönderilemedi.';
      if (err.code === 'auth/user-not-found') {
        msg = 'Bu e-posta adresi ile kayıtlı kullanıcı bulunamadı.';
      } else if (err.message) {
        msg = err.message;
      }
      setError(msg);
      throw new Error(msg);
    }
  };

  const updateProfileData = async (updates: {
    username?: string;
    bio?: string;
    photoURL?: string;
    displayName?: string;
  }) => {
    if (!user) return;
    setError(null);

    const prevUsername = user.username;
    let newUsername = user.username;

    if (updates.username && updates.username.trim() !== user.username) {
      const clean = updates.username.trim();
      const check = await checkUsernameAvailability(clean, user.uid);
      if (!check.available) {
        throw new Error(check.message || 'Bu kullanıcı adı zaten kullanımda.');
      }
      newUsername = clean;
    }

    const updatedProfile: UserProfile = {
      ...user,
      username: newUsername,
      usernameLower: newUsername.toLowerCase(),
      bio: updates.bio !== undefined ? updates.bio : user.bio,
      photoURL: updates.photoURL !== undefined ? updates.photoURL : user.photoURL,
      displayName: updates.displayName || user.displayName || newUsername,
      updatedAt: new Date().toISOString(),
    };

    await saveUserProfile(updatedProfile, prevUsername);
    setUser(updatedProfile);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        loading,
        isFirebaseConnected: isFirebaseConfigured,
        error,
        clearError,
        login,
        register,
        logout,
        resetPasswordEmail,
        updateProfileData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

