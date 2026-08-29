import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  BUSINESS_CATEGORIES,
  submitBusinessApplication,
} from '../../services/businessService';
import { checkUsernameAvailability } from '../../config/firebase';
import { uploadImageToImgBB, validateImageFile } from '../../services/uploadService';
import { AvatarDisplay } from '../common/AvatarDisplay';
import {
  Building2,
  X,
  Camera,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Upload,
  Sparkles,
} from 'lucide-react';

interface BusinessApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const BusinessApplicationModal: React.FC<BusinessApplicationModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { user } = useAuth();

  const [businessName, setBusinessName] = useState('');
  const [businessUsername, setBusinessUsername] = useState('');
  const [category, setCategory] = useState<string>(BUSINESS_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [photoURL, setPhotoURL] = useState('');

  // Photo uploading state
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Username validation state
  const [isCheckingUsername, setIsCheckingUsername] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<{
    available: boolean;
    message: string;
  } | null>(null);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Populate initial values from current user
  useEffect(() => {
    if (user && isOpen) {
      setBusinessName(user.displayName || user.username || '');
      setBusinessUsername(user.username || '');
      setDescription(user.bio || '');
      setPhotoURL(user.photoURL || '');
      setErrorMsg(null);
      setUsernameStatus(null);
    }
  }, [user, isOpen]);

  // Debounced username availability check
  useEffect(() => {
    if (!businessUsername.trim() || !user) {
      setUsernameStatus(null);
      return;
    }

    const cleanUsername = businessUsername.trim().toLowerCase().replace(/[^a-zA-Z0-9_]/g, '');

    if (cleanUsername.length < 3) {
      setUsernameStatus({
        available: false,
        message: 'Kullanıcı adı en az 3 karakter olmalıdır.',
      });
      return;
    }

    // If it's already the user's current username, it's valid
    if (cleanUsername === user.username.toLowerCase()) {
      setUsernameStatus({
        available: true,
        message: 'Mevcut kullanıcı adınız korunacaktır.',
      });
      return;
    }

    let isCancelled = false;
    setIsCheckingUsername(true);

    const timer = setTimeout(async () => {
      try {
        const result = await checkUsernameAvailability(cleanUsername, user.uid);
        if (!isCancelled) {
          setUsernameStatus({
            available: result.available,
            message: result.message || (result.available ? 'Bu kullanıcı adı uygun.' : 'Bu kullanıcı adı kullanılamaz.'),
          });
          setIsCheckingUsername(false);
        }
      } catch (err) {
        if (!isCancelled) {
          setIsCheckingUsername(false);
        }
      }
    }, 400);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [businessUsername, user]);

  if (!isOpen || !user) return null;

  // Handle Photo File Upload
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.valid) {
      setErrorMsg(validation.error || 'Geçersiz resim dosyası.');
      return;
    }

    try {
      setUploadingPhoto(true);
      setErrorMsg(null);
      const res = await uploadImageToImgBB(file);
      if (res && res.url) {
        setPhotoURL(res.url);
      } else {
        setErrorMsg('Resim URL bilgisi alınamadı.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Resim yüklenemedi.');
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Handle Form Submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = businessName.trim();
    const cleanUsername = businessUsername.trim().toLowerCase().replace(/[^a-zA-Z0-9_]/g, '');

    if (!cleanName) {
      setErrorMsg('Lütfen işletme adınızı girin.');
      return;
    }
    if (!cleanUsername || cleanUsername.length < 3) {
      setErrorMsg('İşletme kullanıcı adı en az 3 karakter olmalıdır.');
      return;
    }
    if (usernameStatus && !usernameStatus.available) {
      setErrorMsg(usernameStatus.message || 'Seçtiğiniz kullanıcı adı uygun değildir.');
      return;
    }
    if (!category) {
      setErrorMsg('Lütfen bir işletme kategorisi seçin.');
      return;
    }
    if (!description.trim()) {
      setErrorMsg('Lütfen işletmeniz hakkında kısa bir açıklama girin.');
      return;
    }

    try {
      setSubmitting(true);
      await submitBusinessApplication(user, {
        businessName: cleanName,
        businessUsername: cleanUsername,
        category,
        description: description.trim(),
        photoURL,
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Başvuru gönderilirken bir hata oluştu.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      id="business-application-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        id="business-application-modal-card"
        className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl transition-all flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                İşletme Hesabı Başvurusu
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                GrodChat kurumsal işletme profili oluşturun
              </p>
            </div>
          </div>
          <button
            type="button"
            id="close-business-application-modal-btn"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {errorMsg && (
            <div
              id="business-app-error"
              className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 flex items-start gap-2.5 text-xs text-red-600 dark:text-red-400"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Photo upload section */}
          <div className="flex flex-col items-center justify-center gap-3 p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800/60">
            <div className="relative group">
              <AvatarDisplay
                photoURL={photoURL}
                username={businessUsername || user.username}
                size="lg"
              />
              <button
                type="button"
                id="upload-business-photo-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                className="absolute bottom-0 right-0 p-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-md transition-transform hover:scale-105 active:scale-95 cursor-pointer disabled:opacity-50"
                title="İşletme Profil Fotoğrafı Yükle"
              >
                {uploadingPhoto ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handlePhotoSelect}
                className="hidden"
              />
            </div>
            <div className="text-center">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                İşletme Profil Fotoğrafı / Logo
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                JPG, PNG veya WebP formatında yükleyebilirsiniz.
              </p>
            </div>
          </div>

          {/* Business Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="business-name-input"
              className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between"
            >
              <span>İşletme Adı</span>
              <span className="text-[10px] text-slate-400 font-normal">Zorunlu</span>
            </label>
            <input
              id="business-name-input"
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Örn: GrodXG Teknoloji A.Ş."
              maxLength={50}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>

          {/* Business Username */}
          <div className="space-y-1.5">
            <label
              htmlFor="business-username-input"
              className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between"
            >
              <span>İşletme Kullanıcı Adı</span>
              <span className="text-[10px] text-slate-400 font-normal">Benzersiz (@)</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                @
              </span>
              <input
                id="business-username-input"
                type="text"
                required
                value={businessUsername}
                onChange={(e) =>
                  setBusinessUsername(
                    e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '')
                  )
                }
                placeholder="grodxg_store"
                maxLength={30}
                className="w-full pl-8 pr-9 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs font-mono text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center">
                {isCheckingUsername ? (
                  <Loader2 className="w-3.5 h-3.5 text-blue-500 animate-spin" />
                ) : usernameStatus?.available ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                ) : usernameStatus && !usernameStatus.available ? (
                  <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                ) : null}
              </div>
            </div>
            {usernameStatus && (
              <p
                className={`text-[11px] font-medium ${
                  usernameStatus.available
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-red-500 dark:text-red-400'
                }`}
              >
                {usernameStatus.message}
              </p>
            )}
          </div>

          {/* Category */}
          <div className="space-y-1.5">
            <label
              htmlFor="business-category-select"
              className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between"
            >
              <span>Kategori</span>
              <span className="text-[10px] text-slate-400 font-normal">Sektör seçimi</span>
            </label>
            <select
              id="business-category-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer"
            >
              {BUSINESS_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label
              htmlFor="business-description-input"
              className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between"
            >
              <span>İşletme Açıklaması / Biyografi</span>
              <span className="text-[10px] text-slate-400 font-normal">
                {description.length}/200
              </span>
            </label>
            <textarea
              id="business-description-input"
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={200}
              placeholder="İşletmeniz, ürünleriniz veya sunduğunuz hizmetler hakkında bilgi verin..."
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all resize-none"
            />
          </div>

          {/* Notice */}
          <div className="p-3 bg-blue-50/60 dark:bg-blue-950/30 rounded-2xl border border-blue-100 dark:border-blue-900/40 text-[11px] text-blue-800 dark:text-blue-300 space-y-1">
            <div className="flex items-center gap-1.5 font-bold">
              <Sparkles className="w-3.5 h-3.5 text-blue-500 shrink-0" />
              <span>Başvuru ve Onay Bilgilendirmesi</span>
            </div>
            <p className="leading-relaxed opacity-90">
              Başvurunuz gönderildikten sonra yönetici incelemesine alınır. Onaylandığında
              profiliniz İşletme Rozeti ile güncellenir ve kullanıcılar işletmenizle doğrudan mesajlaşabilir.
            </p>
          </div>

          {/* Action buttons */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              id="cancel-business-app-btn"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              id="submit-business-app-btn"
              disabled={submitting || uploadingPhoto || Boolean(usernameStatus && !usernameStatus.available)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 active:scale-[0.99]"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Gönderiliyor...</span>
                </>
              ) : (
                <>
                  <Building2 className="w-4 h-4" />
                  <span>Başvuruyu Gönder</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
