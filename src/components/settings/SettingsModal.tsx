import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { SettingsTab, ThemeMode, BusinessApplication } from '../../types';
import { AvatarDisplay } from '../common/AvatarDisplay';
import { BusinessBadge } from '../common/BusinessBadge';
import { BusinessApplicationModal } from './BusinessApplicationModal';
import { subscribeToUserBusinessApplication } from '../../services/businessService';
import { uploadImageToImgBB, validateImageFile } from '../../services/uploadService';
import { getDefaultAvatar } from '../../utils/avatars';
import {
  X,
  User,
  Shield,
  Palette,
  KeyRound,
  LogOut,
  Sun,
  Moon,
  Laptop,
  CheckCircle2,
  AlertTriangle,
  Mail,
  Calendar,
  Lock,
  ExternalLink,
  ChevronRight,
  Info,
  Camera,
  Loader2,
  RefreshCw,
  Plus,
  Trash2,
  XCircle,
  Building2,
  Clock,
  Sparkles,
} from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: SettingsTab;
  onOpenEditProfile: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'profile',
  onOpenEditProfile,
}) => {
  const { user, logout, resetPasswordEmail, updateProfileData } = useAuth();
  const { theme, setTheme } = useTheme();

  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Business application state
  const [userApp, setUserApp] = useState<BusinessApplication | null>(null);
  const [isBusinessModalOpen, setIsBusinessModalOpen] = useState(false);
  const [appSubmittedMsg, setAppSubmittedMsg] = useState<string | null>(null);

  // Photo upload states in settings
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState<string | null>(null);
  const [photoSuccessMsg, setPhotoSuccessMsg] = useState<string | null>(null);
  const [photoErrorMsg, setPhotoErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Listen to user's business application in real time
  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeToUserBusinessApplication(user.uid, (app) => {
      setUserApp(app);
    });
    return () => unsub();
  }, [user?.uid]);

  if (!isOpen || !user) return null;

  const isCustomPhoto =
    Boolean(user.photoURL) &&
    (user.photoURL.startsWith('http://') ||
      user.photoURL.startsWith('https://') ||
      user.photoURL.startsWith('data:') ||
      user.photoURL.startsWith('blob:'));

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = '';
    setPhotoErrorMsg(null);
    setPhotoSuccessMsg(null);

    const validation = validateImageFile(file);
    if (!validation.valid) {
      setPhotoErrorMsg(validation.error || 'Geçersiz görsel dosyası.');
      return;
    }

    setUploadingPhoto(true);
    setUploadStatusText('Fotoğraf yükleniyor...');

    try {
      const result = await uploadImageToImgBB(file, (status) => {
        setUploadStatusText(status);
      });

      if (!result || !result.url) {
        throw new Error('Fotoğraf yüklendi ancak bağlantı alınamadı.');
      }

      await updateProfileData({
        photoURL: result.url,
      });

      setPhotoSuccessMsg('Profil fotoğrafınız başarıyla güncellendi.');
    } catch (err: any) {
      console.error('Settings photo upload error:', err);
      setPhotoErrorMsg(err.message || 'Fotoğraf yüklenemedi. Lütfen tekrar deneyin.');
    } finally {
      setUploadingPhoto(false);
      setUploadStatusText(null);
    }
  };

  const handleRemovePhoto = async () => {
    setPhotoErrorMsg(null);
    setPhotoSuccessMsg(null);
    try {
      const defaultAvatar = getDefaultAvatar(user.username);
      await updateProfileData({
        photoURL: defaultAvatar,
      });
      setPhotoSuccessMsg('Profil fotoğrafı kaldırıldı.');
    } catch (err: any) {
      setPhotoErrorMsg(err.message || 'Fotoğraf kaldırılırken bir hata oluştu.');
    }
  };

  const handlePasswordReset = async () => {
    if (!user.email) return;
    setResetLoading(true);
    setResetError(null);
    setResetSent(false);
    try {
      await resetPasswordEmail(user.email);
      setResetSent(true);
    } catch (err: any) {
      setResetError(err.message || 'Şifre sıfırlama talebi iletilemedi.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleConfirmLogout = async () => {
    onClose();
    await logout();
  };

  const formattedJoinDate = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString('tr-TR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'Bilinmiyor';

  return (
    <div
      id="settings-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs transition-opacity"
      onClick={onClose}
    >
      <div
        id="settings-modal-content"
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col md:flex-row h-[560px] max-h-[90vh] transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sidebar Navigation */}
        <div className="w-full md:w-56 bg-slate-50 dark:bg-slate-900/60 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between shrink-0">
          <div>
            <div className="flex items-center justify-between mb-4 md:mb-6">
              <span className="font-bold text-sm text-slate-900 dark:text-white">
                Ayarlar
              </span>
              <button
                id="close-settings-mobile-btn"
                onClick={onClose}
                className="md:hidden p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex md:flex-col gap-1 overflow-x-auto pb-2 md:pb-0 scrollbar-none">
              <button
                id="settings-tab-profile"
                onClick={() => {
                  setActiveTab('profile');
                  setShowLogoutConfirm(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                  activeTab === 'profile'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                <User className="w-4 h-4 shrink-0" />
                <span>Profil</span>
              </button>

              <button
                id="settings-tab-account"
                onClick={() => {
                  setActiveTab('account');
                  setShowLogoutConfirm(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                  activeTab === 'account'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span>Hesap</span>
              </button>

              <button
                id="settings-tab-account-type"
                onClick={() => {
                  setActiveTab('account_type');
                  setShowLogoutConfirm(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                  activeTab === 'account_type'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                <Building2 className="w-4 h-4 shrink-0" />
                <span>Hesap Türü</span>
              </button>

              <button
                id="settings-tab-theme"
                onClick={() => {
                  setActiveTab('theme');
                  setShowLogoutConfirm(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                  activeTab === 'theme'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                <Palette className="w-4 h-4 shrink-0" />
                <span>Tema</span>
              </button>

              <button
                id="settings-tab-security"
                onClick={() => {
                  setActiveTab('security');
                  setShowLogoutConfirm(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                  activeTab === 'security'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>Güvenlik</span>
              </button>
            </nav>
          </div>

          {/* Sign Out Button in Sidebar */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 hidden md:block">
            <button
              id="settings-signout-trigger-btn"
              onClick={() => setShowLogoutConfirm(true)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Çıkış Yap</span>
            </button>
          </div>
        </div>

        {/* Tab Content Panel */}
        <div className="flex-1 flex flex-col min-w-0 bg-white dark:bg-slate-900">
          {/* Header on Desktop */}
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 hidden md:flex items-center justify-between">
            <h4 className="font-bold text-sm text-slate-900 dark:text-white capitalize">
              {activeTab === 'profile' && 'Profil Ayarları'}
              {activeTab === 'account' && 'Hesap Bilgileri'}
              {activeTab === 'theme' && 'Görünüm ve Tema'}
              {activeTab === 'security' && 'Güvenlik ve Gizlilik'}
            </h4>
            <button
              id="close-settings-desktop-btn"
              onClick={onClose}
              aria-label="Kapat"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 p-6 overflow-y-auto space-y-6">
            {showLogoutConfirm ? (
              /* Logout Confirmation Screen */
              <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 text-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400 mx-auto flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-rose-900 dark:text-rose-200">
                    Oturumu Kapatmak İstiyor musunuz?
                  </h4>
                  <p className="text-xs text-rose-700/80 dark:text-rose-400/80 mt-1">
                    GrodChat oturumunuz sonlandırılacak ve giriş ekranına yönlendirileceksiniz.
                  </p>
                </div>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    id="cancel-logout-btn"
                    onClick={() => setShowLogoutConfirm(false)}
                    className="py-2 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    İptal
                  </button>
                  <button
                    type="button"
                    id="confirm-logout-btn"
                    onClick={handleConfirmLogout}
                    className="py-2 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium transition-colors cursor-pointer shadow-xs"
                  >
                    Evet, Çıkış Yap
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Profile Tab */}
                {activeTab === 'profile' && (
                  <div className="space-y-4">
                    {/* Alerts */}
                    {photoSuccessMsg && (
                      <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span>{photoSuccessMsg}</span>
                      </div>
                    )}
                    {photoErrorMsg && (
                      <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                        <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                        <span>{photoErrorMsg}</span>
                      </div>
                    )}

                    {/* Hidden File Input */}
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handlePhotoSelect}
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      id="settings-photo-file-input"
                    />

                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <div className="relative group shrink-0">
                        <AvatarDisplay
                          photoURL={user.photoURL}
                          username={user.username}
                          status={user.status}
                          size="xl"
                          showStatus
                        />
                        {/* Circular Loading Spinner Overlay */}
                        {uploadingPhoto && (
                          <div className="absolute inset-0 rounded-2xl bg-slate-950/70 backdrop-blur-xs flex flex-col items-center justify-center text-white z-20">
                            <Loader2 className="w-6 h-6 animate-spin text-blue-400 mb-1" />
                            <span className="text-[10px] font-semibold">Yükleniyor</span>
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

                      <div className="flex-1 min-w-0 space-y-1">
                        <h5 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                          @{user.username}
                        </h5>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                          {user.bio || 'Hakkında bilgisi henüz eklenmemiş.'}
                        </p>

                        {/* Photo action buttons */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {uploadingPhoto ? (
                            <span className="text-xs text-blue-600 dark:text-blue-400 font-medium flex items-center gap-1.5">
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>{uploadStatusText || 'Fotoğraf yükleniyor...'}</span>
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                id="settings-upload-photo-btn"
                                onClick={() => fileInputRef.current?.click()}
                                className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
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

                              {isCustomPhoto && (
                                <button
                                  type="button"
                                  id="settings-remove-photo-btn"
                                  onClick={handleRemovePhoto}
                                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Kaldır</span>
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        id="settings-edit-profile-action"
                        onClick={() => {
                          onClose();
                          onOpenEditProfile();
                        }}
                        className="self-stretch sm:self-auto px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors cursor-pointer text-center"
                      >
                        Bilgileri Düzenle
                      </button>
                    </div>

                    <div className="space-y-2">
                      <h6 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Profil Ayrıntıları
                      </h6>
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                        <div className="py-2.5 flex justify-between">
                          <span className="text-slate-500">Kullanıcı Adı:</span>
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            @{user.username}
                          </span>
                        </div>
                        <div className="py-2.5 flex justify-between">
                          <span className="text-slate-500">Biyografi:</span>
                          <span className="font-medium text-slate-800 dark:text-slate-200 max-w-[200px] truncate">
                            {user.bio || '—'}
                          </span>
                        </div>
                        <div className="py-2.5 flex justify-between">
                          <span className="text-slate-500">Fotoğraf Durumu:</span>
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {isCustomPhoto ? 'Özel Profil Fotoğrafı' : 'Varsayılan Avatar'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Account Tab */}
                {activeTab === 'account' && (
                  <div className="space-y-4">
                    {/* Feedback Alert */}
                    {appSubmittedMsg && (
                      <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span>{appSubmittedMsg}</span>
                      </div>
                    )}

                    {/* Account Type Card: Personal vs Pending vs Business */}
                    <div
                      id="settings-account-type-card"
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-emerald-500" />
                          <h6 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                            Hesap Türü
                          </h6>
                        </div>
                        {user.accountType === 'business' ? (
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            İşletme Hesabı
                          </span>
                        ) : userApp?.status === 'pending' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            <Clock className="w-3 h-3" />
                            <span>İncelemede</span>
                          </span>
                        ) : userApp?.status === 'rejected' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                            <XCircle className="w-3 h-3" />
                            <span>Reddedildi</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            Bireysel Hesap
                          </span>
                        )}
                      </div>

                      {/* Content depending on account state */}
                      {user.accountType === 'business' ? (
                        <div className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 text-xs space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500 dark:text-slate-400">İşletme Adı:</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {user.businessName || user.username}
                            </span>
                          </div>
                          {user.businessCategory && (
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 dark:text-slate-400">Kategori:</span>
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                {user.businessCategory}
                              </span>
                            </div>
                          )}
                          <p className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 pt-1">
                            GrodChat onaylı kurumsal işletme hesabınız aktiftir. Profilinizde ve sohbetlerinizde işletme rozetiniz görüntülenir.
                          </p>
                        </div>
                      ) : userApp?.status === 'pending' ? (
                        <div className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30 text-xs space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500 dark:text-slate-400">Başvurulan İşletme:</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {userApp.businessName} (@{userApp.businessUsername})
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500 dark:text-slate-400">Kategori:</span>
                            <span className="font-semibold text-amber-600 dark:text-amber-400">
                              {userApp.category}
                            </span>
                          </div>
                          <p className="text-[11px] text-amber-700/80 dark:text-amber-400/80 pt-1">
                            Başvurunuz yönetici ekibimiz tarafından incelenmektedir. Onaylandığında hesabınız otomatik olarak işletme hesabına dönüştürülecektir.
                          </p>
                        </div>
                      ) : userApp?.status === 'rejected' ? (
                        <div className="p-3 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 text-xs space-y-2">
                          <p className="text-[11px] text-rose-700/90 dark:text-rose-400/90">
                            Önceki işletme hesabı başvurunuz onaylanmadı.
                            {userApp.rejectionReason && (
                              <span className="block mt-1 font-medium text-rose-800 dark:text-rose-300">
                                Sebep: {userApp.rejectionReason}
                              </span>
                            )}
                          </p>
                          <button
                            type="button"
                            id="settings-reapply-business-btn"
                            onClick={() => setIsBusinessModalOpen(true)}
                            className="w-full py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            <Building2 className="w-3.5 h-3.5" />
                            <span>Yeniden Başvuru Yap</span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            Markanızı, şirketinizi veya hizmetlerinizi GrodChat'te temsil etmek için işletme hesabı başvurusu yapın.
                          </p>
                          <button
                            type="button"
                            id="settings-apply-business-btn"
                            onClick={() => setIsBusinessModalOpen(true)}
                            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-2 shadow-xs"
                          >
                            <Building2 className="w-4 h-4" />
                            <span>İşletme Hesabına Geç</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-3">
                      <div className="flex items-center gap-3">
                        <Mail className="w-4 h-4 text-blue-500" />
                        <div>
                          <span className="text-[10px] text-slate-400 block">Kayıtlı E-Posta</span>
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {user.email}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Calendar className="w-4 h-4 text-emerald-500" />
                        <div>
                          <span className="text-[10px] text-slate-400 block">Kayıt Tarihi</span>
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {formattedJoinDate}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Shield className="w-4 h-4 text-indigo-500" />
                        <div>
                          <span className="text-[10px] text-slate-400 block">Kullanıcı Kimliği (UID)</span>
                          <span className="text-xs font-mono text-slate-800 dark:text-slate-200">
                            {user.uid}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                      <h6 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Şifre Değişikliği
                      </h6>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        E-posta adresinize tek tıkla şifre güncelleme bağlantısı gönderin.
                      </p>

                      {resetSent && (
                        <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>Şifre sıfırlama bağlantısı e-postanıza gönderildi.</span>
                        </div>
                      )}

                      {resetError && (
                        <p className="text-xs text-rose-500">{resetError}</p>
                      )}

                      <button
                        type="button"
                        id="settings-send-pwd-reset-btn"
                        disabled={resetLoading}
                        onClick={handlePasswordReset}
                        className="py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors cursor-pointer"
                      >
                        {resetLoading ? 'Gönderiliyor...' : 'Şifre Sıfırlama Bağlantısı Gönder'}
                      </button>
                    </div>

                    {/* Mobile Sign out button inside Account tab */}
                    <div className="pt-2 md:hidden">
                      <button
                        type="button"
                        id="settings-mobile-signout-btn"
                        onClick={() => setShowLogoutConfirm(true)}
                        className="w-full py-2.5 px-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/40 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center justify-center gap-2"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Oturumu Kapat</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Account Type Tab */}
                {activeTab === 'account_type' && (
                  <div className="space-y-4">
                    {appSubmittedMsg && (
                      <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span>{appSubmittedMsg}</span>
                      </div>
                    )}

                    <div
                      id="settings-account-type-page-card"
                      className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-4"
                    >
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            <Building2 className="w-5 h-5" />
                          </div>
                          <div>
                            <h5 className="text-sm font-bold text-slate-900 dark:text-white">
                              Hesap Türü Yönetimi
                            </h5>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Bireysel ve Kurumsal İşletme Hesabı Durumu
                            </p>
                          </div>
                        </div>

                        {user.accountType === 'business' ? (
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            İşletme Hesabı
                          </span>
                        ) : userApp?.status === 'pending' ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            <Clock className="w-3.5 h-3.5" />
                            <span>İncelemede</span>
                          </span>
                        ) : userApp?.status === 'rejected' ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reddedildi</span>
                          </span>
                        ) : (
                          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            Bireysel Hesap
                          </span>
                        )}
                      </div>

                      {user.accountType === 'business' ? (
                        <div className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 text-xs space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500 dark:text-slate-400 font-medium">İşletme Adı:</span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {user.businessName || user.displayName || user.username}
                            </span>
                          </div>
                          {user.businessUsername && (
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 dark:text-slate-400 font-medium">İşletme Kullanıcı Adı:</span>
                              <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                                @{user.businessUsername}
                              </span>
                            </div>
                          )}
                          {user.businessCategory && (
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 dark:text-slate-400 font-medium">Kategori:</span>
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                {user.businessCategory}
                              </span>
                            </div>
                          )}
                          {user.businessDescription && (
                            <div className="space-y-1 pt-1 border-t border-emerald-200/40 dark:border-emerald-800/40">
                              <span className="text-slate-500 dark:text-slate-400 font-medium block">Açıklama:</span>
                              <p className="text-slate-700 dark:text-slate-300 text-xs leading-relaxed">
                                {user.businessDescription}
                              </p>
                            </div>
                          )}
                          <p className="text-[11px] text-emerald-700/90 dark:text-emerald-400/90 pt-2 border-t border-emerald-200/40 dark:border-emerald-800/40">
                            GrodChat onaylı kurumsal işletme hesabınız aktiftir. Tüm kullanıcılar işletmenizle mesajlaşabilir.
                          </p>
                        </div>
                      ) : userApp?.status === 'pending' ? (
                        <div className="p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30 text-xs space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500 dark:text-slate-400">Başvurulan İşletme:</span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {userApp.businessName} (@{userApp.businessUsername})
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500 dark:text-slate-400">Kategori:</span>
                            <span className="font-semibold text-amber-600 dark:text-amber-400">
                              {userApp.category}
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-[11px]">
                            Başvurunuz yönetici ekibimiz tarafından incelenmektedir. Onaylandığında hesabınız otomatik olarak işletme hesabına dönüştürülecektir.
                          </p>
                        </div>
                      ) : userApp?.status === 'rejected' ? (
                        <div className="p-4 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 text-xs space-y-3">
                          <p className="text-rose-800 dark:text-rose-300 text-xs font-semibold">
                            Önceki işletme hesabı başvurunuz onaylanmadı.
                            {userApp.rejectionReason && (
                              <span className="block mt-1 font-normal text-slate-700 dark:text-slate-300">
                                Sebep: {userApp.rejectionReason}
                              </span>
                            )}
                          </p>
                          <button
                            type="button"
                            id="settings-reapply-business-tab-btn"
                            onClick={() => setIsBusinessModalOpen(true)}
                            className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
                          >
                            <Building2 className="w-4 h-4" />
                            <span>Yeniden Başvuru Yap</span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            Markanızı, şirketinizi veya hizmetlerinizi GrodChat platformunda kurumsal kimlikle temsil etmek için işletme hesabı başvurusu yapın.
                          </p>
                          <button
                            type="button"
                            id="settings-apply-business-tab-btn"
                            onClick={() => setIsBusinessModalOpen(true)}
                            className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-2 shadow-xs"
                          >
                            <Building2 className="w-4 h-4" />
                            <span>İşletme Hesabına Geç</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Theme Tab */}
                {activeTab === 'theme' && (
                  <div className="space-y-4">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      GrodChat'in arayüz renk temasını tercihinize göre ayarlayın.
                    </p>

                    <div className="grid grid-cols-3 gap-3">
                      <button
                        type="button"
                        id="theme-option-light"
                        onClick={() => setTheme('light')}
                        className={`p-3.5 rounded-2xl border-2 flex flex-col items-center gap-2 text-center transition-all cursor-pointer ${
                          theme === 'light'
                            ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30 shadow-xs'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                          <Sun className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          Açık Tema
                        </span>
                      </button>

                      <button
                        type="button"
                        id="theme-option-dark"
                        onClick={() => setTheme('dark')}
                        className={`p-3.5 rounded-2xl border-2 flex flex-col items-center gap-2 text-center transition-all cursor-pointer ${
                          theme === 'dark'
                            ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30 shadow-xs'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-xl bg-slate-800 text-blue-400 flex items-center justify-center">
                          <Moon className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          Koyu Tema
                        </span>
                      </button>

                      <button
                        type="button"
                        id="theme-option-system"
                        onClick={() => setTheme('system')}
                        className={`p-3.5 rounded-2xl border-2 flex flex-col items-center gap-2 text-center transition-all cursor-pointer ${
                          theme === 'system'
                            ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30 shadow-xs'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-xl bg-cyan-100 text-cyan-600 dark:bg-cyan-950 dark:text-cyan-400 flex items-center justify-center">
                          <Laptop className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          Sistem
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Security Tab */}
                {activeTab === 'security' && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 space-y-2">
                      <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-semibold text-xs">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        <span>Hesap Güvenlik Durumu: Aktif</span>
                      </div>
                      <p className="text-xs text-emerald-700/80 dark:text-emerald-400/80">
                        Firestore güvenlik kuralları gereği profiliniz yalnızca sizin oturumunuz tarafından değiştirilebilir.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h6 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Güvenlik Kontrolleri
                      </h6>
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                        <div className="py-2.5 flex justify-between items-center">
                          <div>
                            <span className="font-medium text-slate-800 dark:text-slate-200 block">
                              Benzersiz Kullanıcı Adı Koruması
                            </span>
                            <span className="text-[11px] text-slate-400">
                              Mükerrer veya çalınmış hesap adları engellenir
                            </span>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300">
                            AKTİF
                          </span>
                        </div>

                        <div className="py-2.5 flex justify-between items-center">
                          <div>
                            <span className="font-medium text-slate-800 dark:text-slate-200 block">
                              Firebase Auth Şifreleme
                            </span>
                            <span className="text-[11px] text-slate-400">
                              Şifreleriniz uçtan uca güvenli hash yöntemiyle saklanır
                            </span>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300">
                            AKTİF
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Business Account Application Modal */}
      <BusinessApplicationModal
        isOpen={isBusinessModalOpen}
        onClose={() => setIsBusinessModalOpen(false)}
        onSuccess={() => {
          setAppSubmittedMsg('İşletme hesabı başvurunuz başarıyla iletildi. Yönetici onayından sonra profiliniz güncellenecektir.');
          setTimeout(() => setAppSubmittedMsg(null), 8000);
        }}
      />
    </div>
  );
};
