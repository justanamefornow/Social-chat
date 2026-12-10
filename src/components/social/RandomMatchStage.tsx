import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import {
  generateStrangerReply,
  getStrangerOpener,
  normalizeInterests,
  pickStrangerMatch,
  RandomMatchPersona,
} from '../../engine/randomMatch';
import { useWorkspace } from '../../store/WorkspaceContext';
import { FluentEmoji } from '../FluentEmoji';

interface MatchMessage {
  id: string;
  sender: 'me' | 'stranger' | 'system';
  content: string;
  createdAt: string;
}

const SUGGESTED_INTERESTS = [
  'design',
  'coding',
  'philosophy',
  'music',
  'cinema',
  'photography',
  'writing',
  'gaming',
];

export const RandomMatchStage: React.FC = () => {
  const { state, addStrangerToDms, enterDmSpace, showToast } = useWorkspace();
  const social = state.social;
  const currentUser = social ? social.users[social.currentUserId] : null;

  // Lobby state
  const [matchMode, setMatchMode] = useState<'text' | 'video'>('video');
  const [interests, setInterests] = useState<string[]>(['design', 'coding']);
  const [interestInput, setInterestInput] = useState('');

  // Session state
  const [phase, setPhase] = useState<'lobby' | 'searching' | 'connected'>('lobby');
  const [stranger, setStranger] = useState<RandomMatchPersona | null>(null);
  const [sharedInterests, setSharedInterests] = useState<string[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [messages, setMessages] = useState<MatchMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [strangerTyping, setStrangerTyping] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const [turnCount, setTurnCount] = useState(0);

  // Local media controls (for Video mode)
  const [micMuted, setMicMuted] = useState(false);
  const [camEnabled, setCamEnabled] = useState(true);
  const [camBlurred, setCamBlurred] = useState(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [camFallback, setCamFallback] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, strangerTyping]);

  // Manage local webcam stream when in Video Match session
  useEffect(() => {
    let active = true;
    if (phase === 'lobby' || matchMode !== 'video' || !camEnabled) {
      if (localStream) {
        localStream.getTracks().forEach((t) => t.stop());
        setLocalStream(null);
      }
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: true, audio: false })
        .then((stream) => {
          if (!active) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          setLocalStream(stream);
          setCamFallback(false);
        })
        .catch(() => {
          if (active) {
            setLocalStream(null);
            setCamFallback(true);
          }
        });
    } else {
      setCamFallback(true);
    }

    return () => {
      active = false;
    };
  }, [phase, matchMode, camEnabled]);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, phase]);

  useEffect(() => {
    return () => {
      clearTimers();
      localStream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const addInterestTokens = (raw: string) => {
    const parts = raw.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);
    if (parts.length === 0) return;
    setInterests((prev) => normalizeInterests([...prev, ...parts]).slice(0, 8));
    setInterestInput('');
  };

  const removeInterest = (tag: string) => {
    setInterests((prev) => prev.filter((t) => t !== tag));
  };

  const startSearchingMatch = useCallback(
    (excludeOverride?: string[]) => {
      clearTimers();
      setPhase('searching');
      setConfirmStop(false);
      setStranger(null);
      setMessages([]);
      setStrangerTyping(false);
      setTurnCount(0);

      const exclude = excludeOverride ?? recentIds;
      const result = pickStrangerMatch(interests, exclude);

      schedule(() => {
        setStranger(result.persona);
        setSharedInterests(result.sharedInterests);
        setRecentIds((prev) => [...prev.slice(-3), result.persona.id]);
        setPhase('connected');
        setStrangerTyping(true);

        schedule(() => {
          setStrangerTyping(false);
          const opener = getStrangerOpener(result.persona, result.sharedInterests);
          setMessages([
            {
              id: `rm_${Date.now()}`,
              sender: 'stranger',
              content: opener,
              createdAt: new Date().toISOString(),
            },
          ]);
          inputRef.current?.focus();
        }, 550);
      }, 620);
    },
    [interests, recentIds]
  );

  const handleStopOrNext = useCallback(() => {
    if (phase === 'searching') {
      clearTimers();
      setPhase('lobby');
      setConfirmStop(false);
      return;
    }
    if (!confirmStop) {
      setConfirmStop(true);
      return;
    }
    // 2nd press: disconnect & immediately search for a new stranger
    const nextExclude = stranger ? [...recentIds.slice(-3), stranger.id] : recentIds;
    startSearchingMatch(nextExclude);
  }, [phase, confirmStop, stranger, recentIds, startSearchingMatch]);

  // Double-Esc shortcut for instant Stop -> Really? -> Next Match
  useEffect(() => {
    if (phase === 'lobby') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        handleStopOrNext();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [phase, handleStopOrNext]);

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || phase !== 'connected' || !stranger) return;

    setConfirmStop(false);
    const now = new Date().toISOString();
    const myMsg: MatchMessage = {
      id: `rm_me_${Date.now()}`,
      sender: 'me',
      content: text,
      createdAt: now,
    };
    setMessages((prev) => [...prev, myMsg]);
    setDraft('');

    const currentTurn = turnCount;
    setTurnCount((c) => c + 1);
    setStrangerTyping(true);

    const activeStranger = stranger;
    const activeShared = sharedInterests;
    schedule(() => {
      setStrangerTyping(false);
      const reply = generateStrangerReply(activeStranger, text, activeShared, currentTurn);
      setMessages((prev) => [
        ...prev,
        {
          id: `rm_st_${Date.now()}`,
          sender: 'stranger',
          content: reply,
          createdAt: new Date().toISOString(),
        },
      ]);
    }, 680 + Math.min(500, text.length * 14));
  };

  const handleSaveFriend = () => {
    if (!stranger) return;
    const transcript = messages
      .filter((m) => m.sender === 'me' || m.sender === 'stranger')
      .map((m) => ({
        sender: m.sender as 'me' | 'stranger',
        content: m.content,
        createdAt: m.createdAt,
      }));
    clearTimers();
    localStream?.getTracks().forEach((t) => t.stop());
    setLocalStream(null);
    addStrangerToDms(stranger, transcript);
  };

  // --- VIEW 1: LOBBY / MATCH SETUP SCREEN ---
  if (phase === 'lobby') {
    return (
      <div className="h-full w-full overflow-y-auto bg-[#F8F8F9] dark:bg-[#111113] flex items-center justify-center p-6">
        <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#151518] border border-neutral-200 dark:border-[#27272E] shadow-xl p-7 space-y-6">
          <div className="flex items-center justify-between -mt-1">
            <button
              type="button"
              data-testid="random-back-to-network"
              onClick={() => enterDmSpace(undefined, 'network')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Meet &amp; Network</span>
            </button>
          </div>

          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1.5">
                <Shuffle className="w-3.5 h-3.5" />
                <span>Instant Stranger Matchmaking</span>
              </div>
              <h1 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-[#ECECEF]">
                Random Match
              </h1>
              <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-1 leading-relaxed">
                Meet thinkers, designers, musicians, and builders 1-on-1. Hit <kbd className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-[#232329] font-mono text-[10px]">Esc</kbd> twice anytime to skip to the next match, or save someone directly to your DMs.
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-neutral-100 dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] flex items-center justify-center shrink-0">
              <FluentEmoji emoji="🎲" size={28} />
            </div>
          </div>

          {/* Mode Selector: Text vs Video */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-neutral-700 dark:text-[#ECECEF]">
              Choose Session Mode
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setMatchMode('text')}
                className={`p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 ${
                  matchMode === 'text'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                    : 'border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20] text-neutral-600 dark:text-[#9A9AA6] hover:border-neutral-300 dark:hover:border-[#3A3A46]'
                }`}
              >
                <MessageSquare className="w-4 h-4 mt-0.5 text-[var(--accent)] shrink-0" />
                <div>
                  <div className="text-sm font-semibold">Text Match</div>
                  <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                    Distraction-free live chat
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMatchMode('video')}
                className={`p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 ${
                  matchMode === 'video'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                    : 'border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20] text-neutral-600 dark:text-[#9A9AA6] hover:border-neutral-300 dark:hover:border-[#3A3A46]'
                }`}
              >
                <Video className="w-4 h-4 mt-0.5 text-[var(--accent)] shrink-0" />
                <div>
                  <div className="text-sm font-semibold">Video Match</div>
                  <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                    Split-pane cam + live text
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Interest Tags Input */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="random-interest-input"
                className="text-xs font-semibold text-neutral-700 dark:text-[#ECECEF]"
              >
                Common Interests (Optional)
              </label>
              <span className="text-[11px] text-neutral-400 dark:text-[#666672]">
                Press Enter or comma to add
              </span>
            </div>

            <div className="p-2 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] flex flex-wrap items-center gap-1.5 focus-within:border-[var(--accent)]">
              {interests.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent)]"
                >
                  <span>#{tag}</span>
                  <button
                    type="button"
                    aria-label={`Remove interest ${tag}`}
                    onClick={() => removeInterest(tag)}
                    className="hover:text-neutral-900 dark:hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <input
                id="random-interest-input"
                type="text"
                value={interestInput}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.includes(',')) {
                    addInterestTokens(val);
                  } else {
                    setInterestInput(val);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addInterestTokens(interestInput);
                  } else if (e.key === 'Backspace' && !interestInput && interests.length > 0) {
                    setInterests((prev) => prev.slice(0, -1));
                  }
                }}
                placeholder={interests.length === 0 ? 'philosophy, design, music, coding...' : 'Add topic...'}
                className="flex-1 min-w-[140px] bg-transparent text-xs outline-none px-1 py-1 text-neutral-900 dark:text-[#ECECEF] placeholder:text-neutral-400 dark:placeholder:text-[#666672]"
              />
            </div>

            {/* Quick Interest Suggestions */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {SUGGESTED_INTERESTS.filter((t) => !interests.includes(t)).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setInterests((prev) => normalizeInterests([...prev, tag]).slice(0, 8))}
                  className="px-2 py-0.5 rounded-md text-[11px] border border-neutral-200 dark:border-[#27272E] text-neutral-500 dark:text-[#9A9AA6] hover:border-[var(--accent)] hover:text-neutral-900 dark:hover:text-[#ECECEF] transition-colors"
                >
                  + {tag}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => startSearchingMatch()}
            className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 shadow-sm transition-colors inline-flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>Start Matching ({matchMode === 'video' ? 'Video + Text' : 'Text Only'})</span>
          </button>
        </div>
      </div>
    );
  }

  // --- VIEW 2: ACTIVE RANDOM MATCH SESSION (VIDEO SPLIT-PANE OR FOCUSED TEXT) ---
  return (
    <div className="h-full w-full flex flex-col md:flex-row overflow-hidden bg-white dark:bg-[#111113]">
      {/* Left Video Column (Only in Video Mode) */}
      {matchMode === 'video' && (
        <div className="w-full md:w-[330px] lg:w-[370px] shrink-0 border-b md:border-b-0 md:border-r border-neutral-200 dark:border-[#27272E] bg-[#F4F4F6] dark:bg-[#151518] p-3 flex flex-row md:flex-col gap-3">
          {/* Top Feed: Stranger's Video / Avatar */}
          <div className="flex-1 min-h-[160px] md:min-h-0 relative rounded-xl overflow-hidden border border-neutral-200 dark:border-[#27272E] bg-neutral-900 flex flex-col items-center justify-center p-4">
            {phase === 'searching' || !stranger ? (
              <div className="flex flex-col items-center gap-2 text-center">
                <Loader2 className="w-7 h-7 text-[var(--accent)] animate-spin" />
                <span className="text-xs font-medium text-neutral-300">
                  Searching for a match...
                </span>
              </div>
            ) : (
              <>
                <div
                  className="absolute inset-0 opacity-35"
                  style={{ background: stranger.avatarBg }}
                />
                <div className="relative z-10 flex flex-col items-center text-center gap-2.5">
                  <div
                    className="w-20 h-20 rounded-full flex items-center justify-center text-2xl font-bold text-white shadow-lg ring-2 ring-white/20"
                    style={{ background: stranger.avatarBg }}
                  >
                    {stranger.initials}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">{stranger.displayName}</div>
                    <div className="text-[11px] text-neutral-300">{stranger.location}</div>
                  </div>
                </div>
                <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/55 text-[10px] font-mono text-emerald-400">
                  LIVE · STRANGER
                </div>
              </>
            )}
          </div>

          {/* Bottom Feed: Your Camera / Avatar Preview */}
          <div className="flex-1 min-h-[160px] md:min-h-0 relative rounded-xl overflow-hidden border border-neutral-200 dark:border-[#27272E] bg-neutral-950 flex flex-col items-center justify-center">
            {camEnabled && localStream ? (
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className={`w-full h-full object-cover scale-x-[-1] transition-all ${
                  camBlurred ? 'blur-md scale-105' : ''
                }`}
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-center p-4">
                <div className="w-16 h-16 rounded-full bg-[#232329] border border-[#343440] flex items-center justify-center text-lg font-semibold text-[#ECECEF]">
                  {(currentUser?.displayName || 'You').slice(0, 2).toUpperCase()}
                </div>
                <span className="text-[11px] text-neutral-400">
                  {!camEnabled
                    ? 'Camera off'
                    : camFallback
                    ? 'Studio Avatar (No Webcam)'
                    : 'Starting camera...'}
                </span>
              </div>
            )}

            <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/55 text-[10px] font-mono text-neutral-200">
              YOU
            </div>

            {/* Compact Local Video Controls */}
            <div className="absolute bottom-2.5 inset-x-0 flex items-center justify-center gap-1.5">
              <button
                type="button"
                aria-label={micMuted ? 'Unmute mic' : 'Mute mic'}
                title={micMuted ? 'Unmute' : 'Mute'}
                onClick={() => setMicMuted((v) => !v)}
                className={`p-2 rounded-lg backdrop-blur-sm transition-colors ${
                  micMuted ? 'bg-red-600 text-white' : 'bg-black/60 text-white hover:bg-black/80'
                }`}
              >
                {micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                aria-label={camEnabled ? 'Disable camera' : 'Enable camera'}
                title={camEnabled ? 'Turn camera off' : 'Turn camera on'}
                onClick={() => setCamEnabled((v) => !v)}
                className={`p-2 rounded-lg backdrop-blur-sm transition-colors ${
                  !camEnabled ? 'bg-red-600 text-white' : 'bg-black/60 text-white hover:bg-black/80'
                }`}
              >
                {camEnabled ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                aria-label={camBlurred ? 'Remove camera blur' : 'Blur camera'}
                title={camBlurred ? 'Unblur preview' : 'Privacy blur'}
                onClick={() => setCamBlurred((v) => !v)}
                className={`p-2 rounded-lg backdrop-blur-sm transition-colors ${
                  camBlurred ? 'bg-[var(--accent)] text-white' : 'bg-black/60 text-white hover:bg-black/80'
                }`}
              >
                {camBlurred ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Right / Primary Column: Live Chat Stream */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Session Status Banner */}
        <div className="px-5 py-3 border-b border-neutral-200 dark:border-[#27272E] bg-neutral-50/80 dark:bg-[#151518] flex items-center justify-between gap-3 shrink-0 flex-wrap">
          <div className="min-w-0">
            {phase === 'searching' ? (
              <div className="flex items-center gap-2 text-xs font-medium text-neutral-600 dark:text-[#9A9AA6]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
                <span>Looking for a random stranger matching your interests...</span>
              </div>
            ) : stranger ? (
              <div>
                <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  You&apos;re now chatting with a random stranger ({stranger.displayName}).
                  {sharedInterests.length > 0 && (
                    <span className="ml-1.5 text-[var(--accent)] font-mono">
                      Shared interests: {sharedInterests.map((t) => `#${t}`).join(', ')}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] mt-0.5 truncate">
                  {stranger.tagline}
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {phase === 'connected' && stranger && (
              <button
                type="button"
                onClick={handleSaveFriend}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white hover:opacity-95 transition-opacity"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Friend / Save to DMs</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                clearTimers();
                setPhase('lobby');
                setConfirmStop(false);
                showToast('Returned to Random Match setup');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-neutral-200 dark:border-[#27272E] text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Lobby</span>
            </button>
            <button
              type="button"
              data-testid="random-back-to-network"
              onClick={() => {
                clearTimers();
                localStream?.getTracks().forEach((t) => t.stop());
                setLocalStream(null);
                enterDmSpace(undefined, 'network');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-neutral-200 dark:border-[#27272E] text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>People Grid</span>
            </button>
          </div>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-3.5">
          {phase === 'searching' ? (
            <div className="h-full flex flex-col items-center justify-center text-center gap-3 text-neutral-400 dark:text-[#9A9AA6]">
              <FluentEmoji emoji="🧭" size={44} />
              <div className="text-sm font-medium text-neutral-700 dark:text-[#ECECEF]">
                Connecting you with someone new...
              </div>
              {interests.length > 0 && (
                <div className="text-xs font-mono">
                  Prioritizing: {interests.map((t) => `#${t}`).join(' · ')}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="text-center py-2">
                <span className="text-[11px] font-mono text-neutral-400 dark:text-[#666672]">
                  Say hello! Press Esc twice at any time to skip to a new stranger.
                </span>
              </div>

              {messages.map((msg) => {
                const isMe = msg.sender === 'me';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-[10px] font-semibold mb-1 px-1 text-neutral-400 dark:text-[#666672]">
                      {isMe ? 'You' : stranger?.displayName || 'Stranger'}
                    </span>
                    <div
                      className={`max-w-[78%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
                        isMe
                          ? 'text-white rounded-br-sm'
                          : 'bg-neutral-100 dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF] border border-neutral-200/70 dark:border-[#27272E] rounded-bl-sm'
                      }`}
                      style={isMe ? { backgroundColor: 'var(--accent)' } : undefined}
                    >
                      {msg.content}
                    </div>
                  </div>
                );
              })}

              {strangerTyping && (
                <div className="flex items-center gap-2 text-xs text-neutral-400 dark:text-[#9A9AA6] pl-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>{stranger?.displayName || 'Stranger'} is typing...</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </>
          )}
        </div>

        {/* Classic Omegle Bottom Bar: Prominent Stop/Next (Esc twice) + Message Composer */}
        <form
          onSubmit={handleSend}
          className="p-3.5 border-t border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] flex items-center gap-2.5 shrink-0"
        >
          <button
            type="button"
            onClick={handleStopOrNext}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-colors shrink-0 border flex flex-col items-center leading-tight min-w-[92px] ${
              confirmStop
                ? 'bg-rose-600 border-rose-600 text-white hover:bg-rose-700'
                : 'bg-white dark:bg-[#1C1C20] border-neutral-300 dark:border-[#27272E] text-neutral-800 dark:text-[#ECECEF] hover:border-rose-500 hover:text-rose-500'
            }`}
          >
            <span>{phase === 'searching' ? 'Cancel' : confirmStop ? 'Really?' : 'Stop / Next'}</span>
            <span className="text-[9px] font-mono opacity-75 mt-0.5">
              {confirmStop ? 'Esc again' : 'Esc ×2'}
            </span>
          </button>

          <input
            ref={inputRef}
            type="text"
            disabled={phase !== 'connected'}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (confirmStop) setConfirmStop(false);
            }}
            placeholder={
              phase === 'connected'
                ? `Message ${stranger?.displayName || 'Stranger'}...`
                : 'Waiting for match...'
            }
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-sm text-neutral-900 dark:text-[#ECECEF] placeholder:text-neutral-400 dark:placeholder:text-[#666672] focus:outline-none focus:border-[var(--accent)] disabled:opacity-50"
          />

          <button
            type="submit"
            disabled={phase !== 'connected' || !draft.trim()}
            aria-label="Send message"
            className="px-4 py-2.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 disabled:opacity-40 transition-opacity shrink-0"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
