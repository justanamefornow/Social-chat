import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  Headphones,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  PanelRight,
  PanelRightClose,
  PhoneOff,
  Radio,
  Smile,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ServerChannel, VoiceParticipant } from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { VOICE_BURST_EMOJIS } from '../../data/fluentEmojis';
import { BlockEditor } from '../editor/BlockEditor';
import { FluentEmoji } from '../FluentEmoji';
import { UserAvatar } from './UserAvatar';
import { ChatStage } from './ChatStage';

interface VoiceHuddleStageProps {
  channel: ServerChannel;
}

interface FloatingBurst {
  id: string;
  emoji: string;
  leftPercent: number;
  senderName: string;
}

export const VoiceHuddleStage: React.FC<VoiceHuddleStageProps> = ({ channel }) => {
  const { state, updateSocial, openUserProfile, showToast } = useWorkspace();
  const social = state.social;

  const [spotlightUserId, setSpotlightUserId] = useState<string | null>(null);
  const [sideDrawerOpen, setSideDrawerOpen] = useState(false);
  const [sideTab, setSideTab] = useState<'chat' | 'scratchpad'>('scratchpad');
  const [burstPickerOpen, setBurstPickerOpen] = useState(false);
  const [floatingBursts, setFloatingBursts] = useState<FloatingBurst[]>([]);
  const [dockIdle, setDockIdle] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraFallbackNote, setCameraFallbackNote] = useState<string | null>(null);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const idleTimerRef = useRef<number | null>(null);

  const participants = useMemo(
    () => (social?.voiceRooms[channel.id] || []),
    [social?.voiceRooms, channel.id]
  );
  const me = social ? participants.find((p) => p.userId === social.currentUserId) : undefined;
  const scratchpadPage = channel.scratchpadPageId
    ? state.pages[channel.scratchpadPageId]
    : null;
  const voiceChatConversationId = `voice_chat_${channel.id}`;

  // Clear spotlight if pinned user leaves
  useEffect(() => {
    if (spotlightUserId && !participants.some((p) => p.userId === spotlightUserId)) {
      setSpotlightUserId(null);
    }
  }, [participants, spotlightUserId]);

  // Attach local MediaStream to <video> element when camera is active
  useEffect(() => {
    if (localVideoRef.current && cameraStream) {
      localVideoRef.current.srcObject = cameraStream;
    }
  }, [cameraStream, spotlightUserId, sideDrawerOpen]);

  // Clean up camera tracks on unmount or when leaving room
  useEffect(() => {
    if (!me?.cameraOn && cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
      setCameraStream(null);
      setCameraFallbackNote(null);
    }
  }, [me?.cameraOn, cameraStream]);

  useEffect(() => {
    return () => {
      cameraStream?.getTracks().forEach((t) => t.stop());
    };
  }, [cameraStream]);

  // Auto-dim floating bottom control dock gently when idle
  const resetIdleTimer = () => {
    setDockIdle(false);
    if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = window.setTimeout(() => setDockIdle(true), 4200);
  };

  useEffect(() => {
    resetIdleTimer();
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    };
  }, []);

  if (!social) return null;

  const joinRoom = () => {
    updateSocial((s) => {
      const existing = s.voiceRooms[channel.id] || [];
      if (existing.some((p) => p.userId === s.currentUserId)) return s;
      return {
        ...s,
        voiceRooms: {
          ...s.voiceRooms,
          [channel.id]: [
            ...existing,
            {
              userId: s.currentUserId,
              muted: false,
              deafened: false,
              cameraOn: false,
              screenSharing: false,
              speaking: true,
            },
          ],
        },
      };
    });
    showToast(`Connected to ${channel.name}`);
  };

  const leaveRoom = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
      setCameraStream(null);
    }
    updateSocial((s) => ({
      ...s,
      voiceRooms: {
        ...s.voiceRooms,
        [channel.id]: (s.voiceRooms[channel.id] || []).filter(
          (p) => p.userId !== s.currentUserId
        ),
      },
    }));
    showToast(`Disconnected from ${channel.name}`);
  };

  const toggleMyProp = (prop: 'muted' | 'deafened' | 'cameraOn' | 'screenSharing' | 'speaking') => {
    updateSocial((s) => ({
      ...s,
      voiceRooms: {
        ...s.voiceRooms,
        [channel.id]: (s.voiceRooms[channel.id] || []).map((p) => {
          if (p.userId !== s.currentUserId) return p;
          const next = { ...p, [prop]: !p[prop] };
          if (prop === 'muted' && next.muted) next.speaking = false;
          if (prop === 'deafened' && next.deafened) {
            next.muted = true;
            next.speaking = false;
          }
          return next;
        }),
      },
    }));
  };

  const handleToggleCamera = async () => {
    if (!me) return;
    if (me.cameraOn) {
      if (cameraStream) {
        cameraStream.getTracks().forEach((t) => t.stop());
        setCameraStream(null);
      }
      setCameraFallbackNote(null);
      toggleMyProp('cameraOn');
      return;
    }

    toggleMyProp('cameraOn');
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        setCameraStream(stream);
        setCameraFallbackNote(null);
      } catch {
        setCameraStream(null);
        setCameraFallbackNote('Camera preview unavailable — showing studio avatar');
      }
    } else {
      setCameraFallbackNote('No local webcam detected — showing studio avatar');
    }
  };

  const triggerReactionBurst = (emoji: string) => {
    const meUser = social.users[social.currentUserId];
    const senderName = meUser?.displayName || 'You';
    const baseLeft = 24 + Math.random() * 52;
    const batch: FloatingBurst[] = [0, 1, 2].map((i) => ({
      id: `${Date.now()}_${i}_${Math.random()}`,
      emoji,
      leftPercent: Math.max(12, Math.min(88, baseLeft + (i - 1) * 7)),
      senderName,
    }));

    setFloatingBursts((prev) => [...prev, ...batch]);
    setBurstPickerOpen(false);
    window.setTimeout(() => {
      const ids = new Set(batch.map((b) => b.id));
      setFloatingBursts((prev) => prev.filter((b) => !ids.has(b.id)));
    }, 2500);
  };

  const renderTile = (p: VoiceParticipant, mode: 'grid' | 'spotlight' | 'filmstrip') => {
    const user = social.users[p.userId];
    const isMe = p.userId === social.currentUserId;
    const isSpeaking = p.speaking && !p.muted;
    const isSpotlighted = spotlightUserId === p.userId;

    return (
      <div
        key={p.userId}
        role="button"
        tabIndex={0}
        onClick={() => setSpotlightUserId(isSpotlighted ? null : p.userId)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setSpotlightUserId(isSpotlighted ? null : p.userId);
          }
        }}
        className={`group relative overflow-hidden rounded-2xl border transition-all cursor-pointer select-none flex flex-col items-center justify-center ${
          mode === 'filmstrip'
            ? 'w-44 h-full shrink-0 p-3'
            : mode === 'spotlight'
            ? 'w-full h-full p-6'
            : 'w-full h-full min-h-[210px] p-6'
        } ${
          isSpeaking
            ? 'border-emerald-500/80 ring-2 ring-emerald-500/35 shadow-[0_0_32px_rgba(16,185,129,0.16)]'
            : 'border-neutral-200 dark:border-[#27272E] hover:border-neutral-300 dark:hover:border-[#3A3A46]'
        } bg-white dark:bg-[#151518]`}
      >
        {/* Subtle Ambient Radial Backdrop Tint */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{
            background: isSpeaking
              ? 'radial-gradient(circle at 50% 45%, rgba(16,185,129,0.14), transparent 68%)'
              : p.screenSharing
              ? 'radial-gradient(circle at 50% 45%, rgba(37,99,235,0.14), transparent 70%)'
              : 'radial-gradient(circle at 50% 45%, rgba(120,120,140,0.08), transparent 68%)',
          }}
        />

        {/* Real Webcam Stream if local user enabled camera */}
        {isMe && p.cameraOn && cameraStream ? (
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            className="absolute inset-0 w-full h-full object-cover scale-x-[-1]"
          />
        ) : p.screenSharing && mode !== 'filmstrip' ? (
          /* Screen Share Stage Canvas */
          <div className="relative z-10 w-full h-full max-w-3xl flex flex-col rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/90 dark:bg-[#111113]/95 overflow-hidden shadow-inner">
            <div className="px-3.5 py-2 border-b border-neutral-200 dark:border-[#27272E] flex items-center justify-between gap-2 text-xs bg-white/80 dark:bg-[#1C1C20]">
              <div className="flex items-center gap-2 min-w-0 font-medium text-neutral-800 dark:text-[#ECECEF]">
                <Monitor className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span className="truncate">{user?.displayName}&apos;s Screen</span>
              </div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-semibold shrink-0 pr-10">
                1080p
              </span>
            </div>
            <div className="flex-1 p-5 flex flex-col justify-center gap-3 text-left overflow-hidden">
              <div className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                {scratchpadPage?.title || 'Shared Folio OS Workspace'}
              </div>
              <div className="space-y-2 text-xs text-neutral-600 dark:text-[#9A9AA6]">
                {(scratchpadPage?.blocks || []).slice(0, 4).map((b) => (
                  <div
                    key={b.id}
                    className="px-3 py-2 rounded-lg bg-white dark:bg-[#1C1C20] border border-neutral-200/80 dark:border-[#27272E] truncate"
                  >
                    {b.content.replace(/<[^>]+>/g, '') || 'Live workspace block...'}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Avatar & Presence Focal Center */
          <div className="relative z-10 flex flex-col items-center gap-3">
            <div className="relative">
              {isSpeaking && (
                <div className="absolute -inset-2.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 pointer-events-none" />
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (user) openUserProfile(user.id, false);
                }}
                className="relative focus:outline-none"
              >
                <UserAvatar
                  user={user}
                  size={mode === 'filmstrip' ? 'md' : 'xl'}
                  showStatus={false}
                  ringSpeaking={isSpeaking}
                />
              </button>
            </div>
            {mode !== 'filmstrip' && (
              <div className="text-center">
                <div className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  {user?.displayName || 'Participant'}
                  {isMe && (
                    <span className="ml-1.5 text-xs font-normal text-neutral-400 dark:text-[#9A9AA6]">
                      (You)
                    </span>
                  )}
                </div>
                <div className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                  {isMe && p.cameraOn && cameraFallbackNote
                    ? cameraFallbackNote
                    : p.screenSharing
                    ? 'Sharing screen'
                    : p.cameraOn
                    ? 'Camera active'
                    : p.deafened
                    ? 'Deafened'
                    : p.muted
                    ? 'Muted'
                    : p.speaking
                    ? 'Speaking'
                    : 'Listening'}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Top-Right Pin / Spotlight Indicator */}
        <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
          {p.screenSharing && (
            <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-mono font-semibold tracking-wide">
              LIVE
            </span>
          )}
          <span className="p-1.5 rounded-lg bg-black/45 text-white opacity-0 group-hover:opacity-100 transition-opacity">
            {isSpotlighted ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </span>
        </div>

        {/* Bottom-Left Nameplate + Status Badges */}
        <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/55 backdrop-blur-xs text-white text-xs font-medium truncate max-w-[75%]">
            {isSpeaking && <Radio className="w-3 h-3 text-emerald-400 shrink-0" />}
            <span className="truncate">{user?.displayName || 'Participant'}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {p.muted && (
              <span className="p-1.5 rounded-lg bg-red-600/90 text-white">
                <MicOff className="w-3 h-3" />
              </span>
            )}
            {p.deafened && (
              <span className="p-1.5 rounded-lg bg-neutral-900/85 text-neutral-200">
                <VolumeX className="w-3 h-3" />
              </span>
            )}
            {p.cameraOn && (
              <span className="p-1.5 rounded-lg bg-blue-600/90 text-white">
                <Video className="w-3 h-3" />
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  const spotlightParticipant = spotlightUserId
    ? participants.find((p) => p.userId === spotlightUserId) || null
    : null;
  const filmstripParticipants = spotlightParticipant
    ? participants.filter((p) => p.userId !== spotlightParticipant.userId)
    : [];

  const gridClass =
    participants.length <= 1
      ? 'grid-cols-1 max-w-4xl mx-auto'
      : participants.length === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : participants.length <= 4
      ? 'grid-cols-1 sm:grid-cols-2'
      : 'grid-cols-2 lg:grid-cols-3';

  return (
    <div
      className="h-full w-full flex overflow-hidden bg-[#F3F3F5] dark:bg-[#0E0E11] relative"
      onMouseMove={resetIdleTimer}
    >
      {/* Main Edge-to-Edge Voice & Video Theater Stage */}
      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        {/* Subtle Floating Top Overlay Header */}
        <div className="px-5 py-3 flex items-center justify-between gap-3 z-20 shrink-0 border-b border-neutral-200/70 dark:border-[#27272E]/70 bg-white/75 dark:bg-[#111113]/85 backdrop-blur-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <Volume2 className="w-4 h-4 text-emerald-500 shrink-0" />
            <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] shrink-0 whitespace-nowrap">
              {channel.name}
            </span>
            {channel.topic && (
              <>
                <span className="text-neutral-300 dark:text-[#666672] hidden sm:inline">·</span>
                <span className="text-xs text-neutral-500 dark:text-[#9A9AA6] truncate hidden sm:inline">
                  {channel.topic}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-[#9A9AA6]">
              {participants.length} connected
            </span>
            {spotlightParticipant && (
              <button
                type="button"
                onClick={() => setSpotlightUserId(null)}
                className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-xs font-medium text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                Grid View
              </button>
            )}
            <button
              type="button"
              aria-label={sideDrawerOpen ? 'Close side overlay' : 'Open Chat and Scratchpad overlay'}
              onClick={() => setSideDrawerOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors ${
                sideDrawerOpen
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                  : 'border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-600 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
              }`}
            >
              {sideDrawerOpen ? (
                <PanelRightClose className="w-3.5 h-3.5" />
              ) : (
                <PanelRight className="w-3.5 h-3.5" />
              )}
              <span className="hidden md:inline">Chat &amp; Notes</span>
            </button>
          </div>
        </div>

        {/* Edge-to-Edge Dynamic Participant Grid or Spotlight Cinema */}
        <div className="flex-1 min-h-0 p-4 pb-24 flex flex-col gap-3 overflow-hidden relative">
          {participants.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
              <div className="w-16 h-16 rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] flex items-center justify-center mb-4">
                <Headphones className="w-7 h-7 text-neutral-400 dark:text-[#9A9AA6]" />
              </div>
              <h3 className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF]">
                Quiet Stage — Ready When You Are
              </h3>
              <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-1 max-w-sm">
                Join the voice &amp; video stage to collaborate full-screen, share your camera or screen, and open the Folio Scratchpad drawer anytime.
              </p>
              <button
                type="button"
                onClick={joinRoom}
                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white shadow-sm hover:opacity-95"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Headphones className="w-4 h-4" />
                <span>Join Stage</span>
              </button>
            </div>
          ) : spotlightParticipant ? (
            <>
              <div className="flex-1 min-h-0">{renderTile(spotlightParticipant, 'spotlight')}</div>
              {filmstripParticipants.length > 0 && (
                <div className="h-28 shrink-0 flex items-center gap-3 overflow-x-auto pb-1">
                  {filmstripParticipants.map((p) => renderTile(p, 'filmstrip'))}
                </div>
              )}
            </>
          ) : (
            <div className={`flex-1 min-h-0 w-full grid gap-3.5 ${gridClass} auto-rows-fr`}>
              {participants.map((p) => renderTile(p, 'grid'))}
            </div>
          )}

          {/* Floating Animated 3D Fluent Emoji Reaction Bursts */}
          <div className="pointer-events-none absolute inset-x-0 bottom-20 top-0 overflow-hidden z-30">
            {floatingBursts.map((burst) => (
              <div
                key={burst.id}
                className="absolute bottom-2 animate-emoji-float flex flex-col items-center gap-1"
                style={{ left: `${burst.leftPercent}%` }}
              >
                <FluentEmoji emoji={burst.emoji} size={40} forceAnimate />
              </div>
            ))}
          </div>
        </div>

        {/* Centered Floating Bottom Control Dock */}
        <div
          onMouseEnter={() => setDockIdle(false)}
          className={`absolute bottom-5 left-1/2 -translate-x-1/2 z-30 transition-opacity duration-300 ${
            dockIdle && !burstPickerOpen ? 'opacity-70 hover:opacity-100' : 'opacity-100'
          }`}
        >
          {/* Reaction Burst Popover */}
          {burstPickerOpen && (
            <div className="absolute bottom-full mb-2.5 left-1/2 -translate-x-1/2 p-2 rounded-2xl bg-white/95 dark:bg-[#1C1C20]/95 backdrop-blur-md border border-neutral-200 dark:border-[#27272E] shadow-2xl flex items-center gap-1">
              {VOICE_BURST_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  title={`Send ${em} reaction burst`}
                  onClick={() => triggerReactionBurst(em)}
                  className="w-9 h-9 rounded-xl hover:bg-neutral-100 dark:hover:bg-[#232329] flex items-center justify-center transition-transform hover:scale-125"
                >
                  <FluentEmoji emoji={em} size={26} forceAnimate />
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-white/95 dark:bg-[#1C1C20]/95 backdrop-blur-md border border-neutral-200 dark:border-[#27272E] shadow-2xl">
            {!me ? (
              <>
                <button
                  type="button"
                  onClick={joinRoom}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white hover:opacity-95 whitespace-nowrap"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Headphones className="w-4 h-4" />
                  <span>Join Voice Stage</span>
                </button>
                <button
                  type="button"
                  aria-label="Send reaction burst"
                  title="Reaction burst"
                  onClick={() => setBurstPickerOpen((v) => !v)}
                  className="p-2.5 rounded-xl bg-neutral-100 dark:bg-[#232329] text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-200 dark:hover:bg-[#2C2C34]"
                >
                  <Smile className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Toggle side overlay"
                  title="Toggle Live Chat & Scratchpad"
                  onClick={() => setSideDrawerOpen((v) => !v)}
                  className={`p-2.5 rounded-xl transition-colors ${
                    sideDrawerOpen
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-neutral-100 dark:bg-[#232329] text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-200 dark:hover:bg-[#2C2C34]'
                  }`}
                >
                  <MessageSquare className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  aria-label={me.muted ? 'Unmute microphone' : 'Mute microphone'}
                  title={me.muted ? 'Unmute' : 'Mute'}
                  onClick={() => toggleMyProp('muted')}
                  className={`p-2.5 rounded-xl transition-colors ${
                    me.muted
                      ? 'bg-red-600 text-white'
                      : 'bg-neutral-100 dark:bg-[#232329] text-neutral-800 dark:text-[#ECECEF] hover:bg-neutral-200 dark:hover:bg-[#2C2C34]'
                  }`}
                >
                  {me.muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  aria-label={me.deafened ? 'Undeafen' : 'Deafen'}
                  title={me.deafened ? 'Undeafen' : 'Deafen'}
                  onClick={() => toggleMyProp('deafened')}
                  className={`p-2.5 rounded-xl transition-colors ${
                    me.deafened
                      ? 'bg-neutral-900 dark:bg-[#ECECEF] text-white dark:text-[#111113]'
                      : 'bg-neutral-100 dark:bg-[#232329] text-neutral-800 dark:text-[#ECECEF] hover:bg-neutral-200 dark:hover:bg-[#2C2C34]'
                  }`}
                >
                  {me.deafened ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  aria-label={me.cameraOn ? 'Turn camera off' : 'Turn camera on'}
                  title={me.cameraOn ? 'Turn Camera Off' : 'Turn Camera On'}
                  onClick={handleToggleCamera}
                  className={`p-2.5 rounded-xl transition-colors ${
                    me.cameraOn
                      ? 'bg-blue-600 text-white'
                      : 'bg-neutral-100 dark:bg-[#232329] text-neutral-800 dark:text-[#ECECEF] hover:bg-neutral-200 dark:hover:bg-[#2C2C34]'
                  }`}
                >
                  {me.cameraOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  aria-label={me.screenSharing ? 'Stop screen share' : 'Share screen'}
                  title={me.screenSharing ? 'Stop Screen Share' : 'Share Screen'}
                  onClick={() => toggleMyProp('screenSharing')}
                  className={`p-2.5 rounded-xl transition-colors ${
                    me.screenSharing
                      ? 'bg-emerald-600 text-white'
                      : 'bg-neutral-100 dark:bg-[#232329] text-neutral-800 dark:text-[#ECECEF] hover:bg-neutral-200 dark:hover:bg-[#2C2C34]'
                  }`}
                >
                  <Monitor className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  aria-label="Send 3D reaction burst"
                  title="Soundboard & 3D Emoji Reactions"
                  onClick={() => setBurstPickerOpen((v) => !v)}
                  className={`p-2.5 rounded-xl transition-colors ${
                    burstPickerOpen
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-neutral-100 dark:bg-[#232329] text-neutral-800 dark:text-[#ECECEF] hover:bg-neutral-200 dark:hover:bg-[#2C2C34]'
                  }`}
                >
                  <Smile className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  aria-label="Toggle live chat and scratchpad overlay"
                  title="Toggle Side Overlay (Live Chat / Scratchpad)"
                  onClick={() => setSideDrawerOpen((v) => !v)}
                  className={`p-2.5 rounded-xl transition-colors ${
                    sideDrawerOpen
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-neutral-100 dark:bg-[#232329] text-neutral-800 dark:text-[#ECECEF] hover:bg-neutral-200 dark:hover:bg-[#2C2C34]'
                  }`}
                >
                  <MessageSquare className="w-4 h-4" />
                </button>

                <div className="w-px h-6 bg-neutral-200 dark:bg-[#27272E] mx-0.5" />

                <button
                  type="button"
                  aria-label="Leave voice stage"
                  title="Leave Voice Stage"
                  onClick={leaveRoom}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>Leave</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Right-Side Overlay Drawer: Live Text Chat OR Folio OS Scratchpad */}
      {sideDrawerOpen && (
        <aside className="w-[380px] max-w-[45vw] shrink-0 h-full border-l border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] flex flex-col min-h-0 z-20">
          <div className="px-3 py-2.5 border-b border-neutral-200 dark:border-[#27272E] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1 bg-neutral-100 dark:bg-[#111113] p-0.5 rounded-lg border border-neutral-200/80 dark:border-[#27272E]">
              <button
                type="button"
                onClick={() => setSideTab('scratchpad')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  sideTab === 'scratchpad'
                    ? 'bg-white dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] shadow-2xs'
                    : 'text-neutral-500 dark:text-[#9A9AA6]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Scratchpad</span>
              </button>
              <button
                type="button"
                onClick={() => setSideTab('chat')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  sideTab === 'chat'
                    ? 'bg-white dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] shadow-2xs'
                    : 'text-neutral-500 dark:text-[#9A9AA6]'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Live Chat</span>
              </button>
            </div>
            <button
              type="button"
              aria-label="Close side drawer"
              onClick={() => setSideDrawerOpen(false)}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
            >
              <PanelRightClose className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden">
            {sideTab === 'scratchpad' ? (
              <div className="h-full overflow-y-auto px-5 py-4 bg-white dark:bg-[#111113]">
                {scratchpadPage ? (
                  <>
                    <div className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] mb-3 flex items-center gap-2">
                      <FluentEmoji emoji={scratchpadPage.icon || '🗒️'} size={18} />
                      <span>{scratchpadPage.title}</span>
                    </div>
                    <BlockEditor page={scratchpadPage} />
                  </>
                ) : (
                  <p className="text-xs text-neutral-400 dark:text-[#9A9AA6]">
                    No scratchpad page linked to this stage.
                  </p>
                )}
              </div>
            ) : (
              <ChatStage
                conversationId={voiceChatConversationId}
                serverId={channel.serverId}
                title={`#${channel.name}-chat`}
                compact
              />
            )}
          </div>
        </aside>
      )}
    </div>
  );
};
