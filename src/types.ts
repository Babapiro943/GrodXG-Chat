export type UserStatus = 'online' | 'offline';

export type ThemeMode = 'light' | 'dark' | 'system';

export type AuthMode = 'login' | 'register' | 'forgot_password';

export type SettingsTab = 'profile' | 'account' | 'account_type' | 'theme' | 'security';

export type AccountType = 'personal' | 'business';

export type BusinessApplicationStatus = 'pending' | 'approved' | 'rejected';

export interface BusinessDetails {
  businessName: string;
  businessUsername: string;
  category: string;
  description: string;
  photoURL?: string;
  approvedAt?: string;
}

export interface BusinessApplication {
  id: string;
  userId: string;
  userEmail: string;
  currentUsername: string;
  businessName: string;
  businessUsername: string;
  businessUsernameLower: string;
  category: string;
  description: string;
  photoURL: string;
  status: BusinessApplicationStatus;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
}

export interface UserProfile {
  uid: string;
  username: string;
  usernameLower: string;
  email: string;
  displayName?: string;
  photoURL: string;
  bio: string;
  createdAt: string;
  updatedAt?: string;
  status: UserStatus;
  isOnline?: boolean;
  lastSeen?: string;
  isVerified?: boolean;
  verifiedBadgeType?: 'gold' | 'blue' | 'gray' | 'metallic';
  isAI?: boolean;
  subtitle?: string;
  accountType?: AccountType;
  businessName?: string;
  businessUsername?: string;
  businessCategory?: string;
  businessDescription?: string;
  businessDetails?: BusinessDetails;
  banned?: boolean;
  isBanned?: boolean;
  banReason?: string;
  mutedUntil?: string | null;
}

export interface BrandAssets {
  logoUrl?: string;
  faviconUrl?: string;
  aiPhotoUrl?: string;
  verifiedBadgeUrl?: string;
  updatedAt?: string;
}

export interface AvatarOption {
  id: string;
  name: string;
  color: string;
  bgColor: string;
  svgType: string;
}

export type MessageStatus = 'sent' | 'delivered' | 'read';

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderUsername?: string;
  senderDisplayName?: string;
  senderPhotoURL?: string;
  text: string;
  imageUrl?: string;
  imageWidth?: number;
  imageHeight?: number;
  audioUrl?: string;
  audioDuration?: number;
  type?: 'text' | 'image' | 'audio';
  createdAt: string;
  status?: MessageStatus;
  deliveredAt?: string;
  readAt?: string;
  mentions?: string[];
  replyToId?: string;
  replyToSenderId?: string;
  replyToSenderName?: string;
  replyToText?: string;
  replyToType?: 'text' | 'image' | 'audio';
  isEdited?: boolean;
  isDeleted?: boolean;
  deletedBy?: string;
  deletedByRole?: 'owner' | 'admin' | 'member';
  deletedAt?: string;
  updatedAt?: string;
}

export type ChatMessage = Message;

export interface ParticipantInfo {
  uid: string;
  username: string;
  displayName?: string;
  photoURL?: string;
  status?: UserStatus | string;
  isOnline?: boolean;
  lastSeen?: string;
  isVerified?: boolean;
  verifiedBadgeType?: 'gold' | 'blue' | 'gray' | 'metallic';
  subtitle?: string;
  accountType?: AccountType;
  businessName?: string;
  businessCategory?: string;
}

export interface Conversation {
  id: string;
  isGroup?: boolean;
  groupName?: string;
  groupPhotoURL?: string;
  groupOwnerId?: string;
  participants: string[];
  participantDetails?: Record<string, ParticipantInfo>;
  participantsInfo?: Record<string, ParticipantInfo>;
  lastMessage?: {
    id?: string;
    text?: string;
    imageUrl?: string;
    audioUrl?: string;
    type?: string;
    senderId: string;
    senderUsername?: string;
    createdAt: string;
    status?: MessageStatus;
    isEdited?: boolean;
    isDeleted?: boolean;
  };
  lastMessageText?: string;
  lastMessageImageUrl?: string;
  lastMessageAt?: string;
  unreadCount?: Record<string, number>;
  updatedAt: string;
  createdAt?: string;
  typing?: Record<string, number>;
  pinnedMessageId?: string | null;
  pinnedMessage?: {
    id: string;
    text: string;
    senderName?: string;
  } | null;
}
