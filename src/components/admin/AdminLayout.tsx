import React, { useState, useEffect } from 'react';
import { AdminLogin } from './AdminLogin';
import { AdminDashboardTab } from './AdminDashboardTab';
import { AdminAIAccountsTab } from './AdminAIAccountsTab';
import { AdminBrandAssetsTab } from './AdminBrandAssetsTab';
import { AdminBusinessApplicationsTab } from './AdminBusinessApplicationsTab';
import { AdminAccountManagementTab } from './AdminAccountManagementTab';
import { AdminChatLogsTab } from './AdminChatLogsTab';
import { GrodChatLogo } from '../GrodChatLogo';
import {
  LayoutDashboard,
  Bot,
  Layers,
  Building2,
  Users,
  MessageSquare,
  ArrowLeft,
  LogOut,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';

export const AdminLayout: React.FC = () => {
  const [adminToken, setAdminToken] = useState<string | null>(() => {
    return sessionStorage.getItem('grodchat_admin_token');
  });

  const [activeTab, setActiveTab] = useState<'dashboard' | 'chat_logs' | 'account_management' | 'ai_accounts' | 'brand_assets' | 'business_applications'>('dashboard');

  const handleLogout = () => {
    sessionStorage.removeItem('grodchat_admin_token');
    setAdminToken(null);
  };

  const handleReturnToApp = () => {
    window.location.hash = '';
  };

  if (!adminToken) {
    return <AdminLogin onSuccess={(token) => setAdminToken(token)} onBackToApp={handleReturnToApp} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Admin Top Header */}
      <header className="sticky top-0 z-30 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 h-16 flex items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <GrodChatLogo size="sm" />
          <div className="h-4 w-px bg-slate-700 mx-1 hidden sm:block" />
          <span className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-blue-400 bg-blue-500/10 px-2.5 py-1 rounded-full border border-blue-500/20">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin Panel</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Back to Chat App */}
          <button
            type="button"
            id="admin-header-back-to-chat"
            onClick={handleReturnToApp}
            className="flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Sohbete Dön</span>
          </button>

          {/* Admin Sign Out */}
          <button
            type="button"
            id="admin-header-logout"
            onClick={handleLogout}
            title="Yönetici Oturumunu Kapat"
            className="p-2 rounded-xl text-rose-400 hover:bg-rose-950/40 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Admin Workspace */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 flex flex-col md:flex-row gap-6">
        {/* Navigation Sidebar */}
        <aside className="w-full md:w-64 shrink-0 space-y-1">
          <button
            type="button"
            id="admin-nav-dashboard"
            onClick={() => setActiveTab('dashboard')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'dashboard'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Genel Bakış (Dashboard)</span>
          </button>

          <button
            type="button"
            id="admin-nav-chat-logs"
            onClick={() => setActiveTab('chat_logs')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'chat_logs'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Sohbet Logları</span>
          </button>

          <button
            type="button"
            id="admin-nav-account-management"
            onClick={() => setActiveTab('account_management')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'account_management'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Kullanıcı Yönetimi</span>
          </button>

          <button
            type="button"
            id="admin-nav-ai-accounts"
            onClick={() => setActiveTab('ai_accounts')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'ai_accounts'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <Bot className="w-4 h-4" />
            <span>AI Hesapları (GrodXG AI)</span>
          </button>

          <button
            type="button"
            id="admin-nav-business-apps"
            onClick={() => setActiveTab('business_applications')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'business_applications'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>İşletme Başvuruları</span>
          </button>

          <button
            type="button"
            id="admin-nav-brand-assets"
            onClick={() => setActiveTab('brand_assets')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'brand_assets'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Marka Varlıkları</span>
          </button>

          <div className="pt-4 mt-4 border-t border-slate-800">
            <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800 text-[11px] text-slate-400 space-y-1">
              <span className="font-semibold text-slate-300 block">Admin Paneli</span>
              <p>Adres: <code className="text-blue-400">/#/admin</code></p>
              <p>Geçici Geliştirme Şifresi: <code className="text-slate-300">9472</code></p>
            </div>
          </div>
        </aside>

        {/* Tab Content Body */}
        <main className="flex-1 min-w-0">
          {activeTab === 'dashboard' && <AdminDashboardTab onNavigateTab={(tab) => setActiveTab(tab)} />}
          {activeTab === 'chat_logs' && <AdminChatLogsTab />}
          {activeTab === 'account_management' && <AdminAccountManagementTab />}
          {activeTab === 'ai_accounts' && <AdminAIAccountsTab />}
          {activeTab === 'business_applications' && <AdminBusinessApplicationsTab />}
          {activeTab === 'brand_assets' && <AdminBrandAssetsTab />}
        </main>
      </div>
    </div>
  );
};
