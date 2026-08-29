import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { BrandAssets, UserProfile } from '../types';

export const GRODXG_AI_UID = 'grodxg-ai-bot';

export const DEFAULT_AI_BIO = '«Yapay zekâ tarafından oluşturulan yanıtlar verir. Yanıtlar hatalı olabilir.»';
export const DEFAULT_AI_SUBTITLE = 'AI Asistanı';

export const DEFAULT_BRAND_ASSETS: BrandAssets = {
  logoUrl: '',
  faviconUrl: '',
  aiPhotoUrl: '',
  verifiedBadgeUrl: '',
  updatedAt: new Date().toISOString(),
};

const LOCAL_BRAND_ASSETS_KEY = 'grodchat_brand_assets';
const BRAND_ASSETS_EVENT = 'grodchat_brand_assets_update';

/**
 * Get cached/local brand assets
 */
export const getLocalBrandAssets = (): BrandAssets => {
  try {
    const raw = localStorage.getItem(LOCAL_BRAND_ASSETS_KEY);
    return raw ? { ...DEFAULT_BRAND_ASSETS, ...JSON.parse(raw) } : DEFAULT_BRAND_ASSETS;
  } catch {
    return DEFAULT_BRAND_ASSETS;
  }
};

/**
 * Save brand assets to local storage and dispatch update
 */
export const saveLocalBrandAssets = (assets: BrandAssets) => {
  try {
    localStorage.setItem(LOCAL_BRAND_ASSETS_KEY, JSON.stringify(assets));
    window.dispatchEvent(new CustomEvent(BRAND_ASSETS_EVENT, { detail: assets }));
  } catch (err) {
    console.error('Error saving local brand assets:', err);
  }
};

/**
 * Dynamically apply favicon in document head
 */
export const applyFavicon = (faviconUrl?: string) => {
  if (typeof document === 'undefined') return;
  try {
    let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.getElementsByTagName('head')[0].appendChild(link);
    }
    if (faviconUrl && faviconUrl.trim()) {
      link.href = faviconUrl.trim();
    } else {
      link.href = '/favicon.ico';
    }
  } catch (err) {
    console.error('Failed to update favicon:', err);
  }
};

/**
 * Subscribe to real-time Brand Assets updates
 */
export const subscribeToBrandAssets = (
  callback: (assets: BrandAssets) => void
): (() => void) => {
  // Always emit initial state
  callback(getLocalBrandAssets());

  let fbUnsubscribe: (() => void) | null = null;

  // Local storage listener fallback
  const handleLocalUpdate = (e: any) => {
    const assets = e?.detail || getLocalBrandAssets();
    callback(assets);
    if (assets.faviconUrl) applyFavicon(assets.faviconUrl);
  };

  window.addEventListener(BRAND_ASSETS_EVENT, handleLocalUpdate);
  window.addEventListener('storage', handleLocalUpdate);

  if (isFirebaseConfigured && db) {
    try {
      const docRef = doc(db, 'system_config', 'brand_assets');
      fbUnsubscribe = onSnapshot(
        docRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as BrandAssets;
            const merged = { ...DEFAULT_BRAND_ASSETS, ...data };
            saveLocalBrandAssets(merged);
            callback(merged);
            if (merged.faviconUrl) applyFavicon(merged.faviconUrl);
          }
        },
        (err) => {
          // Graceful fallback on permission error or offline
          callback(getLocalBrandAssets());
        }
      );
    } catch {
      // Ignored, local fallback active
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
    window.removeEventListener(BRAND_ASSETS_EVENT, handleLocalUpdate);
    window.removeEventListener('storage', handleLocalUpdate);
  };
};

/**
 * Update Brand Assets in Firestore & Local Storage
 */
export const updateBrandAssets = async (
  partialAssets: Partial<BrandAssets>
): Promise<BrandAssets> => {
  const current = getLocalBrandAssets();
  const updated: BrandAssets = {
    ...current,
    ...partialAssets,
    updatedAt: new Date().toISOString(),
  };

  saveLocalBrandAssets(updated);
  if (updated.faviconUrl) applyFavicon(updated.faviconUrl);

  if (isFirebaseConfigured && db) {
    try {
      const docRef = doc(db, 'system_config', 'brand_assets');
      await setDoc(docRef, updated, { merge: true });

      // Also ensure GrodXG AI user doc is updated in Firestore with new photo if provided
      if (partialAssets.aiPhotoUrl !== undefined) {
        const aiUserDocRef = doc(db, 'users', GRODXG_AI_UID);
        await setDoc(
          aiUserDocRef,
          {
            uid: GRODXG_AI_UID,
            username: 'GrodXG_AI',
            usernameLower: 'grodxg_ai',
            displayName: 'GrodXG AI',
            email: 'ai@grodxg.com',
            photoURL: partialAssets.aiPhotoUrl || '',
            bio: DEFAULT_AI_BIO,
            subtitle: DEFAULT_AI_SUBTITLE,
            isVerified: true,
            isAI: true,
            status: 'online',
            isOnline: true,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      }
    } catch (err) {
      console.error('Failed to update brand assets in Firestore:', err);
    }
  }

  return updated;
};

/**
 * Returns the canonical GrodXG AI UserProfile
 */
export const getGrodXGAIUserProfile = (brandAssets?: BrandAssets): UserProfile => {
  const assets = brandAssets || getLocalBrandAssets();
  return {
    uid: GRODXG_AI_UID,
    username: 'GrodXG_AI',
    usernameLower: 'grodxg_ai',
    displayName: 'GrodXG AI',
    email: 'ai@grodxg.com',
    photoURL: assets.aiPhotoUrl || '',
    bio: DEFAULT_AI_BIO,
    subtitle: DEFAULT_AI_SUBTITLE,
    createdAt: '2025-01-01T00:00:00.000Z',
    status: 'online',
    isOnline: true,
    isVerified: true,
    isAI: true,
  };
};
