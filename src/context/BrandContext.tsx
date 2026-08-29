import React, { createContext, useContext, useState, useEffect } from 'react';
import { BrandAssets, UserProfile } from '../types';
import {
  DEFAULT_BRAND_ASSETS,
  subscribeToBrandAssets,
  updateBrandAssets as updateBrandAssetsService,
  getGrodXGAIUserProfile,
  applyFavicon,
} from '../services/brandService';
import { VerifiedModal } from '../components/common/VerifiedModal';

interface BrandContextType {
  brandAssets: BrandAssets;
  aiProfile: UserProfile;
  updateBrandAssets: (assets: Partial<BrandAssets>) => Promise<BrandAssets>;
  verifiedModalOpen: boolean;
  verifiedAccountName: string;
  openVerifiedModal: (accountName?: string) => void;
  closeVerifiedModal: () => void;
}

const BrandContext = createContext<BrandContextType | undefined>(undefined);

export const BrandProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [brandAssets, setBrandAssets] = useState<BrandAssets>(DEFAULT_BRAND_ASSETS);
  const [verifiedModalOpen, setVerifiedModalOpen] = useState(false);
  const [verifiedAccountName, setVerifiedAccountName] = useState('GrodXG');

  useEffect(() => {
    const unsub = subscribeToBrandAssets((assets) => {
      setBrandAssets(assets);
      if (assets.faviconUrl) {
        applyFavicon(assets.faviconUrl);
      }
    });
    return () => unsub();
  }, []);

  const updateBrandAssets = async (partial: Partial<BrandAssets>) => {
    const updated = await updateBrandAssetsService(partial);
    setBrandAssets(updated);
    return updated;
  };

  const openVerifiedModal = (accountName = 'GrodXG') => {
    setVerifiedAccountName(accountName);
    setVerifiedModalOpen(true);
  };

  const closeVerifiedModal = () => {
    setVerifiedModalOpen(false);
  };

  const aiProfile = getGrodXGAIUserProfile(brandAssets);

  return (
    <BrandContext.Provider
      value={{
        brandAssets,
        aiProfile,
        updateBrandAssets,
        verifiedModalOpen,
        verifiedAccountName,
        openVerifiedModal,
        closeVerifiedModal,
      }}
    >
      {children}
      <VerifiedModal />
    </BrandContext.Provider>
  );
};

export const useBrand = (): BrandContextType => {
  const context = useContext(BrandContext);
  if (!context) {
    throw new Error('useBrand must be used within a BrandProvider');
  }
  return context;
};
