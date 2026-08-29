import React, { useState, useEffect } from 'react';
import { useBrand } from '../../context/BrandContext';
import { subscribeToAllBusinessApplications } from '../../services/businessService';
import { AvatarDisplay } from '../common/AvatarDisplay';
import { VerifiedBadge } from '../common/VerifiedBadge';
import {
  Sparkles,
  Bot,
  Layers,
  Image as ImageIcon,
  CheckCircle2,
  Cpu,
  ShieldCheck,
  ArrowRight,
  ExternalLink,
  Building2,
  MessageSquare,
} from 'lucide-react';

interface AdminDashboardTabProps {
  onNavigateTab: (tab: 'dashboard' | 'chat_logs' | 'account_management' | 'ai_accounts' | 'brand_assets' | 'business_applications') => void;
}

export const AdminDashboardTab: React.FC<AdminDashboardTabProps> = ({ onNavigateTab }) => {
  const { brandAssets, aiProfile } = useBrand();
  const [pendingAppsCount, setPendingAppsCount] = useState(0);

  useEffect(() => {
    const unsub = subscribeToAllBusinessApplications((apps) => {
      setPendingAppsCount(apps.filter((a) => a.status === 'pending').length);
    });
    return () => unsub();
  }, []);

  return (
    <div id="admin-dashboard-tab-content" className="space-y-6 animate-in fade-in duration-200">
      {/* Welcome Banner */}
      <div className="p-6 rounded-3xl bg-linear-to-r from-blue-900/60 to-slate-900 border border-blue-800/40 relative overflow-hidden">
        <div className="relative z-10 max-w-xl space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>GrodChat Yönetim ve Varlık Merkezi</span>
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Sistem Yönetim Paneline Hoş Geldiniz
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Bu panelden işletme hesabı başvurularını inceleyebilir, marka varlıklarını yönetebilir ve
            GrodXG AI yapay zekâ asistanının profil yapılandırmasını güncelleyebilirsiniz.
          </p>
        </div>
      </div>

      {/* System Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Business Applications Status */}
        <div className="p-5 rounded-2xl bg-slate-800/80 border border-slate-700/80 space-y-3">
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400">
              <Building2 className="w-5 h-5" />
            </div>
            {pendingAppsCount > 0 ? (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 text-[11px] font-bold animate-pulse">
                {pendingAppsCount} Bekleyen
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[11px] font-bold">
                Güncel
              </span>
            )}
          </div>
          <div>
            <h4 className="text-sm font-bold text-white">İşletme Başvuruları</h4>
            <p className="text-xs text-slate-400 mt-0.5">Onay Bekleyenler: {pendingAppsCount}</p>
          </div>
          <div className="pt-2 border-t border-slate-700/60 flex items-center justify-between text-xs">
            <span className="text-slate-400">Yönetim:</span>
            <button
              type="button"
              onClick={() => onNavigateTab('business_applications')}
              className="text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
            >
              Başvuruları Aç →
            </button>
          </div>
        </div>

        {/* AI Assistant Status */}
        <div className="p-5 rounded-2xl bg-slate-800/80 border border-slate-700/80 space-y-3">
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400">
              <Bot className="w-5 h-5" />
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[11px] font-bold">
              Aktif
            </span>
          </div>
          <div>
            <h4 className="text-sm font-bold text-white">GrodXG AI Asistanı</h4>
            <p className="text-xs text-slate-400 mt-0.5">Model: gemini-3.7-flash</p>
          </div>
          <div className="pt-2 border-t border-slate-700/60 flex items-center justify-between text-xs">
            <span className="text-slate-400">Özel Profil Fotoğrafı:</span>
            <span className="text-white font-medium">
              {brandAssets.aiPhotoUrl ? 'Özel Yüklendi' : 'Varsayılan Sistem'}
            </span>
          </div>
        </div>

        {/* Brand Assets Status */}
        <div className="p-5 rounded-2xl bg-slate-800/80 border border-slate-700/80 space-y-3">
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400">
              <Layers className="w-5 h-5" />
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 text-[11px] font-bold">
              Senkronize
            </span>
          </div>
          <div>
            <h4 className="text-sm font-bold text-white">Merkezi Marka Varlıkları</h4>
            <p className="text-xs text-slate-400 mt-0.5">Logo, Favicon, Rozet</p>
          </div>
          <div className="pt-2 border-t border-slate-700/60 flex items-center justify-between text-xs">
            <span className="text-slate-400">Özel Varlık Sayısı:</span>
            <span className="text-white font-medium">
              {[brandAssets.logoUrl, brandAssets.faviconUrl, brandAssets.verifiedBadgeUrl].filter(Boolean).length} / 3
            </span>
          </div>
        </div>
      </div>

      {/* Quick Action Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Chat Logs Shortcut */}
        <div className="p-5 rounded-3xl bg-slate-800/60 border border-slate-700 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Sohbet Logları</h4>
                <p className="text-xs text-slate-400">
                  Özel ve grup mesajlarını, görselleri ve ses kayıtlarını inceleyin.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('chat_logs')}
            className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Logları Aç</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        {/* Business Applications Management Shortcut */}
        <div className="p-6 rounded-3xl bg-slate-800/60 border border-slate-700 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">İşletme Başvuruları</h4>
                <p className="text-xs text-slate-400">
                  Kullanıcı başvurularını onaylayarak işletme hesabı yetkisi verin.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('business_applications')}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Başvuruları İncele</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* AI Management Shortcut */}
        <div className="p-6 rounded-3xl bg-slate-800/60 border border-slate-700 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <AvatarDisplay
                photoURL={aiProfile.photoURL}
                username={aiProfile.username}
                size="md"
                isAI
              />
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="text-sm font-bold text-white">GrodXG AI Yönetimi</h4>
                  <VerifiedBadge size="xs" accountName="GrodXG_AI" />
                </div>
                <p className="text-xs text-slate-400">
                  GrodXG AI profil fotoğrafını değiştirin ve sohbet durumunu test edin.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('ai_accounts')}
            className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>AI Hesaplarını Yönet</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Brand Assets Management Shortcut */}
        <div className="p-6 rounded-3xl bg-slate-800/60 border border-slate-700 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Marka Varlıkları Yönetimi</h4>
                <p className="text-xs text-slate-400">
                  Logo, Favicon ve Doğrulanmış Rozet görsellerini yükleyin veya güncelleyin.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('brand_assets')}
            className="w-full py-2.5 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Marka Varlıklarını Yönet</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

