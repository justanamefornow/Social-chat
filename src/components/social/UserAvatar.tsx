import React, { useState } from 'react';
import { UserProfile, UserStatus } from '../../types/workspace';

const STATUS_DOT: Record<UserStatus, string> = {
  online: 'bg-emerald-500',
  idle: 'bg-amber-500',
  dnd: 'bg-rose-500',
  offline: 'bg-neutral-400',
};

interface UserAvatarProps {
  user?: UserProfile;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showStatus?: boolean;
  ringSpeaking?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-5 h-5 text-[10px]',
  sm: 'w-7 h-7 text-xs',
  md: 'w-9 h-9 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-20 h-20 text-2xl',
};

const DOT_MAP = {
  xs: 'w-2 h-2 border',
  sm: 'w-2.5 h-2.5 border-[1.5px]',
  md: 'w-3 h-3 border-2',
  lg: 'w-3.5 h-3.5 border-2',
  xl: 'w-4 h-4 border-2',
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  user,
  size = 'md',
  showStatus = false,
  ringSpeaking = false,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const initials = (user?.displayName || 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const isImg =
    Boolean(user?.avatar) &&
    !imgFailed &&
    (user!.avatar.startsWith('/') ||
      user!.avatar.startsWith('data:image') ||
      user!.avatar.startsWith('blob:') ||
      user!.avatar.startsWith('http'));

  const isEmoji = Boolean(user?.avatar) && !isImg;

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full select-none ${SIZE_MAP[size]} ${
        ringSpeaking ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-white dark:ring-offset-[#141416]' : ''
      } ${className}`}
    >
      {isImg ? (
        <img
          src={user!.avatar}
          alt={user?.displayName || 'User avatar'}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full rounded-full object-cover"
        />
      ) : (
        <span
          className={`w-full h-full rounded-full flex items-center justify-center font-semibold ${
            user?.isBot
              ? 'bg-neutral-200 dark:bg-[#232329] text-neutral-800 dark:text-[#ECECEF]'
              : 'bg-neutral-800 dark:bg-neutral-200 text-white dark:text-neutral-900'
          }`}
        >
          {isEmoji ? user!.avatar : initials}
        </span>
      )}
      {showStatus && user && (
        <span
          aria-label={`Status: ${user.status}`}
          className={`absolute -bottom-0.5 -right-0.5 rounded-full border-white dark:border-[#1A1A1D] ${DOT_MAP[size]} ${
            STATUS_DOT[user.status]
          }`}
        />
      )}
    </div>
  );
};
