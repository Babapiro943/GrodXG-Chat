import React, { useState, useEffect } from 'react';
import { BusinessApplication, BusinessApplicationStatus } from '../../types';
import {
  subscribeToAllBusinessApplications,
  approveBusinessApplication,
  rejectBusinessApplication,
} from '../../services/businessService';
import { AvatarDisplay } from '../common/AvatarDisplay';
import {
  Building2,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Filter,
  AlertCircle,
  Loader2,
  Calendar,
  Mail,
  User,
  ShieldCheck,
  RefreshCw,
  ExternalLink,
  MessageSquare,
  Tag,
} from 'lucide-react';

export const AdminBusinessApplicationsTab: React.FC = () => {
  const [applications, setApplications] = useState<BusinessApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BusinessApplicationStatus>('all');

  // Action processing state
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [actionSuccessMsg, setActionSuccessMsg] = useState<string | null>(null);
  const [actionErrorMsg, setActionErrorMsg] = useState<string | null>(null);

  // Reject modal state
  const [rejectingApp, setRejectingApp] = useState<BusinessApplication | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Subscribe to real-time applications
  useEffect(() => {
    setLoading(true);
    const unsubscribe = subscribeToAllBusinessApplications((apps) => {
      setApplications(apps);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Filter applications
  const filteredApplications = applications.filter((app) => {
    const matchesStatus = statusFilter === 'all' || app.status === statusFilter;
    if (!matchesStatus) return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();

    return (
      (app.businessName || '').toLowerCase().includes(q) ||
      (app.businessUsername || '').toLowerCase().includes(q) ||
      (app.currentUsername || '').toLowerCase().includes(q) ||
      (app.userEmail || '').toLowerCase().includes(q) ||
      (app.category || '').toLowerCase().includes(q)
    );
  });

  // Calculate statistics
  const stats = {
    total: applications.length,
    pending: applications.filter((a) => a.status === 'pending').length,
    approved: applications.filter((a) => a.status === 'approved').length,
    rejected: applications.filter((a) => a.status === 'rejected').length,
  };

  // Handle Approve
  const handleApprove = async (app: BusinessApplication) => {
    try {
      setProcessingId(app.id);
      setActionErrorMsg(null);
      setActionSuccessMsg(null);

      await approveBusinessApplication(app, 'Admin');
      setActionSuccessMsg(`"${app.businessName}" işletme hesabı başvurusu başarıyla onaylandı.`);
    } catch (err: any) {
      console.error('Approve error:', err);
      setActionErrorMsg(err.message || 'Başvuru onaylanırken hata oluştu.');
    } finally {
      setProcessingId(null);
    }
  };

  // Handle Reject Submit
  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingApp) return;

    try {
      setProcessingId(rejectingApp.id);
      setActionErrorMsg(null);
      setActionSuccessMsg(null);

      await rejectBusinessApplication(rejectingApp, rejectReason, 'Admin');
      setActionSuccessMsg(`"${rejectingApp.businessName}" başvurusu reddedildi.`);
      setRejectingApp(null);
      setRejectReason('');
    } catch (err: any) {
      console.error('Reject error:', err);
      setActionErrorMsg(err.message || 'Başvuru reddedilirken hata oluştu.');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div id="admin-business-applications-tab" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-6 h-6 text-emerald-500" />
            <span>İşletme Hesabı Başvuruları</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Kullanıcıların işletme hesabı başvurularını inceleyin, onaylayın veya reddedin.
          </p>
        </div>
      </div>

      {/* Action Alerts */}
      {actionSuccessMsg && (
        <div
          id="admin-action-success"
          className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center justify-between gap-2 animate-in fade-in"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>{actionSuccessMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionSuccessMsg(null)}
            className="text-emerald-700 dark:text-emerald-400 hover:opacity-75 cursor-pointer font-bold text-sm"
          >
            ×
          </button>
        </div>
      )}

      {actionErrorMsg && (
        <div
          id="admin-action-error"
          className="p-3 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 text-xs flex items-center justify-between gap-2 animate-in fade-in"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            <span>{actionErrorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionErrorMsg(null)}
            className="text-red-700 dark:text-red-400 hover:opacity-75 cursor-pointer font-bold text-sm"
          >
            ×
          </button>
        </div>
      )}

      {/* Summary Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            statusFilter === 'all'
              ? 'bg-blue-50/60 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700 shadow-2xs'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
            Toplam Başvuru
          </span>
          <span className="text-xl font-bold text-slate-900 dark:text-white mt-1 block">
            {stats.total}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('pending')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            statusFilter === 'pending'
              ? 'bg-amber-50/60 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 shadow-2xs'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 block">
              Bekleyen
            </span>
            {stats.pending > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
            )}
          </div>
          <span className="text-xl font-bold text-amber-700 dark:text-amber-400 mt-1 block">
            {stats.pending}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('approved')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            statusFilter === 'approved'
              ? 'bg-emerald-50/60 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 shadow-2xs'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 block">
            Onaylanan
          </span>
          <span className="text-xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 block">
            {stats.approved}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('rejected')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            statusFilter === 'rejected'
              ? 'bg-rose-50/60 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700 shadow-2xs'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 block">
            Reddedilen
          </span>
          <span className="text-xl font-bold text-rose-700 dark:text-rose-400 mt-1 block">
            {stats.rejected}
          </span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            id="admin-search-applications-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="İşletme adı, kullanıcı adı, e-posta veya kategori ara..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
          />
        </div>

        {/* Status Pill Filters */}
        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          {(
            [
              { key: 'all', label: 'Tümü' },
              { key: 'pending', label: 'Bekleyen' },
              { key: 'approved', label: 'Onaylanan' },
              { key: 'rejected', label: 'Reddedilen' },
            ] as const
          ).map((filterItem) => (
            <button
              key={filterItem.key}
              type="button"
              id={`filter-status-${filterItem.key}`}
              onClick={() => setStatusFilter(filterItem.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === filterItem.key
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {filterItem.label}
            </button>
          ))}
        </div>
      </div>

      {/* Applications List */}
      {loading ? (
        <div className="p-12 text-center flex flex-col items-center justify-center">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin mb-2" />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            İşletme başvuruları yükleniyor...
          </p>
        </div>
      ) : filteredApplications.length === 0 ? (
        <div
          id="admin-empty-applications-state"
          className="p-12 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center"
        >
          <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
            <Building2 className="w-7 h-7" />
          </div>
          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            {searchQuery || statusFilter !== 'all'
              ? 'Kriterlere uygun başvuru bulunamadı'
              : 'Henüz işletme hesabı başvurusu bulunmuyor'}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
            {searchQuery || statusFilter !== 'all'
              ? 'Farklı bir arama terimi veya filtre seçmeyi deneyebilirsiniz.'
              : 'Kullanıcılar Ayarlar > Hesap bölümünden işletme hesabı başvurusu yaptıklarında burada listelenecektir.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredApplications.map((app) => {
            const isProcessing = processingId === app.id;
            const formattedDate = new Date(app.createdAt).toLocaleDateString('tr-TR', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={app.id}
                id={`business-app-card-${app.id}`}
                className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between gap-4 transition-all hover:border-slate-300 dark:hover:border-slate-700"
              >
                {/* Card Top: Status & Date */}
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-3">
                  <div className="flex items-center gap-2">
                    {app.status === 'pending' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                        <Clock className="w-3 h-3" />
                        <span>Beklemede</span>
                      </span>
                    )}
                    {app.status === 'approved' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Onaylandı</span>
                      </span>
                    )}
                    {app.status === 'rejected' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20">
                        <XCircle className="w-3 h-3" />
                        <span>Reddedildi</span>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                      <Tag className="w-3 h-3" />
                      <span>{app.category}</span>
                    </span>
                  </div>

                  <span className="text-[10px] text-slate-400 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    <span>{formattedDate}</span>
                  </span>
                </div>

                {/* Card Middle: Profile Details */}
                <div className="flex items-start gap-3.5">
                  <div className="shrink-0">
                    <AvatarDisplay
                      photoURL={app.photoURL}
                      username={app.businessUsername || app.currentUsername}
                      size="lg"
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                        {app.businessName}
                      </h3>
                      <span className="text-xs font-mono text-blue-600 dark:text-blue-400 font-semibold truncate">
                        @{app.businessUsername}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <User className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>Başvuran:</span>
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          @{app.currentUsername}
                        </span>
                        {app.userEmail && (
                          <>
                            <span className="text-slate-300 dark:text-slate-600">•</span>
                            <span className="truncate">{app.userEmail}</span>
                          </>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 truncate">
                        UID: {app.userId}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Description Box */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                    İşletme Açıklaması:
                  </span>
                  <p className="whitespace-pre-wrap">{app.description}</p>
                </div>

                {/* Rejection Note if Rejected */}
                {app.status === 'rejected' && app.rejectionReason && (
                  <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-700 dark:text-rose-300">
                    <span className="font-bold block text-[10px] mb-0.5">Red Gerekçesi:</span>
                    <p>{app.rejectionReason}</p>
                  </div>
                )}

                {/* Card Actions */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-end gap-2">
                  {app.status === 'pending' ? (
                    <>
                      <button
                        type="button"
                        id={`reject-app-btn-${app.id}`}
                        disabled={isProcessing}
                        onClick={() => {
                          setRejectingApp(app);
                          setRejectReason('');
                        }}
                        className="px-3.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reddet</span>
                      </button>

                      <button
                        type="button"
                        id={`approve-app-btn-${app.id}`}
                        disabled={isProcessing}
                        onClick={() => handleApprove(app)}
                        className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-1.5 active:scale-[0.99]"
                      >
                        {isProcessing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>Onayla</span>
                      </button>
                    </>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400">
                        {app.status === 'approved' ? 'Onaylandı' : 'Reddedildi'}
                        {app.reviewedAt && ` • ${new Date(app.reviewedAt).toLocaleDateString('tr-TR')}`}
                      </span>
                      <button
                        type="button"
                        id={`re-evaluate-btn-${app.id}`}
                        disabled={isProcessing}
                        onClick={() =>
                          app.status === 'approved'
                            ? setRejectingApp(app)
                            : handleApprove(app)
                        }
                        className="px-2.5 py-1 rounded-lg text-[10px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      >
                        {app.status === 'approved' ? 'Tekrar Değerlendir (Red)' : 'Yeniden Onayla'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reject Modal */}
      {rejectingApp && (
        <div
          id="admin-reject-modal-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs transition-opacity animate-in fade-in"
          onClick={() => setRejectingApp(null)}
        >
          <div
            id="admin-reject-modal-card"
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/50 flex items-center justify-center border border-rose-200 dark:border-rose-800/60">
                <XCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Başvuruyu Reddet
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {rejectingApp.businessName} (@{rejectingApp.businessUsername})
                </p>
              </div>
            </div>

            <form onSubmit={handleConfirmReject} className="space-y-3">
              <div>
                <label
                  htmlFor="reject-reason-input"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1"
                >
                  Reddetme Gerekçesi (İsteğe Bağlı):
                </label>
                <textarea
                  id="reject-reason-input"
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Örn: Bilgiler yetersiz, işletme adı uygunsuz..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  id="cancel-reject-modal-btn"
                  onClick={() => setRejectingApp(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  id="confirm-reject-modal-btn"
                  disabled={Boolean(processingId)}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                >
                  {processingId ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  <span>Başvuruyu Reddet</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
