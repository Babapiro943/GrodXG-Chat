import { AvatarOption } from '../types';

export const AVATAR_PRESETS: AvatarOption[] = [
  {
    id: 'avatar-blue',
    name: 'Cobalt',
    color: '#2563EB',
    bgColor: '#DBEAFE',
    svgType: 'abstract-1',
  },
  {
    id: 'avatar-cyan',
    name: 'Cyanic',
    color: '#0891B2',
    bgColor: '#CFFAFE',
    svgType: 'abstract-2',
  },
  {
    id: 'avatar-emerald',
    name: 'Emerald',
    color: '#059669',
    bgColor: '#D1FAE5',
    svgType: 'abstract-3',
  },
  {
    id: 'avatar-violet',
    name: 'Violet',
    color: '#7C3AED',
    bgColor: '#EDE9FE',
    svgType: 'abstract-4',
  },
  {
    id: 'avatar-amber',
    name: 'Amber',
    color: '#D97706',
    bgColor: '#FEF3C7',
    svgType: 'abstract-5',
  },
  {
    id: 'avatar-rose',
    name: 'Rose',
    color: '#E11D48',
    bgColor: '#FFE4E6',
    svgType: 'abstract-6',
  },
  {
    id: 'avatar-slate',
    name: 'Titanium',
    color: '#475569',
    bgColor: '#F1F5F9',
    svgType: 'abstract-7',
  },
  {
    id: 'avatar-indigo',
    name: 'GroDXG Neon',
    color: '#4F46E5',
    bgColor: '#E0E7FF',
    svgType: 'abstract-8',
  },
];

export const getDefaultAvatar = (username: string): string => {
  if (!username) return AVATAR_PRESETS[0].id;
  const hash = Array.from(username).reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const index = Math.abs(hash) % AVATAR_PRESETS.length;
  return AVATAR_PRESETS[index].id;
};

export const getAvatarColor = (avatarId: string): AvatarOption => {
  const found = AVATAR_PRESETS.find((a) => a.id === avatarId);
  return found || AVATAR_PRESETS[0];
};
