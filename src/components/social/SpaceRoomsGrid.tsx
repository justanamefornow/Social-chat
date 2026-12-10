import React, { useState } from 'react';
import { Headphones, Mic, Plus, Users, Video, Volume2 } from 'lucide-react';
import { Server, ServerChannel } from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { filterChannelsBySection } from '../../engine/spaceStudio';
import { UserAvatar } from './UserAvatar';

interface SpaceRoomsGridProps {
  server: Server;
  onJoinRoom: (channel: ServerChannel) => void;
}

export const SpaceRoomsGrid: React.FC<SpaceRoomsGridProps> = ({ server, onJoinRoom }) => {
  const { state, createChannel, openUserProfile } = useWorkspace();
  const social = state.social;
  const [creating, setCreating] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [roomTopic, setRoomTopic] = useState('');

  if (!social) return null;

  const rooms = filterChannelsBySection(server.channels, 'rooms');
  const defaultCategoryId = server.categories[0]?.id || 'cat_general';

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim()) return;
    createChannel({
      serverId: server.id,
      categoryId: defaultCategoryId,
      name: roomName.trim(),
      type: 'voice',
      topic: roomTopic.trim() || undefined,
    });
    setRoomName('');
    setRoomTopic('');
    setCreating(false);
  };

  return (
    <div
      data-testid="space-rooms-grid"
      className="h-full overflow-y-auto bg-white dark:bg-[#111113]"
    >
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200/80 dark:border-[#27272E] pb-5">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-neutral-900 dark:text-[#ECECEF]">
              Live Audio &amp; Video Rooms
            </h1>
            <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-1">
              Drop into an active huddle room with spatial audio, video stage, and shared scratchpad notes.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-white shadow-xs hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Room</span>
          </button>
        </div>

        {creating && (
          <form
            onSubmit={handleCreateRoom}
            className="rounded-2xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-room-name" className="block text-xs font-medium text-neutral-500 dark:text-[#9A9AA6] mb-1">
                  Room Name
                </label>
                <input
                  id="new-room-name"
                  autoFocus
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="e.g. quiet-coworking"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-sm text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label htmlFor="new-room-topic" className="block text-xs font-medium text-neutral-500 dark:text-[#9A9AA6] mb-1">
                  Session Topic (optional)
                </label>
                <input
                  id="new-room-topic"
                  type="text"
                  value={roomTopic}
                  onChange={(e) => setRoomTopic(e.target.value)}
                  placeholder="e.g. Afternoon design critique & deep focus"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-sm text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="px-3 py-1.5 rounded-lg text-xs text-neutral-500 hover:bg-neutral-200/60 dark:hover:bg-[#232329]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!roomName.trim()}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-white disabled:opacity-40"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Create Room
              </button>
            </div>
          </form>
        )}

        {rooms.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-[#27272E] bg-neutral-50/50 dark:bg-[#151518] p-12 text-center">
            <Volume2 className="w-8 h-8 mx-auto text-neutral-400 dark:text-[#666672] mb-3" />
            <p className="text-sm font-medium text-neutral-800 dark:text-[#ECECEF]">
              No audio or video rooms yet
            </p>
            <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-1">
              Create your first drop-in room for live studio sessions and huddles.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rooms.map((room) => {
              const participants = social.voiceRooms[room.id] || [];
              const isLive = participants.length > 0;
              const isUserInRoom = participants.some((p) => p.userId === social.currentUserId);

              return (
                <article
                  key={room.id}
                  data-testid={`room-card-${room.id}`}
                  className="flex flex-col justify-between rounded-2xl border border-neutral-200 dark:border-[#27272E] bg-[#FBFBFA] dark:bg-[#151518] hover:border-neutral-300 dark:hover:border-[#34343D] transition-colors p-5 space-y-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200/80 dark:border-[#27272E] flex items-center justify-center text-neutral-700 dark:text-[#ECECEF] shrink-0">
                          <Headphones className="w-4 h-4 text-[var(--accent)]" />
                        </span>
                        <div className="min-w-0">
                          <h2 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                            {room.name}
                          </h2>
                          <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] font-mono tabular-nums">
                            {isLive
                              ? `${participants.length} inside now`
                              : 'Quiet · Ready to start'}
                          </div>
                        </div>
                      </div>
                    </div>

                    {room.topic && (
                      <p className="text-xs leading-relaxed text-neutral-600 dark:text-[#9A9AA6] line-clamp-2">
                        {room.topic}
                      </p>
                    )}

                    {/* Active Participants List */}
                    <div className="pt-1">
                      {isLive ? (
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {participants.map((vp) => {
                              const user = social.users[vp.userId];
                              if (!user) return null;
                              return (
                                <button
                                  key={vp.userId}
                                  type="button"
                                  onClick={() => openUserProfile(user.id, false)}
                                  className="inline-flex items-center gap-1.5 pr-2.5 pl-1 py-1 rounded-full bg-white dark:bg-[#1C1C20] border border-neutral-200/80 dark:border-[#27272E] hover:border-[var(--accent)]/60 transition-colors"
                                >
                                  <UserAvatar
                                    user={user}
                                    size="xs"
                                    showStatus={false}
                                    ringSpeaking={vp.speaking && !vp.muted}
                                  />
                                  <span className="text-[11px] font-medium text-neutral-700 dark:text-[#ECECEF] max-w-[110px] truncate">
                                    {user.displayName.split(' ')[0]}
                                  </span>
                                  {vp.cameraOn && (
                                    <Video className="w-3 h-3 text-[var(--accent)] shrink-0" />
                                  )}
                                  {!vp.muted && (
                                    <Mic className="w-3 h-3 text-emerald-500 shrink-0" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-xs text-neutral-400 dark:text-[#666672] py-1">
                          <Users className="w-3.5 h-3.5" />
                          <span>Open studio room</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid={`drop-in-room-${room.id}`}
                    onClick={() => onJoinRoom(room)}
                    className={`w-full py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
                      isUserInRoom
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-neutral-900 dark:bg-[#ECECEF] text-white dark:text-[#111113] hover:opacity-90'
                    }`}
                  >
                    {isUserInRoom ? 'Return to Room' : 'Drop In'}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
