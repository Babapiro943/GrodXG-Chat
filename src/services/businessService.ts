import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import { db, isFirebaseConfigured, checkUsernameAvailability, saveUserProfile, getUserProfile, getProjectStorageKey } from '../config/firebase';
import { BusinessApplication, UserProfile, BusinessApplicationStatus } from '../types';

const LOCAL_BUSINESS_APPS_KEY = getProjectStorageKey('business_applications');
const LOCAL_NOTIFICATIONS_KEY = getProjectStorageKey('user_notifications');
const BUSINESS_APP_EVENT = 'grodchat_business_app_event';

// Helper for local storage business applications
const getLocalBusinessApplications = (): Record<string, BusinessApplication> => {
  try {
    const raw = localStorage.getItem(LOCAL_BUSINESS_APPS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const saveLocalBusinessApplications = (apps: Record<string, BusinessApplication>) => {
  localStorage.setItem(LOCAL_BUSINESS_APPS_KEY, JSON.stringify(apps));
  window.dispatchEvent(new CustomEvent(BUSINESS_APP_EVENT));
};

export interface UserNotification {
  id: string;
  userId: string;
  message: string;
  type: 'success' | 'error' | 'info';
  read: boolean;
  createdAt: string;
}

export const BUSINESS_CATEGORIES = [
  'E-Ticaret',
  'Teknoloji & Yazılım',
  'Hizmet & Danışmanlık',
  'Mağaza & Perakende',
  'Yiyecek & İçecek',
  'Sağlık & Güzellik',
  'Eğitim & Kurs',
  'Sanat & Tasarım',
  'Eğlence & Medya',
  'Diğer',
];

// Helper for local storage notifications
const getLocalNotifications = (): UserNotification[] => {
  try {
    const raw = localStorage.getItem(LOCAL_NOTIFICATIONS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const saveLocalNotifications = (notes: UserNotification[]) => {
  localStorage.setItem(LOCAL_NOTIFICATIONS_KEY, JSON.stringify(notes));
  window.dispatchEvent(new CustomEvent(BUSINESS_APP_EVENT));
};

/**
 * Submit a business account application
 */
export const submitBusinessApplication = async (
  user: UserProfile,
  data: {
    businessName: string;
    businessUsername: string;
    category: string;
    description: string;
    photoURL?: string;
  }
): Promise<BusinessApplication> => {
  const cleanBusinessName = data.businessName.trim();
  const cleanBusinessUsername = data.businessUsername.trim().replaceAll('@', '');
  const cleanCategory = data.category.trim();
  const cleanDescription = data.description.trim();
  const photoURL = data.photoURL || user.photoURL;

  if (!cleanBusinessName) {
    throw new Error('İşletme adı boş olamaz.');
  }
  if (!cleanBusinessUsername) {
    throw new Error('İşletme kullanıcı adı boş olamaz.');
  }
  if (!cleanCategory) {
    throw new Error('Lütfen bir işletme kategorisi seçin veya girin.');
  }
  if (!cleanDescription) {
    throw new Error('İşletme açıklaması boş olamaz.');
  }

  // 1. Check username availability against standard usernames
  const checkRes = await checkUsernameAvailability(cleanBusinessUsername, user.uid);
  if (!checkRes.available) {
    throw new Error(checkRes.message || 'Bu işletme kullanıcı adı kullanılamaz.');
  }

  // 2. Check existing pending application
  const existingApp = await getUserBusinessApplication(user.uid);
  if (existingApp && existingApp.status === 'pending') {
    throw new Error('Zaten değerlendirilmekte olan bir işletme hesabı başvurunuz bulunmaktadır.');
  }

  const newApp: BusinessApplication = {
    id: user.uid,
    userId: user.uid,
    userEmail: user.email,
    currentUsername: user.username,
    businessName: cleanBusinessName,
    businessUsername: cleanBusinessUsername,
    businessUsernameLower: cleanBusinessUsername.toLowerCase(),
    category: cleanCategory,
    description: cleanDescription,
    photoURL,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    try {
      const appRef = doc(db, 'business_applications', user.uid);
      await setDoc(appRef, newApp);
      return newApp;
    } catch (err: any) {
      console.error('Firestore submitBusinessApplication error:', err);
    }
  }

  // Local fallback
  const localApps = getLocalBusinessApplications();
  localApps[user.uid] = newApp;
  saveLocalBusinessApplications(localApps);

  return newApp;
};

/**
 * Fetch a single user's business application
 */
export const getUserBusinessApplication = async (
  userId: string
): Promise<BusinessApplication | null> => {
  if (isFirebaseConfigured && db) {
    try {
      const appRef = doc(db, 'business_applications', userId);
      const snap = await getDoc(appRef);
      if (snap.exists()) {
        return snap.data() as BusinessApplication;
      }
      return null;
    } catch (err) {
      console.error('Firestore getUserBusinessApplication error:', err);
    }
  }

  const localApps = getLocalBusinessApplications();
  return localApps[userId] || null;
};

/**
 * Subscribe to a specific user's business application status changes
 */
export const subscribeToUserBusinessApplication = (
  userId: string,
  callback: (app: BusinessApplication | null) => void
): Unsubscribe => {
  let fbUnsubscribe: (() => void) | null = null;

  // Local storage listener
  const handleLocalChange = () => {
    callback(getLocalBusinessApplications()[userId] || null);
  };
  window.addEventListener(BUSINESS_APP_EVENT, handleLocalChange);
  window.addEventListener('storage', handleLocalChange);
  handleLocalChange();

  if (isFirebaseConfigured && db && userId) {
    try {
      const appRef = doc(db, 'business_applications', userId);
      fbUnsubscribe = onSnapshot(
        appRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as BusinessApplication;
            const localApps = getLocalBusinessApplications();
            localApps[userId] = data;
            saveLocalBusinessApplications(localApps);
            callback(data);
          } else {
            handleLocalChange();
          }
        },
        () => {
          handleLocalChange();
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
    window.removeEventListener(BUSINESS_APP_EVENT, handleLocalChange);
    window.removeEventListener('storage', handleLocalChange);
  };
};

/**
 * Fetch all business applications (Admin)
 */
export const getAllBusinessApplications = async (): Promise<BusinessApplication[]> => {
  if (isFirebaseConfigured && db) {
    try {
      const colRef = collection(db, 'business_applications');
      const q = query(colRef, orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      const list: BusinessApplication[] = [];
      snap.forEach((d) => {
        list.push(d.data() as BusinessApplication);
      });
      if (list.length > 0) return list;
    } catch {
      // Fall through to local
    }
  }

  const localApps = getLocalBusinessApplications();
  return Object.values(localApps).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
};

/**
 * Real-time subscription to all business applications (Admin)
 */
export const subscribeToAllBusinessApplications = (
  callback: (apps: BusinessApplication[]) => void
): Unsubscribe => {
  let fbUnsubscribe: (() => void) | null = null;

  const handleLocalChange = () => {
    const localApps = getLocalBusinessApplications();
    callback(Object.values(localApps).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  };
  window.addEventListener(BUSINESS_APP_EVENT, handleLocalChange);
  window.addEventListener('storage', handleLocalChange);
  handleLocalChange();

  if (isFirebaseConfigured && db) {
    try {
      const colRef = collection(db, 'business_applications');
      const q = query(colRef, orderBy('createdAt', 'desc'));
      fbUnsubscribe = onSnapshot(
        q,
        (snap) => {
          const list: BusinessApplication[] = [];
          snap.forEach((d) => {
            list.push(d.data() as BusinessApplication);
          });
          callback(list);
        },
        () => {
          handleLocalChange();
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
    window.removeEventListener(BUSINESS_APP_EVENT, handleLocalChange);
    window.removeEventListener('storage', handleLocalChange);
  };
};

/**
 * Admin approves a business application
 */
export const approveBusinessApplication = async (
  app: BusinessApplication,
  adminId: string = 'admin'
): Promise<void> => {
  const now = new Date().toISOString();
  const updatedApp: BusinessApplication = {
    ...app,
    status: 'approved',
    reviewedAt: now,
    reviewedBy: adminId,
  };

  // 1. Update application document status
  if (isFirebaseConfigured && db) {
    try {
      const appRef = doc(db, 'business_applications', app.userId);
      await setDoc(appRef, updatedApp, { merge: true });
    } catch (err) {
      console.error('Firestore approveBusinessApplication application error:', err);
    }
  }

  // Update local storage application
  const localApps = getLocalBusinessApplications();
  localApps[app.userId] = updatedApp;
  saveLocalBusinessApplications(localApps);

  // 2. Fetch target user and update user document to accountType: "business"
  const targetUser = await getUserProfile(app.userId);
  if (targetUser) {
    const updatedUserProfile: UserProfile = {
      ...targetUser,
      accountType: 'business',
      businessName: app.businessName,
      businessUsername: app.businessUsername,
      businessCategory: app.category,
      businessDescription: app.description,
      photoURL: app.photoURL || targetUser.photoURL,
      businessDetails: {
        businessName: app.businessName,
        businessUsername: app.businessUsername,
        category: app.category,
        description: app.description,
        photoURL: app.photoURL || targetUser.photoURL,
        approvedAt: now,
      },
      updatedAt: now,
    };

    await saveUserProfile(updatedUserProfile, targetUser.username);
  }

  // 3. Create user notification
  await addUserNotification({
    userId: app.userId,
    message: 'İşletme hesabı başvurunuz onaylandı.',
    type: 'success',
  });
};

/**
 * Admin rejects a business application
 */
export const rejectBusinessApplication = async (
  app: BusinessApplication,
  adminId: string = 'admin',
  reason?: string
): Promise<void> => {
  const now = new Date().toISOString();
  const updatedApp: BusinessApplication = {
    ...app,
    status: 'rejected',
    reviewedAt: now,
    reviewedBy: adminId,
    rejectionReason: reason || '',
  };

  if (isFirebaseConfigured && db) {
    try {
      const appRef = doc(db, 'business_applications', app.userId);
      await setDoc(appRef, updatedApp, { merge: true });
    } catch (err) {
      console.error('Firestore rejectBusinessApplication error:', err);
    }
  }

  const localApps = getLocalBusinessApplications();
  localApps[app.userId] = updatedApp;
  saveLocalBusinessApplications(localApps);

  // User stays normal account (accountType stays personal)

  // Create user notification
  await addUserNotification({
    userId: app.userId,
    message: 'İşletme hesabı başvurunuz reddedildi.',
    type: 'error',
  });
};

/**
 * In-app Notification System
 */
export const addUserNotification = async (data: {
  userId: string;
  message: string;
  type: 'success' | 'error' | 'info';
}): Promise<void> => {
  const note: UserNotification = {
    id: 'note_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    userId: data.userId,
    message: data.message,
    type: data.type,
    read: false,
    createdAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    try {
      const noteRef = doc(db, 'notifications', note.id);
      await setDoc(noteRef, note);
    } catch (err) {
      console.error('Firestore addUserNotification error:', err);
    }
  }

  const notes = getLocalNotifications();
  notes.unshift(note);
  saveLocalNotifications(notes);
};

export const subscribeToUserNotifications = (
  userId: string,
  callback: (notes: UserNotification[]) => void
): Unsubscribe => {
  let fbUnsubscribe: (() => void) | null = null;

  const handleLocalChange = () => {
    const local = getLocalNotifications().filter((n) => n.userId === userId);
    callback(local);
  };
  window.addEventListener(BUSINESS_APP_EVENT, handleLocalChange);
  window.addEventListener('storage', handleLocalChange);
  handleLocalChange();

  if (isFirebaseConfigured && db && userId) {
    try {
      const colRef = collection(db, 'notifications');
      const q = query(colRef, where('userId', '==', userId));
      fbUnsubscribe = onSnapshot(
        q,
        (snap) => {
          const list: UserNotification[] = [];
          snap.forEach((d) => {
            list.push(d.data() as UserNotification);
          });
          list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          callback(list);
        },
        () => {
          handleLocalChange();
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
    window.removeEventListener(BUSINESS_APP_EVENT, handleLocalChange);
    window.removeEventListener('storage', handleLocalChange);
  };
};

export const markNotificationAsRead = async (notificationId: string): Promise<void> => {
  if (isFirebaseConfigured && db) {
    try {
      const noteRef = doc(db, 'notifications', notificationId);
      await updateDoc(noteRef, { read: true });
    } catch (err) {
      console.error('Firestore markNotificationAsRead error:', err);
    }
  }

  const notes = getLocalNotifications().map((n) =>
    n.id === notificationId ? { ...n, read: true } : n
  );
  saveLocalNotifications(notes);
};
