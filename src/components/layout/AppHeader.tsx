import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { GrodChatLogo } from '../GrodChatLogo';
import { AvatarDisplay } from '../common/AvatarDisplay';
import {
  User,
  Settings,
  LogOut,
  Sun,
  Moon,
  ChevronDown,
} from 'lucide-react';

interface AppHeaderProps {
  onOpenProfile: () => void;
  onOpenSettings: (tab?: 'profile' | 'account' | 'theme' | 'security') => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  onOpenProfile,
  onOpenSettings,
}) => {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!user) return null;

  return (
    <header
      id="app-header"
      className="sticky top-0 z-30 w-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Left: Brand Logo */}
        <div className="flex items-center gap-4">
          <GrodChatLogo size="md" />
        </div>

        {/* Right: Actions & User Menu */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Quick Theme Toggle */}
          <button
            type="button"
            id="header-theme-toggle-btn"
            onClick={toggleTheme}
            aria-label="Temayı Değiştir"
            className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Temayı Değiştir"
          >
            {isDark ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-blue-600" />}
          </button>

          {/* Quick Settings Shortcut */}
          <button
            type="button"
            id="header-settings-quick-btn"
            onClick={() => onOpenSettings()}
            aria-label="Ayarlar"
            className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Ayarlar"
          >
            <Settings className="w-5 h-5" />
          </button>

          {/* User Profile & Menu Dropdown */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              id="user-menu-trigger-btn"
              onClick={() => setMenuOpen(!menuOpen)}
              className="flex items-center gap-2 p-1.5 sm:px-3 sm:py-1.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 transition-all cursor-pointer shadow-2xs"
            >
              <AvatarDisplay
                photoURL={user.photoURL}
                username={user.username}
                status={user.isOnline ? 'online' : 'offline'}
                size="sm"
                showStatus
              />
              <div className="hidden sm:flex flex-col items-start text-left leading-tight">
                <span className="text-xs font-bold text-slate-900 dark:text-white max-w-[110px] truncate">
                  @{user.username}
                </span>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                  Çevrimiçi
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
            </button>

            {/* Dropdown Menu */}
            {menuOpen && (
              <div
                id="user-dropdown-menu"
                className="absolute right-0 mt-2 w-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden py-1 z-50 animate-in fade-in zoom-in-95 duration-100"
              >
                {/* User Info Header */}
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    @{user.username}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {user.email}
                  </p>
                </div>

                {/* Actions */}
                <div className="p-1 space-y-0.5">
                  <button
                    type="button"
                    id="dropdown-view-profile-btn"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenProfile();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                  >
                    <User className="w-4 h-4 text-blue-500" />
                    <span>Profilim</span>
                  </button>

                  <button
                    type="button"
                    id="dropdown-open-settings-btn"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenSettings('profile');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-slate-400" />
                    <span>Ayarlar</span>
                  </button>
                </div>

                {/* Sign Out */}
                <div className="p-1 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    id="dropdown-logout-btn"
                    onClick={async () => {
                      setMenuOpen(false);
                      await logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Çıkış Yap</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

