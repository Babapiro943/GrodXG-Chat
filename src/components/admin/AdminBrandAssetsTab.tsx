import React, { useState, useRef } from 'react';
import { useBrand } from '../../context/BrandContext';
import { uploadImageToImgBB, validateImageFile } from '../../services/uploadService';
import {
  Layers,
  Upload,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
  Sparkles,
  Link as LinkIcon,
  RefreshCw,
} from 'lucide-react';

interface AssetFieldProps {
  id: string;
  title: string;
  description: string;
  currentValue?: string;
  placeholder: string;
  acceptTypes?: string;
  onUpdate: (url: string) => Promise<void>;
  previewComponent?: React.ReactNode;
}

const BrandAssetField: React.FC<AssetFieldProps> = ({
  id,
  title,
  description,
  currentValue = '',
  placeholder,
  acceptTypes = 'image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon',
  onUpdate,
  previewComponent,
}) => {
  const [urlInput, setUrlInput] = useState(currentValue);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.valid) {
      setError(validation.error || 'Geçersiz dosya.');
      return;
    }

    setUploading(true);
    setError(null);
    setSuccess(false);

    try {
      const result = await uploadImageToImgBB(file);
      if (result.url) {
        setUrlInput(result.url);
        await onUpdate(result.url);
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      } else {
        setError('Görsel yüklenemedi.');
      }
    } catch (err: any) {
      setError(err.message || 'Yükleme sırasında hata oluştu.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveDirectUrl = async () => {
    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      await onUpdate(urlInput.trim());
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message || 'Kayıt başarısız oldu.');
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    setSaving(true);
    setError(null);
    try {
      setUrlInput('');
      await onUpdate('');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message || 'Kaldırma başarısız oldu.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      id={`asset-field-${id}`}
      className="p-5 rounded-2xl bg-slate-800/80 border border-slate-700/80 space-y-4 transition-all"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-bold text-white">{title}</h4>
            {currentValue && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>Özel Tanımlı</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 max-w-lg">{description}</p>
        </div>

        {/* Live Preview Box */}
        <div className="flex items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-700 flex items-center justify-center overflow-hidden shrink-0 shadow-inner p-1">
            {previewComponent ? (
              previewComponent
            ) : currentValue ? (
              <img
                src={currentValue}
                alt={title}
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            ) : (
              <ImageIcon className="w-6 h-6 text-slate-600" />
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-2.5 rounded-xl bg-rose-950/40 border border-rose-800 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-800 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
          <span>Varlık başarıyla güncellendi ve sisteme uygulandı!</span>
        </div>
      )}

      {/* File Upload & URL input controls */}
      <div className="space-y-2.5 pt-2 border-t border-slate-700/60">
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileUpload}
          accept={acceptTypes}
          className="hidden"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            id={`upload-btn-${id}`}
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading || saving}
            className="py-2 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {uploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Yükleniyor...</span>
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5" />
                <span>Dosya Yükle (ImgBB)</span>
              </>
            )}
          </button>

          {currentValue && (
            <button
              type="button"
              id={`clear-btn-${id}`}
              onClick={handleClear}
              disabled={uploading || saving}
              className="py-2 px-3 rounded-xl bg-slate-700 hover:bg-rose-900/40 text-slate-300 hover:text-rose-300 text-xs font-medium transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Varsayılana Sıfırla</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <div className="relative flex-1">
            <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder={placeholder}
              className="w-full pl-8.5 pr-3 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-hidden focus:ring-1 focus:ring-blue-500 font-mono"
            />
          </div>
          <button
            type="button"
            onClick={handleSaveDirectUrl}
            disabled={uploading || saving || urlInput === currentValue}
            className="py-1.5 px-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold transition-all cursor-pointer disabled:opacity-40"
          >
            {saving ? 'Kaydediliyor...' : 'Kaydet'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const AdminBrandAssetsTab: React.FC = () => {
  const { brandAssets, updateBrandAssets } = useBrand();

  return (
    <div id="admin-brand-assets-tab-content" className="space-y-6 animate-in fade-in duration-200">
      {/* Tab Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-cyan-400" />
            <span>Merkezi Marka Varlıkları Yönetimi</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Logo, Favicon, Yapay Zekâ profil görseli ve Doğrulanmış Rozet gibi tüm marka varlıklarını
            merkezi olarak yönetin.
          </p>
        </div>
      </div>

      {/* Asset Fields Grid */}
      <div className="space-y-4">
        {/* 1. GrodChat Logo */}
        <BrandAssetField
          id="logo"
          title="GrodChat Logosu"
          description="Başlıkta, giriş ekranlarında ve sistem genelinde kullanılan birincil marka logosu."
          currentValue={brandAssets.logoUrl}
          placeholder="https://i.ibb.co/.../grodchat-logo.png"
          onUpdate={async (url) => {
            await updateBrandAssets({ logoUrl: url });
          }}
        />

        {/* 2. Favicon */}
        <BrandAssetField
          id="favicon"
          title="Tarayıcı Favicon Simgesi"
          description="Tarayıcı sekmesinde ve yer imlerinde gösterilen favicon simgesi (otomatik olarak document head'e uygulanır)."
          currentValue={brandAssets.faviconUrl}
          placeholder="https://i.ibb.co/.../favicon.png"
          acceptTypes="image/x-icon,image/png,image/svg+xml"
          onUpdate={async (url) => {
            await updateBrandAssets({ faviconUrl: url });
          }}
        />

        {/* 3. GrodXG AI Profil Fotoğrafı */}
        <BrandAssetField
          id="ai-photo"
          title="GrodXG AI Profil Fotoğrafı"
          description="Yapay zekâ asistanı profilinde, mesaj balonlarında ve kullanıcı rehberinde kullanılan görsel."
          currentValue={brandAssets.aiPhotoUrl}
          placeholder="https://i.ibb.co/.../grodxg-ai-avatar.png"
          onUpdate={async (url) => {
            await updateBrandAssets({ aiPhotoUrl: url });
          }}
        />

        {/* 4. Verified Rozeti */}
        <BrandAssetField
          id="verified-badge"
          title="GrodXG Verified Rozeti (PNG)"
          description="Doğrulanmış resmi hesapların yanında ve rozet tıklandığında açılan bilgi kartında gösterilen PNG rozet görseli."
          currentValue={brandAssets.verifiedBadgeUrl}
          placeholder="https://i.ibb.co/.../verified-badge.png"
          acceptTypes="image/png,image/webp,image/svg+xml"
          onUpdate={async (url) => {
            await updateBrandAssets({ verifiedBadgeUrl: url });
          }}
        />
      </div>
    </div>
  );
};
