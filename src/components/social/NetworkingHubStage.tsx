import React, { useMemo, useState } from 'react';
import {
  Check,
  Globe,
  Hand,
  MapPin,
  MessageCircle,
  X,
} from 'lucide-react';
import { NetworkProfile } from '../../types/social';
import { useWorkspace } from '../../store/WorkspaceContext';
import { createSeededNetworkingState } from '../../data/networkingSeedData';
import {
  addNetworkOption,
  filterAndSortNetworkProfiles,
  formatDistanceLabel,
  normalizeNetworkOption,
  removeNetworkOption,
} from '../../engine/networking';
import { uid } from '../../utils/id';

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export const NetworkingHubStage: React.FC = () => {
  const { state, updateSocial, enterDmSpace, showToast } = useWorkspace();
  const social = state.social;

  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  if (!social) return null;

  const net = social.networking || createSeededNetworkingState();

  const updateNet = (updater: (prev: typeof net) => typeof net) => {
    updateSocial(
      (s) => ({
        ...s,
        networking: updater(s.networking || createSeededNetworkingState()),
      }),
      false
    );
  };

  const filteredProfiles = useMemo(
    () =>
      filterAndSortNetworkProfiles(
        net.profiles,
        {
          savedOptions: net.savedOptions,
          locationFilterEnabled: net.locationFilterEnabled,
          maxDistanceKm: net.maxDistanceKm,
          selectedArea: net.selectedArea,
          sortBy: net.sortBy,
          onlineOnly: net.onlineOnly,
        },
        ''
      ),
    [
      net.profiles,
      net.savedOptions,
      net.locationFilterEnabled,
      net.maxDistanceKm,
      net.selectedArea,
      net.sortBy,
      net.onlineOnly,
    ]
  );

  const selectedEntry = useMemo(() => {
    if (!selectedProfileId) return null;
    const found = filteredProfiles.find((e) => e.profile.id === selectedProfileId);
    if (found) return found;
    const raw = net.profiles.find((p) => p.id === selectedProfileId);
    return raw ? { profile: raw, matchedOptions: [] } : null;
  }, [selectedProfileId, filteredProfiles, net.profiles]);

  const handleAddOption = (rawOption: string) => {
    const clean = normalizeNetworkOption(rawOption);
    if (!clean) return;
    updateNet((prev) => ({
      ...prev,
      savedOptions: addNetworkOption(prev.savedOptions, clean),
    }));
  };

  const handleRemoveOption = (opt: string) => {
    updateNet((prev) => ({
      ...prev,
      savedOptions: removeNetworkOption(prev.savedOptions, opt),
    }));
  };

  const handleToggleLocation = () => {
    updateNet((prev) => ({
      ...prev,
      locationFilterEnabled: !prev.locationFilterEnabled,
    }));
  };

  const handleWave = (profile: NetworkProfile) => {
    const already = net.wavedProfileIds.includes(profile.id);
    updateNet((prev) => ({
      ...prev,
      wavedProfileIds: already
        ? prev.wavedProfileIds.filter((id) => id !== profile.id)
        : [...prev.wavedProfileIds, profile.id],
    }));
    showToast(already ? `Removed wave to ${profile.displayName}` : `Waved at ${profile.displayName}`);
  };

  const handleStartChat = (profile: NetworkProfile) => {
    const targetUserId = profile.userId || `user_${profile.id}`;
    const existingDm = Object.values(social.dms).find(
      (d) =>
        d.kind === 'dm' &&
        d.participantIds.includes(social.currentUserId) &&
        d.participantIds.includes(targetUserId)
    );

    if (existingDm) {
      setSelectedProfileId(null);
      enterDmSpace(existingDm.id, 'chat');
      return;
    }

    const newDmId = `dm_${targetUserId}`;
    const now = new Date().toISOString();

    updateSocial((s) => {
      const nextUsers = { ...s.users };
      if (!nextUsers[targetUserId]) {
        nextUsers[targetUserId] = {
          id: targetUserId,
          displayName: profile.displayName,
          handle: profile.handle,
          avatar: profile.avatarUrl || '',
          banner: profile.avatarBg,
          status: profile.online ? 'online' : 'idle',
          customStatus: `${profile.role} · ${profile.area}`,
          bio: profile.bio,
          pinnedPageIds: [],
          posts: [],
          videos: [],
          friendIds: [s.currentUserId],
        };
      }
      return {
        ...s,
        users: nextUsers,
        dms: {
          ...s.dms,
          [newDmId]: {
            id: newDmId,
            kind: 'dm',
            participantIds: [s.currentUserId, targetUserId],
            unreadCount: 0,
            lastActivityAt: now,
          },
        },
        messages: {
          ...s.messages,
          [newDmId]: s.messages[newDmId] || [
            {
              id: uid('msg'),
              conversationId: newDmId,
              authorId: targetUserId,
              content: `Hey! Saw you on Meet & Network — always happy to connect over ${profile.interests.slice(0, 2).join(' & ')}.`,
              createdAt: now,
              reactions: [],
              attachments: [],
            },
          ],
        },
        activeSpace: 'dm',
        dmSubView: 'chat',
        activeDmId: newDmId,
      };
    });

    setSelectedProfileId(null);
    showToast(`Opened chat with ${profile.displayName}`);
  };

  return (
    <div
      data-testid="networking-hub-stage"
      className="flex-1 min-h-0 overflow-y-auto bg-white dark:bg-[#111113]"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 pb-20 space-y-4">
        {/* Compact Header: Count + Context Subtitle + Sort */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-200/80 dark:border-[#24242C]">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-neutral-900 dark:text-[#ECECEF]">
                Meet &amp; Network
              </h1>
              <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-[#9A9AA6]">
                {filteredProfiles.length} {filteredProfiles.length === 1 ? 'person' : 'people'}
              </span>
            </div>
            <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
              {net.locationFilterEnabled
                ? `Showing people nearest to you${net.selectedArea !== 'All Nearby' ? ` in ${net.selectedArea}` : ''}${net.savedOptions.length > 0 ? ' matching your tags above' : ''}.`
                : 'Location filter off — discovering people everywhere matching your tags above.'}
            </p>
          </div>

          <div className="inline-flex items-center rounded-lg border border-neutral-200 dark:border-[#2A2A34] bg-[#F7F7F5] dark:bg-[#18181D] p-0.5 shrink-0">
            {([
              { id: 'nearest', label: 'Nearest' },
              { id: 'interests', label: 'Best Match' },
              { id: 'online', label: 'Active' },
            ] as const).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => updateNet((prev) => ({ ...prev, sortBy: mode.id }))}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                  net.sortBy === mode.id
                    ? 'bg-neutral-900 dark:bg-[#ECECEF] text-white dark:text-[#111113]'
                    : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </header>

        {/* Grindr-Style Dense Portrait Profile Grid */}
        {filteredProfiles.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-300 dark:border-[#27272E] p-12 text-center space-y-3">
            <p className="text-sm font-medium text-neutral-800 dark:text-[#ECECEF]">
              No profiles match these exact filters right now.
            </p>
            <p className="text-xs text-neutral-500 dark:text-[#9A9AA6]">
              Try turning off the location filter above to discover people worldwide, or adjust your
              selected tags.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {net.locationFilterEnabled && (
                <button
                  type="button"
                  onClick={handleToggleLocation}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-neutral-900 dark:bg-[#ECECEF] text-white dark:text-[#111113]"
                >
                  Turn Off Location Filter
                </button>
              )}
              {net.savedOptions.length > 0 && (
                <button
                  type="button"
                  onClick={() => updateNet((prev) => ({ ...prev, savedOptions: [] }))}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border border-neutral-300 dark:border-[#32323D] text-neutral-700 dark:text-[#ECECEF]"
                >
                  Clear Tags
                </button>
              )}
            </div>
          </div>
        ) : (
          <div
            data-testid="network-profile-grid"
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5"
          >
            {filteredProfiles.map(({ profile, matchedOptions }) => {
              const showPhoto = Boolean(profile.avatarUrl) && !failedImages[profile.id];
              const isWaved = net.wavedProfileIds.includes(profile.id);
              const displayTags =
                matchedOptions.length > 0
                  ? [
                      ...matchedOptions,
                      ...profile.interests.filter((i) => !matchedOptions.includes(i)),
                    ].slice(0, 2)
                  : profile.interests.slice(0, 2);

              return (
                <button
                  key={profile.id}
                  type="button"
                  data-testid={`network-card-${profile.id}`}
                  data-nearby={profile.isNearby ? 'true' : 'false'}
                  onClick={() => setSelectedProfileId(profile.id)}
                  className="group relative aspect-[4/5] w-full rounded-xl overflow-hidden bg-neutral-900 border border-neutral-200/80 dark:border-[#27272E] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-transform duration-150 hover:scale-[1.01]"
                >
                  {showPhoto ? (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.displayName}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [profile.id]: true }))
                      }
                      className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div
                      className="absolute inset-0 w-full h-full flex items-center justify-center"
                      style={{ background: profile.avatarBg }}
                    >
                      <span className="text-3xl font-semibold tracking-tight text-white/90 select-none">
                        {getInitials(profile.displayName)}
                      </span>
                    </div>
                  )}

                  {/* Measured Bottom Contrast Scrim */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none"
                  />

                  {/* Top Row: Live Status Dot + Match Count / Waved Marker */}
                  <div className="absolute top-2 inset-x-2 flex items-center justify-between gap-1.5">
                    <span
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/55 backdrop-blur-xs text-[10px] font-medium text-white/95"
                      title={profile.lastActiveLabel}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          profile.online ? 'bg-emerald-400' : 'bg-neutral-400'
                        }`}
                      />
                      <span>{profile.online ? 'Now' : 'Recent'}</span>
                    </span>

                    {isWaved ? (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-600/90 text-[10px] font-medium text-white">
                        <Hand className="w-2.5 h-2.5" />
                      </span>
                    ) : matchedOptions.length > 0 ? (
                      <span className="px-1.5 py-0.5 rounded bg-black/55 backdrop-blur-xs text-[10px] font-mono tabular-nums text-sky-300">
                        {matchedOptions.length} match
                      </span>
                    ) : null}
                  </div>

                  {/* Bottom Identity Overlay */}
                  <div className="absolute inset-x-0 bottom-0 p-2.5 space-y-0.5">
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="text-[13px] font-semibold text-white truncate leading-tight">
                        {profile.displayName}
                        {profile.age ? (
                          <span className="font-normal text-white/75">, {profile.age}</span>
                        ) : null}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 text-[10.5px] text-white/80 truncate font-mono tabular-nums">
                      {profile.isNearby ? (
                        <MapPin className="w-2.5 h-2.5 shrink-0 text-emerald-300" />
                      ) : (
                        <Globe className="w-2.5 h-2.5 shrink-0 text-sky-300" />
                      )}
                      <span className="truncate">{formatDistanceLabel(profile)}</span>
                    </div>

                    {displayTags.length > 0 && (
                      <div className="pt-0.5 text-[10px] text-white/75 truncate">
                        {displayTags.map((tag, idx) => {
                          const isMatched = matchedOptions.includes(tag);
                          return (
                            <span
                              key={tag}
                              className={isMatched ? 'text-sky-300 font-medium' : ''}
                            >
                              {idx > 0 ? ' · ' : ''}#{tag}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Profile Detail Modal */}
      {selectedEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setSelectedProfileId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedEntry.profile.displayName} profile`}
            data-testid="network-profile-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden"
          >
            {/* Portrait Banner */}
            <div className="relative h-64 w-full bg-neutral-900">
              {selectedEntry.profile.avatarUrl && !failedImages[selectedEntry.profile.id] ? (
                <img
                  src={selectedEntry.profile.avatarUrl}
                  alt={selectedEntry.profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center"
                  style={{ background: selectedEntry.profile.avatarBg }}
                >
                  <span className="text-5xl font-semibold text-white/90">
                    {getInitials(selectedEntry.profile.displayName)}
                  </span>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />
              <button
                type="button"
                aria-label="Close profile"
                onClick={() => setSelectedProfileId(null)}
                className="absolute top-3 right-3 p-1.5 rounded-full bg-black/55 text-white hover:bg-black/75 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="absolute bottom-3.5 inset-x-4 text-white">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      selectedEntry.profile.online ? 'bg-emerald-400' : 'bg-neutral-400'
                    }`}
                  />
                  <span className="text-[11px] font-medium text-white/85">
                    {selectedEntry.profile.lastActiveLabel}
                  </span>
                </div>
                <h2 className="text-xl font-semibold leading-tight mt-0.5">
                  {selectedEntry.profile.displayName}
                  {selectedEntry.profile.age ? `, ${selectedEntry.profile.age}` : ''}
                </h2>
                <div className="text-xs text-white/80 mt-0.5 flex items-center gap-1.5">
                  <span>{selectedEntry.profile.role}</span>
                  <span>·</span>
                  <span className="font-mono">{formatDistanceLabel(selectedEntry.profile)}</span>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4">
              <p className="text-sm text-neutral-700 dark:text-[#D4D4DE] leading-relaxed">
                {selectedEntry.profile.bio}
              </p>

              <div className="text-xs text-neutral-500 dark:text-[#9A9AA6]">
                <span className="font-semibold text-neutral-800 dark:text-[#ECECEF]">
                  Looking for:{' '}
                </span>
                {selectedEntry.profile.lookingFor}
              </div>

              <div>
                <div className="text-[11px] font-medium text-neutral-400 dark:text-[#787886] mb-1.5">
                  Interests (click any to filter)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedEntry.profile.interests.map((interest) => {
                    const isSaved = net.savedOptions.includes(normalizeNetworkOption(interest));
                    return (
                      <button
                        key={interest}
                        type="button"
                        onClick={() =>
                          isSaved ? handleRemoveOption(interest) : handleAddOption(interest)
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                          isSaved
                            ? 'bg-blue-600/12 dark:bg-blue-500/20 border-blue-500/35 text-blue-700 dark:text-blue-300'
                            : 'bg-neutral-100 dark:bg-[#232329] border-neutral-200 dark:border-[#2E2E38] text-neutral-700 dark:text-[#C5C5D2] hover:border-blue-500/50'
                        }`}
                      >
                        {isSaved && <Check className="w-3 h-3" />}
                        <span>#{interest}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Actions */}
              <div className="pt-2 flex items-center gap-2.5">
                <button
                  type="button"
                  data-testid="network-wave-btn"
                  onClick={() => handleWave(selectedEntry.profile)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                    net.wavedProfileIds.includes(selectedEntry.profile.id)
                      ? 'border-blue-500 bg-blue-500/12 text-blue-600 dark:text-blue-300'
                      : 'border-neutral-200 dark:border-[#2E2E38] text-neutral-800 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]'
                  }`}
                >
                  <Hand className="w-3.5 h-3.5" />
                  <span>
                    {net.wavedProfileIds.includes(selectedEntry.profile.id) ? 'Waved' : 'Wave / Tap'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="network-start-chat-btn"
                  onClick={() => handleStartChat(selectedEntry.profile)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Start Chat</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
