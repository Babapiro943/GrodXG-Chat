import React, { useState, useEffect } from 'react';
import { UserProfile } from '../../types';
import { useAuth } from '../../context/AuthContext';
import {
  subscribeToAllUsersForAdmin,
  adminUpdateAccountType,
  adminUpdateVerifiedStatus,
  adminUpdateBanStatus,
  adminUpdateMuteStatus,
  adminDeleteUser,
  isUserBanned,
  isUserMuted,
  getMuteRemainingText,
} from '../../services/adminUserService';
import { AvatarDisplay } from '../common/AvatarDisplay';
import { VerifiedBadge } from '../common/VerifiedBadge';
import {
  Users,
  Building2,
  ShieldCheck,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  UserX,
  X,
  User,
  ShieldAlert,
  VolumeX,
  Volume2,
  Trash2,
  Eye,
  Clock,
  Ban,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';

export const AdminAccountManagementTab: React.FC = () => {
  const { user: currentAuthUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Filter tab
  const [filterTab, setFilterTab] = useState<'all' | 'banned' | 'muted' | 'business' | 'verified'>('all');

  // Action status messages
  const [actionProcessingUid, setActionProcessingUid] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modals state
  const [viewProfileUser, setViewProfileUser] = useState<UserProfile | null>(null);
  const [banModalUser, setBanModalUser] = useState<UserProfile | null>(null);
  const [muteModalUser, setMuteModalUser] = useState<UserProfile | null>(null);
  const [selectedMuteDuration, setSelectedMuteDuration] = useState<'10m' | '1h' | '24h'>('10m');
  const [deleteModalUser, setDeleteModalUser] = useState<{ user: UserProfile; stage: 1 | 2 } | null>(null);
  const [businessOrVerifiedModal, setBusinessOrVerifiedModal] = useState<{
    user: UserProfile;
    type: 'make_business' | 'remove_business' | 'give_verified' | 'remove_verified';
  } | null>(null);

  // Real-time user subscription
  useEffect(() => {
    setLoading(true);
    const unsubscribe = subscribeToAllUsersForAdmin((allUsers) => {
      setUsers(allUsers);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Compute statistics
  const stats = {
    totalUsers: users.length,
    bannedCount: users.filter((u) => isUserBanned(u)).length,
    mutedCount: users.filter((u) => isUserMuted(u)).length,
    businessCount: users.filter((u) => u.accountType === 'business').length,
    verifiedCount: users.filter((u) => u.isVerified).length,
  };

  // Filter users by search query and active filter tab
  const filteredUsers = users.filter((u) => {
    // Search query filter (Username or UID or Email or Business name)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchesName = (u.username || '').toLowerCase().includes(q);
      const matchesUid = (u.uid || '').toLowerCase().includes(q);
      const matchesEmail = (u.email || '').toLowerCase().includes(q);
      const matchesBusinessName = (u.businessName || '').toLowerCase().includes(q);
      if (!matchesName && !matchesUid && !matchesEmail && !matchesBusinessName) {
        return false;
      }
    }

    if (filterTab === 'banned') return isUserBanned(u);
    if (filterTab === 'muted') return isUserMuted(u);
    if (filterTab === 'business') return u.accountType === 'business';
    if (filterTab === 'verified') return Boolean(u.isVerified);

    return true;
  });

  // Action Handlers
  const handleConfirmBanToggle = async () => {
    if (!banModalUser) return;
    const target = banModalUser;
    const currentlyBanned = isUserBanned(target);
    const nextBanned = !currentlyBanned;

    try {
      setActionProcessingUid(target.uid);
      setSuccessMsg(null);
      setErrorMsg(null);

      await adminUpdateBanStatus(target.uid, nextBanned);

      if (nextBanned) {
        setSuccessMsg(`@${target.username} kullanıcısı banlandı ve hesabı erişime kapatıldı.`);
      } else {
        setSuccessMsg(`@${target.username} kullanıcısının banı kaldırıldı ve hesabı tekrar aktif edildi.`);
      }

      setBanModalUser(null);
      if (viewProfileUser?.uid === target.uid) {
        setViewProfileUser((prev) => prev ? { ...prev, banned: nextBanned, isBanned: nextBanned } : null);
      }
    } catch (err: any) {
      console.error('Ban toggle error:', err);
      setErrorMsg(err.message || 'Ban işlemi sırasında bir hata oluştu.');
    } finally {
      setActionProcessingUid(null);
    }
  };

  const handleConfirmMuteToggle = async () => {
    if (!muteModalUser) return;
    const target = muteModalUser;
    const currentlyMuted = isUserMuted(target);

    try {
      setActionProcessingUid(target.uid);
      setSuccessMsg(null);
      setErrorMsg(null);

      if (currentlyMuted) {
        await adminUpdateMuteStatus(target.uid, null);
        setSuccessMsg(`@${target.username} kullanıcısının susturması kaldırıldı.`);
      } else {
        let durationMs = 10 * 60 * 1000; // 10 mins
        if (selectedMuteDuration === '1h') durationMs = 60 * 60 * 1000;
        if (selectedMuteDuration === '24h') durationMs = 24 * 60 * 60 * 1000;

        const mutedUntilIso = new Date(Date.now() + durationMs).toISOString();
        await adminUpdateMuteStatus(target.uid, mutedUntilIso);

        const textDuration = selectedMuteDuration === '10m' ? '10 dakika' : selectedMuteDuration === '1h' ? '1 saat' : '24 saat';
        setSuccessMsg(`@${target.username} kullanıcısı ${textDuration} boyunca susturuldu.`);
      }

      setMuteModalUser(null);
    } catch (err: any) {
      console.error('Mute toggle error:', err);
      setErrorMsg(err.message || 'Susturma işlemi sırasında bir hata oluştu.');
    } finally {
      setActionProcessingUid(null);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteModalUser) return;
    const { user: target } = deleteModalUser;

    try {
      setActionProcessingUid(target.uid);
      setSuccessMsg(null);
      setErrorMsg(null);

      await adminDeleteUser(target.uid, target.usernameLower || target.username);

      setSuccessMsg(`@${target.username} kullanıcısı sistemden başarıyla silindi.`);
      setDeleteModalUser(null);
      if (viewProfileUser?.uid === target.uid) {
        setViewProfileUser(null);
      }
    } catch (err: any) {
      console.error('Delete user error:', err);
      setErrorMsg(err.message || 'Kullanıcı silinirken bir hata oluştu.');
    } finally {
      setActionProcessingUid(null);
    }
  };

  const handleConfirmBusinessOrVerified = async () => {
    if (!businessOrVerifiedModal) return;
    const { user: target, type } = businessOrVerifiedModal;

    try {
      setActionProcessingUid(target.uid);
      setSuccessMsg(null);
      setErrorMsg(null);

      if (type === 'make_business') {
        await adminUpdateAccountType(target.uid, 'business');
        setSuccessMsg(`@${target.username} kullanıcısı İşletme Hesabına dönüştürüldü.`);
      } else if (type === 'remove_business') {
        await adminUpdateAccountType(target.uid, 'personal');
        setSuccessMsg(`@${target.username} kullanıcısının işletme hesabı yetkisi kaldırıldı.`);
      } else if (type === 'give_verified') {
        await adminUpdateVerifiedStatus(target.uid, true);
        setSuccessMsg(`@${target.username} kullanıcısına Verified rozeti verildi.`);
      } else if (type === 'remove_verified') {
        await adminUpdateVerifiedStatus(target.uid, false);
        setSuccessMsg(`@${target.username} kullanıcısının Verified rozeti kaldırıldı.`);
      }

      setBusinessOrVerifiedModal(null);
    } catch (err: any) {
      console.error('Business/Verified update error:', err);
      setErrorMsg(err.message || 'Güncelleme sırasında hata oluştu.');
    } finally {
      setActionProcessingUid(null);
    }
  };

  return (
    <div id="admin-account-management-tab" className="space-y-6">
      {/* Page Title & Overview */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-blue-500" />
            <span>Kullanıcı Yönetimi</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Gerçek Firebase kullanıcılarını inceleyin, banlayın, susturun, silin veya yetkilerini düzenleyin.
          </p>
        </div>
      </div>

      {/* Action Alerts */}
      {successMsg && (
        <div
          id="admin-user-success-alert"
          className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center justify-between gap-2 animate-in fade-in"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4.5 h-4.5 text-emerald-500 shrink-0" />
            <span className="font-medium">{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-emerald-700 dark:text-emerald-400 hover:opacity-75 cursor-pointer font-bold text-sm p-1"
          >
            ×
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          id="admin-user-error-alert"
          className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-2 animate-in fade-in"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4.5 h-4.5 text-rose-500 shrink-0" />
            <span className="font-medium">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-700 dark:text-rose-400 hover:opacity-75 cursor-pointer font-bold text-sm p-1"
          >
            ×
          </button>
        </div>
      )}

      {/* Filter Tabs / Statistics Bar */}
      <div className="flex flex-wrap items-center gap-2 bg-slate-100 dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800">
        {[
          { key: 'all', label: 'Tüm Kullanıcılar', count: stats.totalUsers, icon: Users, color: 'text-slate-500' },
          { key: 'banned', label: 'Banlananlar', count: stats.bannedCount, icon: Ban, color: 'text-rose-500' },
          { key: 'muted', label: 'Susturulanlar', count: stats.mutedCount, icon: VolumeX, color: 'text-amber-500' },
          { key: 'business', label: 'İşletmeler', count: stats.businessCount, icon: Building2, color: 'text-blue-500' },
          { key: 'verified', label: 'Verified', count: stats.verifiedCount, icon: ShieldCheck, color: 'text-emerald-500' },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = filterTab === tab.key;

          return (
            <button
              key={tab.key}
              type="button"
              id={`filter-tab-${tab.key}`}
              onClick={() => setFilterTab(tab.key as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                isActive
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 ${tab.color}`} />
              <span>{tab.label}</span>
              <span className="px-2 py-0.5 text-[10px] font-extrabold rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search Input Bar */}
      <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            id="admin-user-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Kullanıcı adı (@username), Kullanıcı ID (UID) veya E-posta ile gerçek zamanlı ara..."
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-mono"
          />
        </div>
      </div>

      {/* Users Grid */}
      {loading ? (
        <div className="p-12 text-center flex flex-col items-center justify-center">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin mb-2" />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Gerçek Firebase kullanıcı verileri getiriliyor...
          </p>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div
          id="admin-empty-users-state"
          className="p-12 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center space-y-3"
        >
          <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
            <Users className="w-7 h-7" />
          </div>
          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            Kullanıcı bulunamadı
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
            {searchQuery
              ? `"${searchQuery}" aramasıyla eşleşen gerçek kullanıcı kaydı bulunamadı.`
              : 'Seçilen filtrede kayıtlı kullanıcı bulunmuyor.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredUsers.map((u) => {
            const isProcessing = actionProcessingUid === u.uid;
            const isSelf = currentAuthUser?.uid === u.uid;
            const banned = isUserBanned(u);
            const muted = isUserMuted(u);
            const isBusiness = u.accountType === 'business';
            const isVerified = Boolean(u.isVerified);

            return (
              <div
                key={u.uid}
                id={`admin-user-card-${u.uid}`}
                className={`bg-white dark:bg-slate-900 border rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3 transition-all ${
                  banned
                    ? 'border-rose-500/40 bg-rose-500/5'
                    : muted
                    ? 'border-amber-500/40 bg-amber-500/5'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {/* Header Info */}
                <div className="flex items-start gap-3">
                  <AvatarDisplay photoURL={u.photoURL} username={u.username} size="md" />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                        @{u.username}
                      </span>
                      {isVerified && (
                        <VerifiedBadge isVerified accountName={u.username} size="xs" />
                      )}
                      {isSelf && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-500 border border-blue-500/20">
                          Siz
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {isBusiness && u.businessName ? u.businessName : u.email || 'E-posta tanımlanmamış'}
                    </p>

                    <p className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                      UID: {u.uid}
                    </p>
                  </div>
                </div>

                {/* Status Badges Row */}
                <div className="flex items-center justify-between gap-1 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[11px] flex-wrap">
                  {/* Ban Status */}
                  {banned ? (
                    <span className="px-2 py-0.5 rounded-full font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center gap-1">
                      <Ban className="w-3 h-3" />
                      <span>BANLI</span>
                    </span>
                  ) : muted ? (
                    <span className="px-2 py-0.5 rounded-full font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center gap-1">
                      <VolumeX className="w-3 h-3" />
                      <span>Susturuldu ({getMuteRemainingText(u.mutedUntil)})</span>
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Aktif</span>
                    </span>
                  )}

                  {/* Account type badge */}
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold ${
                      isBusiness
                        ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {isBusiness ? 'İşletme' : 'Normal'}
                  </span>
                </div>

                {/* Main Action Buttons Grid */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    {/* View Profile */}
                    <button
                      type="button"
                      id={`btn-view-profile-${u.uid}`}
                      onClick={() => setViewProfileUser(u)}
                      className="py-1.5 px-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>İncele</span>
                    </button>

                    {/* Ban / Unban */}
                    <button
                      type="button"
                      id={`btn-ban-user-${u.uid}`}
                      disabled={isProcessing || isSelf}
                      title={isSelf ? 'Kendi hesabınızı banlayamazsınız' : ''}
                      onClick={() => setBanModalUser(u)}
                      className={`py-1.5 px-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 ${
                        banned
                          ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20'
                          : 'bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>{banned ? 'Banı Kaldır' : 'Banla'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {/* Mute / Unmute */}
                    <button
                      type="button"
                      id={`btn-mute-user-${u.uid}`}
                      disabled={isProcessing || isSelf}
                      title={isSelf ? 'Kendi hesabınızı susturamazsınız' : ''}
                      onClick={() => {
                        setSelectedMuteDuration('10m');
                        setMuteModalUser(u);
                      }}
                      className={`py-1.5 px-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 ${
                        muted
                          ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20'
                          : 'bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20'
                      }`}
                    >
                      {muted ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                      <span>{muted ? 'Susturma Kaldır' : 'Sustur'}</span>
                    </button>

                    {/* Delete User */}
                    <button
                      type="button"
                      id={`btn-delete-user-${u.uid}`}
                      disabled={isProcessing || isSelf}
                      title={isSelf ? 'Kendi hesabınızı silemezsiniz' : ''}
                      onClick={() => setDeleteModalUser({ user: u, stage: 1 })}
                      className="py-1.5 px-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 shadow-2xs"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Sil</span>
                    </button>
                  </div>

                  {/* Business & Verified quick buttons */}
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      type="button"
                      id={`btn-business-toggle-${u.uid}`}
                      disabled={isProcessing}
                      onClick={() =>
                        setBusinessOrVerifiedModal({
                          user: u,
                          type: isBusiness ? 'remove_business' : 'make_business',
                        })
                      }
                      className="py-1 px-2 rounded-lg bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 text-slate-600 dark:text-slate-400 text-[11px] font-medium transition-colors flex items-center justify-center gap-1 cursor-pointer truncate"
                    >
                      <Building2 className="w-3 h-3 text-blue-500 shrink-0" />
                      <span>{isBusiness ? 'Normal Yap' : 'İşletme Yap'}</span>
                    </button>

                    <button
                      type="button"
                      id={`btn-verified-toggle-${u.uid}`}
                      disabled={isProcessing}
                      onClick={() =>
                        setBusinessOrVerifiedModal({
                          user: u,
                          type: isVerified ? 'remove_verified' : 'give_verified',
                        })
                      }
                      className="py-1 px-2 rounded-lg bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 text-slate-600 dark:text-slate-400 text-[11px] font-medium transition-colors flex items-center justify-center gap-1 cursor-pointer truncate"
                    >
                      <ShieldCheck className="w-3 h-3 text-emerald-500 shrink-0" />
                      <span>{isVerified ? 'Verified Kaldır' : 'Verified Ver'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: VIEW PROFILE MODAL */}
      {viewProfileUser && (
        <div
          id="admin-profile-inspect-modal-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in"
          onClick={() => setViewProfileUser(null)}
        >
          <div
            id="admin-profile-inspect-modal-card"
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-5 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              id="close-profile-inspect-modal"
              onClick={() => setViewProfileUser(null)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-full cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Profile Header */}
            <div className="flex items-center gap-4">
              <AvatarDisplay photoURL={viewProfileUser.photoURL} username={viewProfileUser.username} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="font-bold text-base text-slate-900 dark:text-white truncate">
                    @{viewProfileUser.username}
                  </h3>
                  {viewProfileUser.isVerified && (
                    <VerifiedBadge isVerified accountName={viewProfileUser.username} size="sm" />
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {viewProfileUser.email || 'E-posta belirtilmemiş'}
                </p>
                <p className="text-[11px] font-mono text-slate-400 mt-1">
                  UID: {viewProfileUser.uid}
                </p>
              </div>
            </div>

            {/* Details List */}
            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700/60 text-xs space-y-2.5">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200 dark:border-slate-700/50">
                <span className="text-slate-500">Hesap Türü:</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {viewProfileUser.accountType === 'business' ? 'İşletme Hesabı' : 'Normal Bireysel Hesap'}
                </span>
              </div>

              {viewProfileUser.businessName && (
                <div className="flex justify-between items-center pb-2 border-b border-slate-200 dark:border-slate-700/50">
                  <span className="text-slate-500">İşletme Adı:</span>
                  <span className="font-semibold text-blue-500">{viewProfileUser.businessName}</span>
                </div>
              )}

              <div className="flex justify-between items-center pb-2 border-b border-slate-200 dark:border-slate-700/50">
                <span className="text-slate-500">Hesap Durumu:</span>
                {isUserBanned(viewProfileUser) ? (
                  <span className="font-bold text-rose-500">🚫 Banlı (Erişime Kapalı)</span>
                ) : isUserMuted(viewProfileUser) ? (
                  <span className="font-bold text-amber-500">🔇 Susturulmuş ({getMuteRemainingText(viewProfileUser.mutedUntil)})</span>
                ) : (
                  <span className="font-bold text-emerald-500">🟢 Aktif / Normal</span>
                )}
              </div>

              <div className="flex justify-between items-center pb-2 border-b border-slate-200 dark:border-slate-700/50">
                <span className="text-slate-500">Çevrimiçi Durumu:</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {viewProfileUser.isOnline ? '🟢 Çevrimiçi' : 'Çevrimdışı'}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-500">Kayıt Tarihi:</span>
                <span className="font-mono text-slate-700 dark:text-slate-300">
                  {viewProfileUser.createdAt ? new Date(viewProfileUser.createdAt).toLocaleDateString('tr-TR') : 'Bilinmiyor'}
                </span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setViewProfileUser(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: BAN CONFIRMATION MODAL */}
      {banModalUser && (
        <div
          id="admin-ban-modal-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in"
          onClick={() => setBanModalUser(null)}
        >
          <div
            id="admin-ban-modal-card"
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
                isUserBanned(banModalUser)
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-500 border-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/50 text-rose-500 border-rose-200'
              }`}>
                <Ban className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  {isUserBanned(banModalUser) ? 'Banı Kaldırma Onayı' : 'Kullanıcıyı Banlama Onayı'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">@{banModalUser.username}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {isUserBanned(banModalUser) ? (
                <>
                  <strong className="text-slate-900 dark:text-white">@{banModalUser.username}</strong> kullanıcısının banını kaldırmak istediğinize emin misiniz? Kullanıcı uygulamaya tekrar giriş yapabilecektir.
                </>
              ) : (
                <>
                  <strong className="text-slate-900 dark:text-white">@{banModalUser.username}</strong> kullanıcısını banlamak istediğinize emin misiniz? Kullanıcının mevcut oturumu dondurulacak ve sohbet erişimi engellenecektir.
                </>
              )}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                id="modal-ban-cancel-btn"
                onClick={() => setBanModalUser(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                İptal
              </button>

              <button
                type="button"
                id="modal-ban-confirm-btn"
                disabled={Boolean(actionProcessingUid)}
                onClick={handleConfirmBanToggle}
                className={`px-4 py-2 rounded-xl text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-1.5 ${
                  isUserBanned(banModalUser) ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {actionProcessingUid ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>{isUserBanned(banModalUser) ? 'Banı Kaldır' : 'Kullanıcıyı Banla'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: MUTE CONFIRMATION MODAL */}
      {muteModalUser && (
        <div
          id="admin-mute-modal-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in"
          onClick={() => setMuteModalUser(null)}
        >
          <div
            id="admin-mute-modal-card"
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-500 border border-amber-200 flex items-center justify-center shrink-0">
                <VolumeX className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  {isUserMuted(muteModalUser) ? 'Susturmayı Kaldırma Onayı' : 'Kullanıcıyı Susturma'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">@{muteModalUser.username}</p>
              </div>
            </div>

            {isUserMuted(muteModalUser) ? (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong className="text-slate-900 dark:text-white">@{muteModalUser.username}</strong> kullanıcısının susturmasını kaldırmak istediğinize emin misiniz? Kullanıcı tekrar sohbet mesajı gönderebilecektir.
              </p>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Lütfen <strong className="text-slate-900 dark:text-white">@{muteModalUser.username}</strong> için geçici susturma süresini seçin:
                </p>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: '10m', label: '10 Dakika' },
                    { key: '1h', label: '1 Saat' },
                    { key: '24h', label: '24 Saat' },
                  ].map((dur) => (
                    <button
                      key={dur.key}
                      type="button"
                      id={`mute-duration-btn-${dur.key}`}
                      onClick={() => setSelectedMuteDuration(dur.key as any)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        selectedMuteDuration === dur.key
                          ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400'
                      }`}
                    >
                      {dur.label}
                    </button>
                  ))}
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                  * Kullanıcı bu süre boyunca sohbetlerde mesaj gönderemeyecektir.
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                id="modal-mute-cancel-btn"
                onClick={() => setMuteModalUser(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                İptal
              </button>

              <button
                type="button"
                id="modal-mute-confirm-btn"
                disabled={Boolean(actionProcessingUid)}
                onClick={handleConfirmMuteToggle}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-1.5"
              >
                {actionProcessingUid ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>{isUserMuted(muteModalUser) ? 'Susturmayı Kaldır' : 'Susturmayı Uygula'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: TWO-STAGE DELETE CONFIRMATION MODAL */}
      {deleteModalUser && (
        <div
          id="admin-delete-modal-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in"
          onClick={() => setDeleteModalUser(null)}
        >
          <div
            id="admin-delete-modal-card"
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-3xl p-6 space-y-4 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/80 text-rose-500 border border-rose-200 dark:border-rose-800 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-500" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-rose-600 dark:text-rose-400">
                  {deleteModalUser.stage === 1 ? 'Kullanıcıyı Sil' : 'Kritik Onay: Kullanıcıyı Sil'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">@{deleteModalUser.user.username}</p>
              </div>
            </div>

            {deleteModalUser.stage === 1 ? (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong className="text-slate-900 dark:text-white">@{deleteModalUser.user.username}</strong> hesabını sistemden silmek istiyor musunuz?
              </p>
            ) : (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl space-y-1 text-xs text-rose-600 dark:text-rose-300">
                <span className="font-bold block">🚨 Kesin Onay Gerekli!</span>
                <p>
                  Bu kullanıcıyı silmek istediğinize kesinlikle emin misiniz? Bu işlem hesabı kalıcı olarak kaldırır ve geri alınamayabilir.
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                id="modal-delete-cancel-btn"
                onClick={() => setDeleteModalUser(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                İptal
              </button>

              {deleteModalUser.stage === 1 ? (
                <button
                  type="button"
                  id="modal-delete-stage1-next-btn"
                  onClick={() => setDeleteModalUser({ ...deleteModalUser, stage: 2 })}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
                >
                  Devam Et →
                </button>
              ) : (
                <button
                  type="button"
                  id="modal-delete-stage2-confirm-btn"
                  disabled={Boolean(actionProcessingUid)}
                  onClick={handleConfirmDeleteUser}
                  className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                >
                  {actionProcessingUid ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>Kullanıcıyı Kesin Olarak Sil</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: BUSINESS OR VERIFIED CONFIRMATION MODAL */}
      {businessOrVerifiedModal && (
        <div
          id="admin-business-verified-modal-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in"
          onClick={() => setBusinessOrVerifiedModal(null)}
        >
          <div
            id="admin-business-verified-modal-card"
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-500 border border-blue-200 flex items-center justify-center shrink-0">
                {businessOrVerifiedModal.type.includes('business') ? <Building2 className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  {businessOrVerifiedModal.type === 'make_business' && 'İşletme Hesabı Onayı'}
                  {businessOrVerifiedModal.type === 'remove_business' && 'İşletme Hesabını Kaldırma'}
                  {businessOrVerifiedModal.type === 'give_verified' && 'Verified Rozeti Verme'}
                  {businessOrVerifiedModal.type === 'remove_verified' && 'Verified Rozetini Kaldırma'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">@{businessOrVerifiedModal.user.username}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {businessOrVerifiedModal.type === 'make_business' && (
                <>
                  <strong className="text-slate-900 dark:text-white">@{businessOrVerifiedModal.user.username}</strong> hesabı İşletme Hesabına dönüştürülecektir.
                </>
              )}
              {businessOrVerifiedModal.type === 'remove_business' && (
                <>
                  <strong className="text-slate-900 dark:text-white">@{businessOrVerifiedModal.user.username}</strong> hesabının işletme yetkisi kaldırılacaktır.
                </>
              )}
              {businessOrVerifiedModal.type === 'give_verified' && (
                <>
                  <strong className="text-slate-900 dark:text-white">@{businessOrVerifiedModal.user.username}</strong> hesabına GrodXG Verified rozeti verilecektir.
                </>
              )}
              {businessOrVerifiedModal.type === 'remove_verified' && (
                <>
                  <strong className="text-slate-900 dark:text-white">@{businessOrVerifiedModal.user.username}</strong> hesabının Verified rozeti kaldırılacaktır.
                </>
              )}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                id="modal-biz-cancel-btn"
                onClick={() => setBusinessOrVerifiedModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                İptal
              </button>

              <button
                type="button"
                id="modal-biz-confirm-btn"
                disabled={Boolean(actionProcessingUid)}
                onClick={handleConfirmBusinessOrVerified}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-1.5"
              >
                {actionProcessingUid ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>Onayla</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
