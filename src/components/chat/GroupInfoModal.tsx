import React, { useState } from 'react';
import { Conversation, UserProfile } from '../../types';
import {
  updateGroupDetails,
  addGroupMembers,
  removeGroupMember,
  leaveGroup,
  transferGroupOwnership,
} from '../../services/chatService';
import { AvatarDisplay } from '../common/AvatarDisplay';
import { VerifiedBadge } from '../common/VerifiedBadge';
import { uploadImageToImgBB, validateImageFile } from '../../services/uploadService';
import {
  X,
  Users,
  Crown,
  UserPlus,
  UserMinus,
  Edit2,
  Check,
  Camera,
  Loader2,
  AlertCircle,
  LogOut,
  Search,
} from 'lucide-react';

interface GroupInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  conversation: Conversation;
  currentUserId: string;
  registeredUsers: UserProfile[];
  onGroupUpdated?: () => void;
  onLeaveGroup?: () => void;
}

export const GroupInfoModal: React.FC<GroupInfoModalProps> = ({
  isOpen,
  onClose,
  conversation,
  currentUserId,
  registeredUsers,
  onGroupUpdated,
  onLeaveGroup,
}) => {
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState(conversation.groupName || '');
  const [savingName, setSavingName] = useState(false);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [selectedUsersToAdd, setSelectedUsersToAdd] = useState<string[]>([]);
  const [addSearchQuery, setAddSearchQuery] = useState('');
  const [addingMembers, setAddingMembers] = useState(false);

  const [transferTarget, setTransferTarget] = useState<{ uid: string; name: string } | null>(null);
  const [showTransferSubModal, setShowTransferSubModal] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<{ uid: string; name: string } | null>(null);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

  const [actionError, setActionError] = useState<string | null>(null);
  const [loadingActionId, setLoadingActionId] = useState<string | null>(null);

  if (!isOpen) return null;

  const isOwner = conversation.groupOwnerId === currentUserId;
  const members = conversation.participants || [];

  // Registered users NOT in this group
  const nonMemberUsers = registeredUsers.filter(
    (u) =>
      !members.includes(u.uid) &&
      !u.isAI &&
      u.username !== 'GrodXG_AI' &&
      u.username !== 'GrodXG AI'
  );

  const filteredNonMembers = nonMemberUsers.filter((u) => {
    const q = addSearchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      u.username.toLowerCase().includes(q) ||
      (u.displayName && u.displayName.toLowerCase().includes(q))
    );
  });

  // Handle Save Group Name
  const handleSaveName = async () => {
    const clean = editedName.trim();
    if (!clean) return;
    setSavingName(true);
    setActionError(null);
    try {
      await updateGroupDetails(conversation.id, currentUserId, { groupName: clean });
      setIsEditingName(false);
      onGroupUpdated?.();
    } catch (err: any) {
      console.error('Save group name error:', err);
      setActionError(err.message || 'İşlem gerçekleştirilemedi. Lütfen tekrar deneyin.');
    } finally {
      setSavingName(false);
    }
  };

  // Handle Group Photo Upload
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setActionError(null);
    const validation = validateImageFile(file);
    if (!validation.valid) {
      setActionError(validation.error || 'Geçersiz görsel.');
      return;
    }

    setUploadingPhoto(true);
    try {
      const res = await uploadImageToImgBB(file);
      if (res.url) {
        await updateGroupDetails(conversation.id, currentUserId, { groupPhotoURL: res.url });
        onGroupUpdated?.();
      } else {
        setActionError('Görsel yüklenemedi.');
      }
    } catch (err: any) {
      console.error('Group photo upload error:', err);
      setActionError(err.message || 'İşlem gerçekleştirilemedi. Lütfen tekrar deneyin.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Handle Add Selected Members
  const handleAddMembersSubmit = async () => {
    if (selectedUsersToAdd.length === 0 || loadingActionId) return;
    setAddingMembers(true);
    setLoadingActionId('add_members');
    setActionError(null);
    try {
      const usersToAdd = registeredUsers.filter((u) => selectedUsersToAdd.includes(u.uid));
      await addGroupMembers(conversation.id, currentUserId, usersToAdd);
      setSelectedUsersToAdd([]);
      setShowAddMemberModal(false);
      onGroupUpdated?.();
    } catch (err: any) {
      console.error('Add group members error:', err);
      setActionError(err.message || 'İşlem gerçekleştirilemedi. Lütfen tekrar deneyin.');
    } finally {
      setAddingMembers(false);
      setLoadingActionId(null);
    }
  };

  // Open Remove Member Confirmation Modal
  const handleOpenRemoveModal = (targetUid: string, targetName: string) => {
    if (loadingActionId) return;
    setRemoveTarget({ uid: targetUid, name: targetName });
  };

  // Confirm Remove Member Execution
  const handleConfirmRemove = async () => {
    if (!removeTarget || loadingActionId) return;
    const targetUid = removeTarget.uid;
    setLoadingActionId(`remove_${targetUid}`);
    setActionError(null);
    try {
      await removeGroupMember(conversation.id, currentUserId, targetUid);
      setRemoveTarget(null);
      onGroupUpdated?.();
    } catch (err: any) {
      console.error('Remove member error:', err);
      setActionError(err.message || 'Üye çıkarılamadı. Lütfen tekrar deneyin.');
    } finally {
      setLoadingActionId(null);
    }
  };

  // Open Transfer Confirmation Modal
  const handleOpenTransferModal = (targetUid: string, targetName: string) => {
    if (loadingActionId) return;
    setTransferTarget({ uid: targetUid, name: targetName });
  };

  // Confirm Transfer Ownership Execution
  const handleConfirmTransfer = async () => {
    if (!transferTarget || loadingActionId) return;
    const targetUid = transferTarget.uid;
    setLoadingActionId(`transfer_${targetUid}`);
    setActionError(null);
    try {
      await transferGroupOwnership(conversation.id, currentUserId, targetUid);
      setTransferTarget(null);
      setShowTransferSubModal(false);
      onGroupUpdated?.();
    } catch (err: any) {
      console.error('Transfer ownership error:', err);
      setActionError(err.message || 'Kuruculuk devredilemedi. Lütfen tekrar deneyin.');
    } finally {
      setLoadingActionId(null);
    }
  };

  // Handle Leave Group Request (Opens Modal)
  const handleLeaveGroupRequest = () => {
    if (loadingActionId) return;
    setActionError(null);

    if (isOwner && members.length > 1) {
      setActionError('Grup kurucusu gruptan ayrılamaz. Lütfen gruptan ayrılmadan önce kuruculuğu başka bir üyeye devredin.');
      return;
    }

    setShowLeaveConfirm(true);
  };

  // Confirm Leave Group Execution
  const handleConfirmLeaveGroup = async () => {
    if (loadingActionId) return;
    setLoadingActionId('leave');
    try {
      await leaveGroup(conversation.id, currentUserId);
      setShowLeaveConfirm(false);
      onLeaveGroup?.();
      onClose();
    } catch (err: any) {
      console.error('Leave group error:', err);
      setActionError(err.message || 'Gruptan ayrılma işlemi başarısız. Lütfen tekrar deneyin.');
    } finally {
      setLoadingActionId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Grup Bilgileri</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{members.length} Üye</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {actionError && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-xl flex items-center gap-2 text-xs text-red-600 dark:text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {/* Group Header Info */}
          <div className="flex flex-col items-center text-center pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="relative mb-3 group">
              <div className="w-20 h-20 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 border-2 border-white dark:border-slate-800 shadow-md flex items-center justify-center">
                {conversation.groupPhotoURL ? (
                  <img
                    src={conversation.groupPhotoURL}
                    alt="Group Avatar"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Users className="w-10 h-10 text-slate-400" />
                )}
                {uploadingPhoto && (
                  <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  </div>
                )}
              </div>
              {isOwner && (
                <label className="absolute -bottom-1 -right-1 p-1.5 bg-blue-600 text-white rounded-lg shadow-md hover:bg-blue-700 transition-colors cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    disabled={uploadingPhoto}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* Editable Group Name */}
            {isEditingName ? (
              <div className="flex items-center gap-2 w-full max-w-xs">
                <input
                  type="text"
                  value={editedName}
                  onChange={(e) => setEditedName(e.target.value)}
                  className="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  disabled={savingName}
                  className="p-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  {savingName ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingName(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2">
                <h4 className="text-base font-bold text-slate-900 dark:text-white">
                  {conversation.groupName}
                </h4>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditedName(conversation.groupName || '');
                      setIsEditingName(true);
                    }}
                    className="p-1 text-slate-400 hover:text-blue-600 transition-colors"
                    title="Grup Adını Düzenle"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
            <p className="text-xs text-slate-500 mt-0.5">Topluluk Sohbet Grubu</p>
          </div>

          {/* Dedicated Owner Actions Section: Transfer Ownership */}
          {isOwner && members.length > 1 && (
            <div className="p-3.5 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/20 rounded-xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Crown className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-xs font-bold text-slate-900 dark:text-white">Kuruculuğu Devret</h5>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">Grup yönetimini başka bir üyeye devredin</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTransferSubModal(!showTransferSubModal)}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer shrink-0"
              >
                {showTransferSubModal ? 'Kapat' : 'Üye Seç'}
              </button>
            </div>
          )}

          {/* Sub-panel: Transfer Ownership Member Selector */}
          {isOwner && showTransferSubModal && (
            <div className="p-3.5 bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 rounded-xl space-y-2.5 animate-in fade-in">
              <span className="text-xs font-bold text-slate-900 dark:text-white block">
                Kuruculuğu devretmek istediğiniz üyeyi seçin:
              </span>
              <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
                {members
                  .filter((mId) => mId !== currentUserId)
                  .map((mId) => {
                    const info = conversation.participantsInfo?.[mId];
                    const directoryUser = registeredUsers.find((u) => u.uid === mId);
                    const name =
                      info?.displayName ||
                      directoryUser?.displayName ||
                      info?.username ||
                      directoryUser?.username ||
                      mId;
                    const username = info?.username || directoryUser?.username || '';
                    const photoURL = info?.photoURL || directoryUser?.photoURL || '';

                    return (
                      <div
                        key={mId}
                        onClick={() => handleOpenTransferModal(mId, name)}
                        className="p-2.5 flex items-center justify-between gap-2 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <AvatarDisplay photoURL={photoURL} username={username} size="xs" />
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-slate-900 dark:text-white block truncate">
                              {name}
                            </span>
                            <span className="text-[10px] text-slate-500 block truncate">
                              @{username}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="px-2.5 py-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 border border-amber-500/20 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors shrink-0"
                        >
                          <Crown className="w-3 h-3 text-amber-500" />
                          <span>Devret</span>
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Member Management Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Grup Üyeleri ({members.length})
              </span>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => setShowAddMemberModal(true)}
                  disabled={Boolean(loadingActionId)}
                  className="px-2.5 py-1 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 text-blue-600 dark:text-blue-400 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Üye Ekle</span>
                </button>
              )}
            </div>

            {/* Members List */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl max-h-60 overflow-y-auto">
              {members.map((memberId) => {
                const info = conversation.participantsInfo?.[memberId];
                const directoryUser = registeredUsers.find((u) => u.uid === memberId);
                const displayName =
                  info?.displayName ||
                  directoryUser?.displayName ||
                  info?.username ||
                  directoryUser?.username ||
                  memberId;
                const username = info?.username || directoryUser?.username || '';
                const photoURL = info?.photoURL || directoryUser?.photoURL || '';
                const isMemberOwner = memberId === conversation.groupOwnerId;

                return (
                  <div
                    key={memberId}
                    className="p-3 flex items-center justify-between gap-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarDisplay photoURL={photoURL} username={username} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {displayName}
                          </span>
                          {isMemberOwner && (
                            <span className="px-1.5 py-0.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 rounded-md text-[10px] font-bold flex items-center gap-1 shrink-0">
                              <Crown className="w-3 h-3 text-amber-500" />
                              Grup Kurucusu
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500 block truncate">
                          @{username}
                        </span>
                      </div>
                    </div>

                    {/* Member Action Controls */}
                    {memberId !== currentUserId && (
                      <div className="flex items-center gap-1 shrink-0">
                        {/* Owner Controls */}
                        {isOwner && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenTransferModal(memberId, displayName)}
                              disabled={Boolean(loadingActionId)}
                              title="Kuruculuğu Devret"
                              className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {loadingActionId === `transfer_${memberId}` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600" />
                              ) : (
                                <Crown className="w-3.5 h-3.5" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenRemoveModal(memberId, displayName)}
                              disabled={Boolean(loadingActionId)}
                              title="Gruptan Çıkar"
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {loadingActionId === `remove_${memberId}` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-red-600" />
                              ) : (
                                <UserMinus className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sub-modal: Add Members */}
          {showAddMemberModal && (
            <div className="p-4 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl space-y-3 animate-in fade-in">
              <div className="flex items-center justify-between">
                <h5 className="text-xs font-bold text-slate-900 dark:text-white">Gruba Üye Ekle</h5>
                <button
                  type="button"
                  onClick={() => setShowAddMemberModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  value={addSearchQuery}
                  onChange={(e) => setAddSearchQuery(e.target.value)}
                  placeholder="Kullanıcı ara..."
                  className="w-full pl-8.5 pr-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                />
              </div>

              <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900">
                {filteredNonMembers.length === 0 ? (
                  <div className="p-3 text-center text-xs text-slate-500">
                    Eklenebilecek kullanıcı bulunamadı.
                  </div>
                ) : (
                  filteredNonMembers.map((u) => {
                    const isSelected = selectedUsersToAdd.includes(u.uid);
                    return (
                      <div
                        key={u.uid}
                        onClick={() =>
                          setSelectedUsersToAdd((prev) =>
                            prev.includes(u.uid)
                              ? prev.filter((id) => id !== u.uid)
                              : [...prev, u.uid]
                          )
                        }
                        className="p-2 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <AvatarDisplay photoURL={u.photoURL} username={u.username} size="xs" />
                          <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                            {u.displayName || u.username}
                          </span>
                        </div>
                        <div
                          className={`w-4 h-4 rounded-md border flex items-center justify-center ${
                            isSelected
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'border-slate-300 dark:border-slate-700'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleAddMembersSubmit}
                  disabled={addingMembers || selectedUsersToAdd.length === 0}
                  className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1"
                >
                  {addingMembers && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>{selectedUsersToAdd.length} Üye Ekle</span>
                </button>
              </div>
            </div>
          )}

          {/* Leave Group Button */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleLeaveGroupRequest}
              disabled={loadingActionId === 'leave'}
              className="w-full py-2.5 px-4 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {loadingActionId === 'leave' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogOut className="w-4 h-4" />
              )}
              <span>Gruptan Ayrıl</span>
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Modal for Ownership Transfer */}
      {transferTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 w-full max-w-sm shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-500/15 text-amber-600 dark:text-amber-400 rounded-xl shrink-0">
                <Crown className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Kuruculuğu Devret</h4>
                <p className="text-[11px] text-slate-500">Grup yetki devri onayı</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Kuruculuğu <strong className="text-slate-900 dark:text-white">{transferTarget.name}</strong> kullanıcısına devretmek istediğinizden emin misiniz?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setTransferTarget(null)}
                disabled={Boolean(loadingActionId)}
                className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                İptal
              </button>
              <button
                type="button"
                onClick={handleConfirmTransfer}
                disabled={Boolean(loadingActionId)}
                className="px-3.5 py-2 bg-amber-600 text-white hover:bg-amber-700 rounded-xl text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {loadingActionId === `transfer_${transferTarget.uid}` ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Crown className="w-3.5 h-3.5" />
                )}
                <span>Devret</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Removing Member */}
      {removeTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 w-full max-w-sm shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-500/15 text-red-600 dark:text-red-400 rounded-xl shrink-0">
                <UserMinus className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Üyeyi Çıkar</h4>
                <p className="text-[11px] text-slate-500">Bu işlem geri alınamaz</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong className="text-slate-900 dark:text-white">{removeTarget.name}</strong> isimli üyeyi gruptan çıkarmak istediğinize emin misiniz?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setRemoveTarget(null)}
                disabled={Boolean(loadingActionId)}
                className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                İptal
              </button>
              <button
                type="button"
                onClick={handleConfirmRemove}
                disabled={Boolean(loadingActionId)}
                className="px-3.5 py-2 bg-red-600 text-white hover:bg-red-700 rounded-xl text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {loadingActionId === `remove_${removeTarget.uid}` ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UserMinus className="w-3.5 h-3.5" />
                )}
                <span>Çıkar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Leaving Group */}
      {showLeaveConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 w-full max-w-sm shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-500/15 text-red-600 dark:text-red-400 rounded-xl shrink-0">
                <LogOut className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Gruptan Ayrıl</h4>
                <p className="text-[11px] text-slate-500">Bu işlem geri alınamaz</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Gruptan ayrılmak istediğinize emin misiniz? Grubun geçmiş mesajlarına tekrar erişemeyebilirsiniz.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowLeaveConfirm(false)}
                disabled={Boolean(loadingActionId)}
                className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                İptal
              </button>
              <button
                type="button"
                onClick={handleConfirmLeaveGroup}
                disabled={Boolean(loadingActionId)}
                className="px-3.5 py-2 bg-red-600 text-white hover:bg-red-700 rounded-xl text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {loadingActionId === 'leave' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogOut className="w-3.5 h-3.5" />
                )}
                <span>Ayrıl</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
