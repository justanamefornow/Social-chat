import React, { useEffect, useState } from 'react';
import { getFluentEmojiUrls } from '../data/fluentEmojis';
import {
  cacheEmojiFromUrls,
  getCachedEmojiDataUrl,
  getSyncCachedEmojiDataUrl,
} from '../utils/emojiCache';
import { useWorkspace } from '../store/WorkspaceContext';

export interface FluentEmojiProps {
  emoji: string;
  size?: number;
  className?: string;
  /** Override workspace animation setting (e.g. inside hover cards or bursts) */
  forceAnimate?: boolean;
  /** Decorative alt text */
  label?: string;
}

const staticFrameCache = new Map<string, string>();

/**
 * Renders a 3D Animated Fluent Emoji APNG with automatic CDN mirror fallback,
 * IndexedDB offline caching, zero-broken-image Unicode fallback, and support
 * for the global `emojiAnimation` setting ('always' | 'hover' | 'off').
 */
export const FluentEmoji: React.FC<FluentEmojiProps> = ({
  emoji,
  size = 20,
  className = '',
  forceAnimate = false,
  label,
}) => {
  const { state } = useWorkspace();
  const animMode = forceAnimate ? 'always' : state.settings.emojiAnimation || 'always';

  // If custom uploaded image data URL, render directly
  if (emoji.startsWith('data:image')) {
    return (
      <img
        src={emoji}
        alt={label || 'Icon'}
        style={{ width: size, height: size }}
        className={`inline-block object-cover rounded shrink-0 select-none ${className}`}
      />
    );
  }

  const urls = getFluentEmojiUrls(emoji);
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(() => {
    if (!urls) return null;
    return getSyncCachedEmojiDataUrl(emoji) || urls.primary;
  });
  const [staticFrame, setStaticFrame] = useState<string | null>(() =>
    staticFrameCache.get(emoji) || null
  );
  const [stage, setStage] = useState<'cached' | 'primary' | 'mirror' | 'fallback'>(() => {
    if (!urls) return 'fallback';
    return getSyncCachedEmojiDataUrl(emoji) ? 'cached' : 'primary';
  });
  const [hovered, setHovered] = useState(false);

  // Sync when emoji prop changes & warm offline IndexedDB cache
  useEffect(() => {
    let active = true;
    const nextUrls = getFluentEmojiUrls(emoji);
    if (!nextUrls) {
      setResolvedSrc(null);
      setStage('fallback');
      return;
    }

    const syncCached = getSyncCachedEmojiDataUrl(emoji);
    if (syncCached) {
      setResolvedSrc(syncCached);
      setStage('cached');
      return;
    }

    setResolvedSrc(nextUrls.primary);
    setStage('primary');

    let idleTimer: number | null = null;
    getCachedEmojiDataUrl(emoji).then((cached) => {
      if (!active) return;
      if (cached) {
        setResolvedSrc(cached);
        setStage('cached');
      } else if (typeof navigator !== 'undefined' && navigator.onLine !== false) {
        // Defer background IndexedDB caching until after initial boot settles
        idleTimer = window.setTimeout(() => {
          if (!active) return;
          cacheEmojiFromUrls(emoji, nextUrls).then((dataUrl) => {
            if (active && dataUrl) {
              setResolvedSrc(dataUrl);
              setStage('cached');
            }
          });
        }, 1800);
      }
    });

    return () => {
      active = false;
      if (idleTimer !== null) window.clearTimeout(idleTimer);
    };
  }, [emoji]);

  // Capture static first frame for 'hover' mode when we have a same-origin Data URL
  useEffect(() => {
    if (animMode !== 'hover' || !resolvedSrc || !resolvedSrc.startsWith('data:image/')) return;
    if (staticFrameCache.has(emoji)) {
      setStaticFrame(staticFrameCache.get(emoji)!);
      return;
    }
    let active = true;
    const img = new Image();
    img.onload = () => {
      if (!active) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 64;
        canvas.height = img.naturalHeight || 64;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          const png = canvas.toDataURL('image/png');
          staticFrameCache.set(emoji, png);
          setStaticFrame(png);
        }
      } catch {
        // ignore canvas errors
      }
    };
    img.src = resolvedSrc;
    return () => {
      active = false;
    };
  }, [animMode, emoji, resolvedSrc]);

  // Graceful native Unicode glyph rendering when 'off', unmapped, or offline-uncached
  if (animMode === 'off' || !urls || stage === 'fallback' || !resolvedSrc) {
    return (
      <span
        role={label ? 'img' : undefined}
        aria-label={label}
        style={{ fontSize: Math.max(12, Math.round(size * 0.9)), lineHeight: 1 }}
        className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
      >
        {emoji}
      </span>
    );
  }

  // Hover mode: show static first frame (or Unicode fallback) until hovered, then animate
  if (animMode === 'hover' && !hovered) {
    if (staticFrame) {
      return (
        <img
          src={staticFrame}
          alt={label || emoji}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          style={{ width: size, height: size }}
          className={`inline-block object-contain shrink-0 select-none ${className}`}
        />
      );
    }
    return (
      <span
        role={label ? 'img' : undefined}
        aria-label={label}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{ fontSize: Math.max(12, Math.round(size * 0.9)), lineHeight: 1 }}
        className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
      >
        {emoji}
      </span>
    );
  }

  const handleError = () => {
    if (stage === 'primary' && urls) {
      setStage('mirror');
      setResolvedSrc(urls.mirror);
    } else {
      setStage('fallback');
      setResolvedSrc(null);
    }
  };

  return (
    <img
      src={resolvedSrc}
      alt={label || emoji}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onError={handleError}
      style={{ width: size, height: size }}
      className={`inline-block object-contain shrink-0 select-none ${className}`}
    />
  );
};
