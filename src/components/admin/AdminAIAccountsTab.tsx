import React, { useState, useRef } from 'react';
import { useBrand } from '../../context/BrandContext';
import { AvatarDisplay } from '../common/AvatarDisplay';
import { VerifiedBadge } from '../common/VerifiedBadge';
import { uploadImageToImgBB, validateImageFile } from '../../services/uploadService';
import {
  Bot,
  Upload,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
  Sparkles,
  Link as LinkIcon,
} from 'lucide-react';

export const AdminAIAccountsTab: React.FC = () => {
  const { brandAssets, updateBrandAssets, aiProfile } = useBrand();

  const [customUrl, setCustomUrl] = useState(brandAssets.aiPhotoUrl || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.valid) {
      setError(validation.error || 'Geçersiz dosya.');
      return;
    }

    setUploading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const result = await uploadImageToImgBB(file);
      if (result.url) {
        setCustomUrl(result.url);
        await updateBrandAssets({ aiPhotoUrl: result.url });
        setSuccessMsg('GrodXG AI profil fotoğrafı başarıyla yüklendi ve güncellendi!');
      } else {
        setError('Fotoğraf yüklenemedi.');
      }
    } catch (err: any) {
      setError(err.message || 'Yükleme sırasında hata oluştu.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveUrl = async () => {
    setSaving(true);
    setError(null);
    setSuccessMsg(null);

    try {
      await updateBrandAssets({ aiPhotoUrl: customUrl.trim() });
      setSuccessMsg('GrodXG AI profil fotoğrafı güncellendi!');
    } catch (err: any) {
      setError(err.message || 'Güncelleme başarısız oldu.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemovePhoto = async () => {
    setSaving(true);
    setError(null);
    setSuccessMsg(null);

    try {
      setCustomUrl('');
      await updateBrandAssets({ aiPhotoUrl: '' });
      setSuccessMsg('GrodXG AI profil fotoğrafı kaldırıldı, varsayılan sistem simgesine dönüldü.');
    } catch (err: any) {
      setError(err.message || 'Kaldırma işlemi başarısız oldu.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div id="admin-ai-accounts-tab-content" className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Bot className="w-5 h-5 text-blue-400" />
            <span>AI Hesapları Yönetimi</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Sistem tarafından yönetilen GrodXG AI hesabını ve görsel varlıklarını yapılandırın.
          </p>
        </div>
      </div>

      {/* Notifications */}
      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-950/40 border border-rose-800 text-rose-300 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-950/40 border border-emerald-800 text-emerald-300 text-xs flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* AI Bot Card */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
          {/* Avatar Preview */}
          <div className="relative group">
            <AvatarDisplay
              photoURL={brandAssets.aiPhotoUrl}
              username="GrodXG_AI"
              size="xl"
              isAI
            />
            {uploading && (
              <div className="absolute inset-0 bg-slate-950/70 rounded-2xl flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
              </div>
            )}
          </div>

          {/* Details */}
          <div className="space-y-1 flex-1">
            <div className="flex items-center gap-2">
              <h4 className="text-base font-bold text-white">GrodXG AI</h4>
              <VerifiedBadge size="sm" accountName="GrodXG_AI" />
              <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 text-[10px] font-bold">
                Sistem Hesabı
              </span>
            </div>
            <p className="text-xs text-blue-400 font-semibold">AI Asistanı (@GrodXG_AI)</p>
            <p className="text-xs text-slate-300 italic pt-1 max-w-lg">
              «Yapay zekâ tarafından oluşturulan yanıtlar verir. Yanıtlar hatalı olabilir.»
            </p>
          </div>
        </div>

        {/* Photo Upload & URL Configuration */}
        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-700/60 space-y-4">
          <h5 className="text-xs font-bold text-white uppercase tracking-wider">
            GrodXG AI Profil Fotoğrafı Yönetimi
          </h5>
          <p className="text-xs text-slate-400">
            Fotoğraf doğrudan kod içine hard-code edilmez. Yüklenen görsel anında tüm kullanıcılarda,
            sohbet başlıklarında ve AI yanıtlarında aktif olur.
          </p>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              id="upload-ai-photo-btn"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || saving}
              className="py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Fotoğraf Yükleniyor...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>Yeni Fotoğraf Yükle (ImgBB)</span>
                </>
              )}
            </button>

            {brandAssets.aiPhotoUrl && (
              <button
                type="button"
                id="remove-ai-photo-btn"
                onClick={handleRemovePhoto}
                disabled={uploading || saving}
                className="py-2.5 px-3.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Fotoğrafı Kaldır</span>
              </button>
            )}
          </div>

          {/* Direct URL Input */}
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <label className="block text-[11px] font-semibold text-slate-400">
              Veya Doğrudan Görsel URL'si Belirtin:
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="url"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://i.ibb.co/..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveUrl}
                disabled={uploading || saving || customUrl === (brandAssets.aiPhotoUrl || '')}
                className="py-2 px-4 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold transition-all cursor-pointer disabled:opacity-40"
              >
                {saving ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
            </div>
          </div>
        </div>

        {/* Protection Info */}
        <div className="p-4 rounded-2xl bg-blue-950/30 border border-blue-800/40 flex items-start gap-3 text-xs text-blue-200">
          <Sparkles className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-semibold text-white">Güvenlik ve Bütünlük Koruması</span>
            <p className="text-blue-300/90 text-[11px] leading-relaxed">
              GrodXG AI hesabı veritabanında korunmaktadır. Normal kullanıcılar bu profil bilgilerini
              değiştiremez, hesabı silemez veya kullanıcı adını devralamaz.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
