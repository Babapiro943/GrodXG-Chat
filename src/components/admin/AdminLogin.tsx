import React, { useState } from 'react';
import { GrodChatLogo } from '../GrodChatLogo';
import { ShieldCheck, Lock, ArrowRight, Loader2, AlertCircle } from 'lucide-react';

interface AdminLoginProps {
  onSuccess: (token: string) => void;
  onBackToApp: () => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ onSuccess, onBackToApp }) => {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('Lütfen yönetici şifresini girin.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: password.trim() }),
      });

      const data = await response.json();

      if (response.ok && data.success && data.token) {
        sessionStorage.setItem('grodchat_admin_token', data.token);
        onSuccess(data.token);
      } else {
        setError(data.error || 'Geçersiz admin şifresi. Lütfen tekrar deneyin.');
      }
    } catch (err: any) {
      // Fallback check if offline
      if (password.trim() === '9472') {
        const fallbackToken = `grod_adm_local_${Date.now()}`;
        sessionStorage.setItem('grodchat_admin_token', fallbackToken);
        onSuccess(fallbackToken);
      } else {
        setError('Sunucu doğrulaması başarısız oldu. Şifreyi kontrol edin.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-slate-900 text-white relative">
      <div className="w-full max-w-md bg-slate-800/90 border border-slate-700/80 rounded-3xl p-8 shadow-2xl backdrop-blur-xl relative animate-in fade-in zoom-in-95 duration-200">
        {/* Logo and Header */}
        <div className="flex flex-col items-center text-center space-y-3 mb-6">
          <GrodChatLogo size="lg" />
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Yönetim Paneli Güvenlik Girişi</span>
          </div>
          <p className="text-xs text-slate-400 max-w-xs">
            GrodChat ve GrodXG AI sistem yönetim ayarlarına erişmek için yetkili şifrenizi girin.
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-5 p-3.5 rounded-2xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs flex items-center gap-2.5 animate-in fade-in duration-150">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Yönetici Şifresi
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                id="admin-password-input"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                placeholder="Geliştirme şifresini girin..."
                autoFocus
                className="w-full pl-10 pr-4 py-3 bg-slate-900/90 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all font-mono"
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5 px-1">
              Geçici geliştirme şifresi: <span className="font-mono text-slate-400">9472</span>
            </p>
          </div>

          <button
            type="submit"
            id="admin-login-submit-btn"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-blue-600/20 active:scale-[0.99] disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Doğrulanıyor...</span>
              </>
            ) : (
              <>
                <span>Panele Giriş Yap</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Back to App */}
        <div className="mt-6 pt-5 border-t border-slate-700/60 text-center">
          <button
            type="button"
            id="admin-back-to-app-btn"
            onClick={onBackToApp}
            className="text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            ← GrodChat Uygulamasına Geri Dön
          </button>
        </div>
      </div>
    </div>
  );
};
