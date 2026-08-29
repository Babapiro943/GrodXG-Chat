import React, { useState, useEffect } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BrandProvider } from './context/BrandContext';
import { AuthCard } from './components/auth/AuthCard';
import { AppHeader } from './components/layout/AppHeader';
import { HomeDashboard } from './components/home/HomeDashboard';
import { ProfileModal } from './components/profile/ProfileModal';
import { SettingsModal } from './components/settings/SettingsModal';
import { AdminLayout } from './components/admin/AdminLayout';
import { SettingsTab } from './types';
import { GrodChatLogo } from './components/GrodChatLogo';
import { Loader2, ShieldAlert, LogOut } from 'lucide-react';

const MainLayout: React.FC = () => {
  const { user, loading, logout } = useAuth();

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileEditMode, setProfileEditMode] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsActiveTab, setSettingsActiveTab] = useState<SettingsTab>('profile');

  if (loading) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white p-4">
        <div className="flex flex-col items-center gap-4">
          <GrodChatLogo size="lg" />
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-2">
            <Loader2 className="w-4 h-4 text-blue-600 dark:text-blue-400 animate-spin" />
            <span>GrodChat sistemi yükleniyor...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthCard />;
  }

  if (user.banned || user.isBanned) {
    return (
      <div id="banned-screen" className="min-h-screen w-full flex flex-col items-center justify-center bg-slate-950 text-white p-6 relative select-none">
        <div className="w-full max-w-md bg-slate-900 border border-rose-500/30 rounded-3xl p-8 shadow-2xl text-center space-y-6 animate-in fade-in zoom-in-95 duration-200">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-500 shadow-inner">
            <ShieldAlert className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold text-white">Hesabınız Askıya Alındı</h2>
            <p className="text-sm font-semibold text-rose-400">
              Bu hesaba GrodChat erişimi engellenmiştir.
            </p>
            <p className="text-xs text-slate-400 leading-relaxed pt-2">
              Topluluk kuralları veya güvenlik politikalarının ihlali nedeniyle hesabınız yöneticiler tarafından dondurulmuştur. Herhangi bir sohbet, mesajlaşma veya kullanıcı özelliğine erişilemez.
            </p>
            {user.banReason && (
              <div className="mt-3 p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-left text-xs text-rose-300">
                <span className="font-bold block text-rose-400 mb-0.5">Ban Nedeni:</span>
                {user.banReason}
              </div>
            )}
          </div>

          <button
            type="button"
            id="banned-logout-btn"
            onClick={logout}
            className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-all cursor-pointer shadow-md border border-slate-700/80 flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Çıkış Yap</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
      {/* Top Header */}
      <AppHeader
        onOpenProfile={() => {
          setProfileEditMode(false);
          setProfileModalOpen(true);
        }}
        onOpenSettings={(tab = 'profile') => {
          setSettingsActiveTab(tab);
          setSettingsModalOpen(true);
        }}
      />

      {/* Main Home Dashboard */}
      <div className="flex-1">
        <HomeDashboard
          onOpenProfile={() => {
            setProfileEditMode(false);
            setProfileModalOpen(true);
          }}
          onOpenEditProfile={() => {
            setProfileEditMode(true);
            setProfileModalOpen(true);
          }}
          onOpenSettings={(tab = 'profile') => {
            setSettingsActiveTab(tab);
            setSettingsModalOpen(true);
          }}
        />
      </div>

      {/* Profile Modal (View & Edit) */}
      <ProfileModal
        isOpen={profileModalOpen}
        onClose={() => {
          setProfileModalOpen(false);
          setProfileEditMode(false);
        }}
        initialEditMode={profileEditMode}
      />

      {/* Settings Modal (Profil, Hesap, Tema, Güvenlik, Çıkış) */}
      <SettingsModal
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        initialTab={settingsActiveTab}
        onOpenEditProfile={() => {
          setProfileEditMode(true);
          setProfileModalOpen(true);
        }}
      />
    </div>
  );
};

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState(() => {
    return window.location.hash.startsWith('#/admin');
  });

  useEffect(() => {
    const handleHashChange = () => {
      setIsAdminRoute(window.location.hash.startsWith('#/admin'));
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  return (
    <ThemeProvider>
      <BrandProvider>
        <AuthProvider>
          {isAdminRoute ? <AdminLayout /> : <MainLayout />}
        </AuthProvider>
      </BrandProvider>
    </ThemeProvider>
  );
}
