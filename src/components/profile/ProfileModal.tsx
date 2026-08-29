import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { AvatarDisplay } from '../common/AvatarDisplay';
import { VerifiedBadge } from '../common/VerifiedBadge';
import { BusinessBadge } from '../common/BusinessBadge';
import { AVATAR_PRESETS, getDefaultAvatar } from '../../utils/avatars';
import { checkUsernameAvailability } from '../../config/firebase';
import { uploadImageToImgBB, validateImageFile } from '../../services/uploadService';
import {
  X,
  User,
  CheckCircle2,
  XCircle,
  Loader2,
  Edit2,
  Camera,
  Trash2,
  RefreshCw,
  Plus,
  Building2,
} from 'lucide-react';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialEditMode?: boolean;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  initialEditMode = false,
}) => {
  const { user, updateProfileData } = useAuth();

  const [isEditing, setIsEditing] = useState(initialEditMode);
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Username validation state
  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    available?: boolean;
    message?: string;
  }>({ checking: false });

  // Initialize form when modal opens
  useEffect(() => {
    if (isOpen && user) {
      setUsername(user.username || '');
      setBio(user.bio || '');
      setPhotoURL(user.photoURL || '');
      setIsEditing(initialEditMode);
      setSuccessMsg(null);
      setLocalError(null);
      setUploadingPhoto(false);
      setUploadStatusText(null);
    }
  }, [isOpen, initialEditMode]);

  // Keep local photoURL synced if user updates outside
  useEffect(() => {
    if (user && !uploadingPhoto) {
      setPhotoURL(user.photoURL || '');
    }
  }, [user?.photoURL]);

  // Username availability check in edit mode
  useEffect(() => {
    if (!isEditing || !user) return;
    if (username.trim() === user.username) {
      setUsernameStatus({ checking: false, available: true });
      return;
    }

    if (username.trim().length < 3) {
      setUsernameStatus({
        checking: false,
        available: false,
        message: 'En az 3 karakter olmalıdır',
      });
      return;
    }

    setUsernameStatus({ checking: true });
    const timer = setTimeout(async () => {
      try {
        const res = await checkUsernameAvailability(username, user.uid);
        setUsernameStatus({
          checking: false,
          available: res.available,
          message: res.available ? 'Kullanılabilir' : res.message,
        });
      } catch {
        setUsernameStatus({ checking: false, available: true });
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [username, isEditing, user]);

  if (!isOpen || !user) return null;

  const isCustomPhoto =
    Boolean(photoURL) &&
    (photoURL.startsWith('http://') ||
      photoURL.startsWith('https://') ||
      photoURL.startsWith('data:') ||
      photoURL.startsWith('blob:'));

  // Handle Photo File Selection & ImgBB Upload with Immediate Firestore Sync
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset file input value so selecting the same file triggers onChange again
    e.target.value = '';

    setLocalError(null);
    setSuccessMsg(null);

    // Validate file
    const validation = validateImageFile(file);
    if (!validation.valid) {
      setLocalError(validation.error || 'Geçersiz görsel dosyası.');
      return;
    }

    setUploadingPhoto(true);
    setUploadStatusText('Fotoğraf ImgBB\'ye yükleniyor...');

    try {
      const result = await uploadImageToImgBB(file, (status) => {
        setUploadStatusText(status);
      });

      if (!result || !result.url) {
        throw new Error('Fotoğraf yüklendi ancak geçerli bir bağlantı alınamadı.');
      }

      // Immediately persist the real ImgBB URL in Firestore and Auth Context
      await updateProfileData({
        photoURL: result.url,
      });

      setPhotoURL(result.url);
      setSuccessMsg('Profil fotoğrafınız başarıyla güncellendi.');
    } catch (err: any) {
      console.error('Profile photo upload error:', err);
      setLocalError(err.message || 'Fotoğraf yüklenemedi. Lütfen tekrar deneyin.');
    } finally {
      setUploadingPhoto(false);
      setUploadStatusText(null);
    }
  };

  // Remove custom photo and revert to clean default avatar
  const handleRemovePhoto = async () => {
    setLocalError(null);
    setSuccessMsg(null);
    try {
      const defaultAvatar = getDefaultAvatar(user.username);
      await updateProfileData({
        photoURL: defaultAvatar,
      });
      setPhotoURL(defaultAvatar);
      setSuccessMsg('Profil fotoğrafı kaldırıldı.');
    } catch (err: any) {
      setLocalError(err.message || 'Fotoğraf kaldırılırken bir sorun oluştu.');
    }
  };

  // Select color avatar preset
  const handleSelectPreset = async (presetId: string) => {
    setLocalError(null);
    setSuccessMsg(null);
    setPhotoURL(presetId);
    if (!isEditing) {
      try {
        await updateProfileData({ photoURL: presetId });
        setSuccessMsg('Avatar güncellendi.');
      } catch (err: any) {
        setLocalError(err.message || 'Avatar güncellenemedi.');
      }
    }
  };

  // Save profile information (Username & Bio)
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSuccessMsg(null);

    if (username.trim().length < 3) {
      setLocalError('Kullanıcı adı en az 3 karakter olmalıdır.');
      return;
    }

    if (username.trim() !== user.username && usernameStatus.available === false) {
      setLocalError(usernameStatus.message || 'Bu kullanıcı adı zaten kullanımda.');
      return;
    }

    setSaving(true);
    try {
      await updateProfileData({
        username: username.trim(),
        bio: bio.trim(),
        photoURL: photoURL,
      });
      setSuccessMsg('Profil bilgileriniz başarıyla güncellendi.');
      setIsEditing(false);
    } catch (err: any) {
      setLocalError(err.message || 'Profil güncellenirken bir hata oluştu.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      id="profile-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        id="profile-modal-content"
        className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              {isEditing ? 'Profili Düzenle' : 'Profilim'}
            </h3>
          </div>
          <button
            id="close-profile-modal-btn"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 max-h-[80vh] overflow-y-auto space-y-4">
          {/* Notifications */}
          {successMsg && (
            <div
              id="profile-success-alert"
              className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in duration-200"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {localError && (
            <div
              id="profile-error-alert"
              className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2 animate-in fade-in duration-200"
            >
              <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{localError}</span>
            </div>
          )}

          {/* Hidden File Input for Image Upload */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handlePhotoSelect}
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            id="profile-photo-file-input"
          />

          {isEditing ? (
            /* ================= EDIT MODE ================= */
            <form onSubmit={handleSave} className="space-y-4">
              {/* Photo & Avatar Controls */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200/70 dark:border-slate-700/60 space-y-3">
                <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  Profil Fotoğrafı
                </span>

                <div className="flex items-center gap-4">
                  {/* Avatar with Circular Loading Overlay */}
                  <div className="relative group shrink-0">
                    <AvatarDisplay
                      photoURL={photoURL}
                      username={username || user.username}
                      size="xl"
                      status={user.status}
                      showStatus
                    />

                    {/* Circular Loading Spinner Overlay */}
                    {uploadingPhoto && (
                      <div
                        id="avatar-loading-overlay"
                        className="absolute inset-0 rounded-2xl bg-slate-950/70 backdrop-blur-xs flex flex-col items-center justify-center text-white z-20 animate-in fade-in duration-150"
                      >
                        <Loader2 className="w-6 h-6 animate-spin text-blue-400 mb-1" />
                        <span className="text-[10px] font-semibold tracking-wide">Yükleniyor</span>
                      </div>
                    )}

                    {!uploadingPhoto && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        title={isCustomPhoto ? 'Fotoğrafı Değiştir' : 'Fotoğraf Ekle'}
                        className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-md transition-transform hover:scale-110 cursor-pointer z-10"
                      >
                        <Camera className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Photo Actions */}
                  <div className="flex-1 space-y-2">
                    {uploadingPhoto ? (
                      <div className="flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 py-2 px-3 rounded-xl border border-blue-200/60 dark:border-blue-900/60">
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>{uploadStatusText || 'Fotoğraf yükleniyor...'}</span>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          id="upload-profile-photo-btn"
                          disabled={saving}
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                        >
                          {isCustomPhoto ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>Profil fotoğrafını değiştir</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span>Profil fotoğrafı ekle</span>
                            </>
                          )}
                        </button>

                        {isCustomPhoto && (
                          <button
                            type="button"
                            id="remove-profile-photo-btn"
                            disabled={saving}
                            onClick={handleRemovePhoto}
                            className="w-full py-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-xs font-medium transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Fotoğrafı kaldır</span>
                          </button>
                        )}
                      </div>
                    )}

                    <p className="text-[10px] text-slate-400 dark:text-slate-500">
                      JPG, PNG, WEBP, GIF (En fazla 16 MB)
                    </p>
                  </div>
                </div>

                {/* Color Preset Palette */}
                <div className="pt-2 border-t border-slate-200/50 dark:border-slate-700/50">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1.5">
                    Veya Renkli Avatar Seçin
                  </span>
                  <div className="grid grid-cols-6 gap-1.5">
                    {AVATAR_PRESETS.map((preset) => (
                      <button
                        type="button"
                        key={preset.id}
                        id={`select-avatar-${preset.id}`}
                        onClick={() => handleSelectPreset(preset.id)}
                        className={`p-1 rounded-xl border-2 transition-all flex items-center justify-center cursor-pointer ${
                          photoURL === preset.id
                            ? 'border-blue-600 shadow-2xs scale-105'
                            : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div
                          className="w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-bold"
                          style={{ backgroundColor: preset.bgColor, color: preset.color }}
                        >
                          {username ? username.charAt(0).toUpperCase() : 'G'}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Username Input */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Kullanıcı Adı
                </label>
                <div className="relative">
                  <input
                    id="edit-username-input"
                    type="text"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''));
                      setLocalError(null);
                    }}
                    maxLength={20}
                    required
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                    {usernameStatus.checking && (
                      <Loader2 className="w-3.5 h-3.5 text-blue-500 animate-spin" />
                    )}
                    {!usernameStatus.checking && usernameStatus.available === true && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    )}
                    {!usernameStatus.checking && usernameStatus.available === false && (
                      <XCircle className="w-3.5 h-3.5 text-rose-500" />
                    )}
                  </div>
                </div>
                {usernameStatus.message && (
                  <p
                    className={`text-[11px] mt-1 font-medium ${
                      usernameStatus.available
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-500 dark:text-rose-400'
                    }`}
                  >
                    {usernameStatus.message}
                  </p>
                )}
              </div>

              {/* Bio */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Hakkında
                </label>
                <textarea
                  id="edit-bio-input"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Kendinizi tanıtın..."
                  rows={2}
                  maxLength={120}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors resize-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  id="cancel-edit-profile-btn"
                  onClick={() => setIsEditing(false)}
                  disabled={saving || uploadingPhoto}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  id="save-profile-btn"
                  disabled={saving || uploadingPhoto}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Kaydediliyor...</span>
                    </>
                  ) : (
                    <span>Kaydet</span>
                  )}
                </button>
              </div>
            </form>
          ) : (
            /* ================= VIEW MODE ================= */
            <div className="space-y-4">
              {/* Avatar & User Details */}
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                <div className="relative group shrink-0">
                  <AvatarDisplay
                    photoURL={photoURL || user.photoURL}
                    username={user.username}
                    status={user.status}
                    size="xl"
                    showStatus
                  />

                  {/* Circular Loading Spinner Overlay in View Mode */}
                  {uploadingPhoto && (
                    <div
                      id="view-avatar-loading-overlay"
                      className="absolute inset-0 rounded-2xl bg-slate-950/70 backdrop-blur-xs flex flex-col items-center justify-center text-white z-20 animate-in fade-in duration-150"
                    >
                      <Loader2 className="w-6 h-6 animate-spin text-blue-400 mb-1" />
                      <span className="text-[10px] font-semibold tracking-wide">Yükleniyor</span>
                    </div>
                  )}

                  {!uploadingPhoto && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      title={isCustomPhoto ? 'Fotoğrafı Değiştir' : 'Fotoğraf Ekle'}
                      className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-md transition-transform hover:scale-110 cursor-pointer z-10"
                    >
                      <Camera className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className="text-base font-bold text-slate-900 dark:text-white truncate">
                      {user.accountType === 'business' && user.businessName
                        ? user.businessName
                        : `@${user.username}`}
                    </h4>
                    <VerifiedBadge
                      isVerified={user.isVerified}
                      badgeType={user.verifiedBadgeType}
                      subtitle={user.subtitle}
                      size="sm"
                      accountName={user.username}
                    />
                  </div>
                  {user.accountType === 'business' && (
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      İşletme Hesabı
                    </p>
                  )}

                  {/* Quick Photo Upload Button directly in View Mode */}
                  <div className="mt-2 flex items-center gap-2">
                    {uploadingPhoto ? (
                      <span className="text-xs text-blue-600 dark:text-blue-400 flex items-center gap-1.5 font-medium">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{uploadStatusText || 'Fotoğraf yükleniyor...'}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        id="view-mode-photo-action-btn"
                        onClick={() => fileInputRef.current?.click()}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        {isCustomPhoto ? (
                          <>
                            <RefreshCw className="w-3 h-3" />
                            <span>Profil fotoğrafını değiştir</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3 h-3" />
                            <span>Profil fotoğrafı ekle</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Bio Section */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                  Hakkında
                </span>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  {user.bio || 'Hakkında bilgisi eklenmemiş.'}
                </p>
              </div>

              {/* Edit Mode Button */}
              <button
                type="button"
                id="open-edit-mode-btn"
                onClick={() => setIsEditing(true)}
                className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Profili Düzenle</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
