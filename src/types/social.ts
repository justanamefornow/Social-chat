export type UserStatus = 'online' | 'idle' | 'dnd' | 'offline';

export interface MediaComment {
  id: string;
  authorId: string;
  content: string;
  createdAt: string;
}

export interface ProfilePost {
  id: string;
  authorId: string;
  mediaUrl: string;
  mediaType: 'image' | 'gif';
  caption: string;
  tags: string[];
  createdAt: string;
  likedBy: string[];
  comments: MediaComment[];
}

export interface ProfileVideo {
  id: string;
  authorId: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  videoUrl?: string; // Optional user-uploaded data URL / blob URL
  duration: string;
  views: number;
  createdAt: string;
  likedBy: string[];
  comments: MediaComment[];
}

export interface StatusHistoryEntry {
  id: string;
  text: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  displayName: string;
  handle: string;
  avatar: string; // Image URL / data URL or initials fallback
  banner: string; // CSS gradient or image URL
  status: UserStatus;
  customStatus: string;
  statusHistory?: StatusHistoryEntry[];
  bio: string;
  studyInterests?: string[];
  isBot?: boolean;
  botId?: string;
  pinnedPageIds: string[];
  posts: ProfilePost[];
  videos: ProfileVideo[];
  friendIds: string[];
  followerIds?: string[];
  followingIds?: string[];
}

export type RolePermission =
  | 'ADMIN'
  | 'MANAGE_CHANNELS'
  | 'MANAGE_WORKSPACES'
  | 'MANAGE_BOTS'
  | 'SEND_MEDIA'
  | 'EDIT_SERVER_WEBSITE';

export interface ServerRole {
  id: string;
  name: string;
  color: string;
  permissions: RolePermission[];
  position: number;
}

export type ChannelType = 'text' | 'democratic' | 'workspace' | 'media' | 'voice';

export interface ChannelCategory {
  id: string;
  name: string;
  collapsed: boolean;
  order: number;
}

export interface ServerChannel {
  id: string;
  serverId: string;
  categoryId: string;
  name: string;
  type: ChannelType;
  topic?: string;
  isPublic?: boolean; // Visible in Global Feed under Deliberative / Polls
  banner?: string; // Customizable banner for Democratic Chat community header
  icon?: string; // Custom emoji/icon for Democratic Chat community header
  rules?: string; // Community rules / charter markdown for Democratic Chat
  order: number;
  rootPageId?: string; // For 'workspace' channels
  scratchpadPageId?: string; // For 'voice' huddle channels
  unreadCount?: number;
}

export type ForumSortMode = 'hot' | 'top' | 'new' | 'controversial';

export interface ForumAward {
  emoji: string;
  count: number;
}

export interface ForumPollOption {
  id: string;
  label: string;
  votes: string[];
}

export interface ForumPoll {
  question: string;
  options: ForumPollOption[];
  quorum: number;
  closesLabel?: string;
}

export type CommentStance = 'for' | 'against' | 'neutral';

export interface ForumComment {
  id: string;
  authorId: string;
  content: string;
  stance?: CommentStance;
  createdAt: string;
  upvotes: string[];
  downvotes: string[];
  replies: ForumComment[];
}

export interface ForumPost {
  id: string;
  channelId: string;
  authorId: string;
  title: string;
  content: string;
  flair: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'gif' | 'video';
  poll?: ForumPoll;
  upvotes: string[];
  downvotes: string[];
  awards: ForumAward[];
  comments: ForumComment[];
  createdAt: string;
  savedToWorkspace?: boolean;
}

export interface MediaGalleryItem {
  id: string;
  channelId: string;
  authorId: string;
  title: string;
  caption: string;
  mediaUrl: string;
  mediaType: 'image' | 'gif' | 'video';
  tags: string[];
  createdAt: string;
  likedBy: string[];
  comments: MediaComment[];
}

export interface VoiceParticipant {
  userId: string;
  muted: boolean;
  deafened: boolean;
  cameraOn: boolean;
  screenSharing: boolean;
  speaking: boolean;
}

export interface MessageAttachment {
  id: string;
  type: 'image' | 'gif' | 'video' | 'file';
  url: string;
  name: string;
  mimeType?: string;
}

export interface EmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

export interface PollOption {
  id: string;
  label: string;
  votes: string[];
}

export interface MessageEmbed {
  title?: string;
  description?: string;
  color?: string;
  author?: { name: string; icon?: string };
  fields?: EmbedField[];
  thumbnailUrl?: string;
  imageUrl?: string;
  footer?: string;
  pollData?: {
    question: string;
    options: PollOption[];
  };
}

export interface MessageComponent {
  id: string;
  kind: 'button' | 'select';
  label?: string;
  style?: 'primary' | 'secondary' | 'success' | 'danger';
  customId: string;
  emoji?: string;
  options?: { label: string; value: string; description?: string }[];
}

export interface MessageReaction {
  emoji: string;
  userIds: string[];
}

export interface ChatMessage {
  id: string;
  conversationId: string; // channelId or dmId
  authorId: string;
  content: string;
  createdAt: string;
  editedAt?: string;
  replyToId?: string;
  threadParentId?: string;
  reactions: MessageReaction[];
  pinned?: boolean;
  attachments: MessageAttachment[];
  embeds?: MessageEmbed[];
  components?: MessageComponent[];
  savedToWorkspace?: boolean;
  embeddedDatabaseId?: string;
  embeddedWhiteboard?: import('./workspace').WhiteboardData;
}

export interface DirectConversation {
  id: string;
  kind: 'dm' | 'group';
  name?: string;
  participantIds: string[];
  unreadCount: number;
  lastActivityAt: string;
}

export interface CustomEmoji {
  id: string;
  name: string;
  symbol: string;
  imageUrl?: string;
}

export interface GifPreset {
  id: string;
  title: string;
  tags: string[];
  url: string;
  isCustom?: boolean;
}

export interface BotCommandArg {
  name: string;
  description: string;
  type: 'string' | 'user' | 'channel' | 'choice';
  required?: boolean;
  choices?: string[];
}

export type BotCommandActionType =
  | 'builtin_wiki'
  | 'builtin_capture'
  | 'builtin_summarize'
  | 'builtin_poll'
  | 'builtin_roll'
  | 'builtin_quest'
  | 'custom_reply'
  | 'custom_embed'
  | 'custom_add_db_row';

export interface BotSlashCommand {
  name: string;
  description: string;
  args: BotCommandArg[];
  actionType: BotCommandActionType;
  responseTemplate?: string;
  embedTitle?: string;
  embedColor?: string;
  targetDatabaseId?: string;
}

export type BotEventType =
  | 'MESSAGE_CREATE'
  | 'REACTION_ADD'
  | 'INTERACTION_CREATE'
  | 'DATABASE_ITEM_UPDATED';

export interface BotEventListener {
  id: string;
  event: BotEventType;
  triggerKeyword?: string;
  targetChannelId?: string;
  actionTemplate: string;
  enabled: boolean;
}

export interface BotDefinition {
  id: string;
  serverId: string;
  name: string;
  handle: string;
  avatar: string;
  description: string;
  enabled: boolean;
  builtIn?: boolean;
  commands: BotSlashCommand[];
  listeners: BotEventListener[];
}

export interface Server {
  id: string;
  name: string;
  shortCode: string;
  handle?: string;
  isPublicAccount?: boolean;
  followerIds?: string[];
  websitePageId?: string;
  websiteTagline?: string;
  websitePublished?: boolean;
  icon: string;
  accentColor: string;
  banner: string;
  description: string;
  ownerId: string;
  roles: ServerRole[];
  memberRoles: Record<string, string[]>; // userId -> roleIds
  categories: ChannelCategory[];
  channels: ServerChannel[];
  customEmojis: CustomEmoji[];
  botIds: string[];
}

export interface FeedPost {
  id: string;
  authorType: 'user' | 'server';
  authorId: string;
  title?: string;
  caption: string;
  mediaUrl?: string;
  videoUrl?: string;
  mediaType: 'image' | 'gif' | 'video' | 'short' | 'none';
  aspectRatio?: '16:9' | '9:16' | '3:4' | '4:5' | '1:1';
  duration?: string;
  views?: number;
  soundTrack?: string;
  category?: string;
  tags: string[];
  createdAt: string;
  likedBy: string[];
  bookmarkedBy: string[];
  comments: MediaComment[];
}

export interface StatusUpdate {
  id: string;
  authorType: 'user' | 'server';
  authorId: string;
  emoji: string;
  text: string;
  activityTag?: string; // e.g., "Reading: Epistemology", "Building: WikiGraph"
  mediaUrl?: string;
  mediaType?: 'image' | 'gif';
  createdAt: string;
  likedBy: string[];
}

export type LearningDisciplineId =
  | 'philosophy'
  | 'maths_science'
  | 'health_psychology'
  | 'law_politics'
  | 'history_culture'
  | 'design_craft';

export interface LearningLesson {
  id: string;
  title: string;
  icon: string;
  estimatedMinutes: number;
  summary: string;
  markdownContent: string;
  linkedNodeIds?: string[];
}

export interface LearningArticle {
  id: string;
  disciplineId: LearningDisciplineId;
  kind: 'course' | 'wiki';
  title: string;
  subtitle: string;
  icon: string;
  author: string;
  updatedAt: string;
  tags: string[];
  summary: string;
  markdownContent: string;
  difficulty?: 'Foundational' | 'Intermediate' | 'Advanced';
  lessons?: LearningLesson[];
  linkedIds: string[];
  sourceNotionId?: string;
}

export interface LearningDiscipline {
  id: LearningDisciplineId;
  name: string;
  icon: string;
  accentColor: string;
  description: string;
  overviewMarkdown: string;
}

export type LearningProposalType =
  | 'update_existing'
  | 'adapt_section'
  | 'new_course_article';

export interface ProposalSource {
  id: string;
  title: string;
  reference: string; // URL, Book, or DOI
  note: string;
}

export interface LearningProposal {
  id: string;
  proposalType: LearningProposalType;
  disciplineId: LearningDisciplineId;
  targetItemId?: string;
  targetTitle: string;
  authorName: string;
  bodyMarkdown: string;
  sources: ProposalSource[];
  status: 'Pending Review' | 'Synced to Notion' | 'Local Queue Only';
  notionPageId?: string;
  notionSyncMessage?: string;
  createdAt: string;
}

export interface NotionBridgeConfig {
  apiKey: string;
  proxyUrl: string;
  wikiDatabaseId: string;
  proposalsDatabaseId: string;
  lastSyncedAt?: string;
  lastStatus?: string;
}

export interface TrajectoryMilestone {
  id: string;
  quarter: string;
  title: string;
  status: 'Shipped' | 'In Progress' | 'Planned';
  description: string;
}

export interface OfficialProject {
  id: string;
  name: string;
  icon: string;
  status: string;
  summary: string;
}

export interface AboutTrajectoryData {
  missionTitle: string;
  missionBody: string;
  manifestoPoints: string[];
  milestones: TrajectoryMilestone[];
  projects: OfficialProject[];
}

export interface LearningComment {
  id: string;
  authorId: string;
  content: string;
  createdAt: string;
  reactions: { emoji: string; userIds: string[] }[];
  replies: LearningComment[];
}

export type LearningDepthPreference = 'any' | 'Foundational' | 'Intermediate' | 'Advanced';
export type LearningSessionLength = 'any' | 'quick' | 'focused' | 'deep';
export type LearningFormatPreference = 'all' | 'course' | 'wiki';
export type LearningPaceStyle = 'plain' | 'balanced' | 'academic';

export interface LearnerProfileMetrics {
  age?: number | null;
  depth: LearningDepthPreference;
  sessionLength: LearningSessionLength;
  format: LearningFormatPreference;
  paceStyle: LearningPaceStyle;
  strictFilter: boolean;
  autofilledFromAge?: boolean;
}

export interface LearningState {
  activeViewMode: 'library' | 'reader' | 'wikigraph';
  activeDisciplineId: LearningDisciplineId;
  activeItemId: string;
  activeLessonId: string | null;
  completedLessonIds: string[];
  disciplines: LearningDiscipline[];
  items: LearningArticle[];
  proposals: LearningProposal[];
  comments?: Record<string, LearningComment[]>;
  welcomeBannerCollapsed?: boolean;
  selectedSubjects?: string[];
  learnerIntro?: string;
  learnerMetrics?: LearnerProfileMetrics;
}

export type ActiveSpaceMode = 'private' | 'dm' | 'learning' | 'server';

export type SpaceSection = 'home' | 'discuss' | 'workspaces' | 'media' | 'rooms';

export type FeedFilterMode =
  | 'all'
  | 'following'
  | 'statuses'
  | 'servers'
  | 'deliberative'
  | 'pins'
  | 'photos'
  | 'videos'
  | 'shorts'
  | 'saved';

export type PollsViewMode = 'commentary' | 'democratic';
export type PoliticalScope = 'national' | 'municipal' | 'charter' | 'economic';

export interface PoliticalBallotOption {
  id: string;
  label: string;
  partyOrSponsor?: string;
  summary?: string;
  votes: string[]; // userIds
}

export interface PoliticalBallotMeasure {
  id: string;
  code: string; // e.g., "Measure 24-A"
  title: string;
  scope: PoliticalScope;
  ballotType: 'referendum' | 'election' | 'ranked';
  summary: string;
  proBrief: string;
  conBrief: string;
  fiscalImpact: string;
  quorum: number;
  closesLabel: string;
  sponsorId: string;
  options: PoliticalBallotOption[];
  rankedVotes?: Record<string, string[]>; // userId -> ordered optionIds
  receipts?: Record<string, string>; // userId -> confirmation hash
  createdAt: string;
}

export type GameGenre =
  | 'Adventure'
  | 'Strategy'
  | 'Mystery'
  | 'Indie RPG'
  | 'Co-op'
  | 'Puzzle';

export type GameLayoutMode = 'grouped' | 'grid' | 'list';

export interface GameEntry {
  id: string;
  title: string;
  tagline: string;
  description: string;
  genre: GameGenre;
  platforms: ('Web' | 'Desktop' | 'Mobile' | 'Console')[];
  coverUrl?: string;
  accentGradient: string;
  creatorId: string;
  studioName: string;
  releaseStatus: 'New Release' | 'Early Access' | 'Playtest Open' | 'Jam Winner';
  isFeatured?: boolean;
  seekingHelpRoles?: string[]; // e.g. ["Sound Designer", "Playtesters"]
  rating: number;
  playersCount: number;
  likedBy: string[];
  involvedUserIds: string[];
  tags: string[];
  createdAt: string;
}

export type BoardListingType =
  | 'product'
  | 'service'
  | 'server_recruiting'
  | 'bounty';

export interface BoardListing {
  id: string;
  type: BoardListingType;
  title: string;
  subtitle: string;
  description: string;
  priceLabel: string; // e.g. "$140", "$85/hr", "Equity / Rev-share", "Open Volunteer"
  authorId: string;
  serverId?: string; // populated when a Server/Space markets itself
  coverUrl?: string;
  tags: string[];
  locationOrDelivery: string;
  savedBy: string[];
  inquiriesCount: number;
  createdAt: string;
}

export type JobIndustry =
  | 'Design & Product'
  | 'Software & Engineering'
  | 'Creative & Media'
  | 'Games & Interactive'
  | 'Research & Civic'
  | 'Writing & Community'
  | 'Operations & Support';

export type JobExperienceLevel =
  | 'Entry / Junior'
  | 'Mid-Level'
  | 'Senior'
  | 'Lead / Co-Founder'
  | 'Intern / Apprentice'
  | 'Flexible / Gig';

export type JobCommitmentType =
  | 'Full-Time'
  | 'Part-Time'
  | 'Contract'
  | 'Gig / Flexible'
  | 'Co-Founder';

export type WorkDayKey = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
export type WorkShiftKey = 'Morning' | 'Afternoon' | 'Evening';

export interface JobPreferences {
  industries: JobIndustry[];
  experienceLevels: JobExperienceLevel[];
  commitments: JobCommitmentType[];
  remoteMode: 'Remote' | 'Hybrid' | 'On-Site' | 'Any';
  weeklyCapacityHours: number;
  respectPreferencesInDeck: boolean;
}

export interface JobContract {
  id: string;
  matchId?: string;
  cardId?: string;
  title: string;
  organization: string;
  counterpartyName: string;
  industry: JobIndustry;
  compensation: string;
  commitment: JobCommitmentType;
  hoursPerWeek: number;
  startDate: string;
  scopeOfWork: string;
  paymentTerms: string;
  termsSummary: string;
  status: 'Pending Signature' | 'Signed & Active' | 'Paused';
  signedByName?: string;
  signedAt?: string;
  documentCode?: string;
  savedToJournal?: boolean;
  createdAt: string;
}

export interface JobCard {
  id: string;
  kind: 'role' | 'talent';
  title: string;
  organization: string;
  industry: JobIndustry;
  experienceLevel: JobExperienceLevel;
  location: string;
  compensation: string;
  commitment: JobCommitmentType;
  hoursPerWeek: number;
  summary: string;
  highlights: string[];
  skills: string[];
  contactUserId: string;
  serverId?: string;
  accentColor: string;
  mutualInterest: boolean; // simulates recruiter/candidate already interested for instant matching
}

export interface InterviewMessage {
  id: string;
  sender: 'me' | 'them';
  text: string;
  createdAt: string;
}

export interface JobMatch {
  id: string;
  cardId: string;
  matchedAt: string;
  stage: 'Matched' | 'Interview Scheduled' | 'Live Interview' | 'Offer Extended' | 'Contract Signed';
  scheduledSlot?: string;
  interviewNotes: string;
  messages: InterviewMessage[];
}

export interface CvExperience {
  id: string;
  role: string;
  company: string;
  period: string;
  summary: string;
}

export interface UserCvProfile {
  fullName: string;
  headline: string;
  location: string;
  availability: string;
  desiredRate: string;
  summary: string;
  skills: string[];
  experiences: CvExperience[];
  education: string;
  portfolioUrl: string;
  updatedAt: string;
}

export interface JobsHubState {
  activeTab: 'discover' | 'matches' | 'contracts' | 'cv';
  discoverKind: 'role' | 'talent';
  cards: JobCard[];
  likedIds: string[];
  passedIds: string[];
  superLikedIds: string[];
  matches: JobMatch[];
  activeMatchId: string | null;
  cv: UserCvProfile;
  preferences?: JobPreferences;
  contracts?: JobContract[];
  activeContractId?: string | null;
  weeklyAvailability?: Record<WorkDayKey, WorkShiftKey[]>;
  selectedTags?: string[];
}

export interface NetworkProfile {
  id: string;
  userId?: string;
  displayName: string;
  handle: string;
  age?: number;
  role: string;
  bio: string;
  lookingFor: string;
  area: string;
  city: string;
  distanceKm: number;
  isNearby: boolean;
  online: boolean;
  lastActiveLabel: string;
  avatarUrl?: string;
  avatarBg: string;
  interests: string[];
  spaceIds?: string[];
}

export interface NetworkingState {
  savedOptions: string[];
  locationFilterEnabled: boolean;
  maxDistanceKm: number | null;
  selectedArea: string;
  sortBy: 'nearest' | 'interests' | 'online';
  onlineOnly: boolean;
  wavedProfileIds: string[];
  profiles: NetworkProfile[];
}

export type BroadcastCategory =
  | 'All'
  | 'Tech & Craft'
  | 'Civic & Philosophy'
  | 'Music & Synths'
  | 'Culture & Film'
  | 'Indie Games';

export interface LiveChatMessage {
  id: string;
  authorName: string;
  authorHandle: string;
  authorColor: string;
  text: string;
  createdAt: string;
  badge?: string;
}

export interface LiveStreamEntry {
  id: string;
  title: string;
  hostName: string;
  hostHandle: string;
  hostUserId?: string;
  category: Exclude<BroadcastCategory, 'All'>;
  status: 'live' | 'scheduled' | 'replay';
  viewerCount: number;
  thumbnailUrl: string;
  description: string;
  tags: string[];
  startedLabel: string;
  isVisualPodcast?: boolean;
  chatMessages: LiveChatMessage[];
}

export interface PodcastChapter {
  id: string;
  timeSec: number;
  label: string;
}

export interface PodcastEpisode {
  id: string;
  showId: string;
  episodeNumber: number;
  title: string;
  summary: string;
  durationSec: number;
  publishedLabel: string;
  hasVideo: boolean;
  videoPreviewUrl?: string;
  chapters: PodcastChapter[];
  likedBy: string[];
}

export interface PodcastShow {
  id: string;
  title: string;
  hostName: string;
  hostHandle: string;
  category: Exclude<BroadcastCategory, 'All'>;
  format: 'video_podcast' | 'audio_podcast';
  coverUrl: string;
  description: string;
  subscriberCount: number;
  frequencyLabel: string;
  tags: string[];
  episodes: PodcastEpisode[];
}

export interface BroadcastState {
  activeTab: 'live' | 'podcasts' | 'videos' | 'subscriptions';
  selectedCategory: BroadcastCategory;
  activeStreamId: string | null;
  activeShowId: string | null;
  activeEpisodeId: string | null;
  isPlaying: boolean;
  playbackProgressSec: number;
  playbackSpeed: 1 | 1.25 | 1.5 | 2;
  playerMode: 'audio' | 'video';
  queueEpisodeIds: string[];
  followedShowIds: string[];
  followedStreamIds: string[];
  streams: LiveStreamEntry[];
  shows: PodcastShow[];
}

export type PolicyCategory =
  | 'Housing & Transit'
  | 'Economy & Labor'
  | 'Digital Rights'
  | 'Climate & Energy'
  | 'Education & Health'
  | 'Civic Reform';

export type PolicyItemKind = 'idea' | 'policy' | 'package';

export interface PolicyComment {
  id: string;
  authorId: string;
  authorName: string;
  verified: boolean;
  content: string;
  stance?: CommentStance;
  createdAt: string;
}

export interface PolicyWallItem {
  id: string;
  kind: PolicyItemKind;
  partyId: string;
  authorId: string;
  authorName: string;
  verifiedAuthor: boolean;
  title: string;
  summary: string;
  bulletPoints: string[];
  category: PolicyCategory;
  upvotes: string[];
  downvotes: string[];
  repostedByUserIds: string[];
  repostedByPartyIds: string[];
  repostOfId?: string;
  comments: PolicyComment[];
  createdAt: string;
}

export interface PoliticalParty {
  id: string;
  name: string;
  handle: string;
  emblem: string;
  accentColor: string;
  tagline: string;
  charter: string;
  founderId: string;
  founderName: string;
  verified: boolean;
  memberIds: string[];
  focusAreas: PolicyCategory[];
  createdAt: string;
}

export interface VerifiedPoliticalThread {
  id: string;
  title: string;
  body: string;
  category: PolicyCategory;
  authorId: string;
  authorName: string;
  verifiedAuthor: boolean;
  linkedPartyId?: string;
  upvotes: string[];
  downvotes: string[];
  comments: PolicyComment[];
  createdAt: string;
}

export interface DemocracyState {
  activeTab: 'mandate' | 'parties' | 'threads' | 'ballots';
  activePartyId: string | null;
  selectedCategory: PolicyCategory | 'All';
  selectedPolicyKind: PolicyItemKind | 'all';
  isCurrentUserVerified: boolean;
  verifiedBadgeId: string;
  parties: PoliticalParty[];
  policyItems: PolicyWallItem[];
  threads: VerifiedPoliticalThread[];
}

export interface SocialState {
  socialModeActive: boolean;
  keepRailInPrivate: boolean;
  activeSpace: ActiveSpaceMode;
  activeServerId: string | null;
  activeServerView?: 'channel' | 'website';
  activeSpaceSection?: SpaceSection;
  activeChannelId: string | null;
  activeDmId: string | null;
  dmSubView:
    | 'chat'
    | 'friends'
    | 'feed'
    | 'statuses'
    | 'broadcast'
    | 'polls'
    | 'democracy'
    | 'gaming'
    | 'board'
    | 'jobs'
    | 'network'
    | 'random';
  feedFilter?: FeedFilterMode;
  feedTagFilter?: string | null;
  pollsViewMode?: PollsViewMode;
  pollsCommunityFilter?: string | null;
  pollsTypeFilter?: 'all' | 'polls' | 'proposals' | 'debates';
  politicalScopeFilter?: PoliticalScope | 'all';
  politicalMeasures?: PoliticalBallotMeasure[];
  politicalDelegates?: Record<string, string>;
  broadcast?: BroadcastState;
  democracy?: DemocracyState;
  games?: GameEntry[];
  gameGenreFilter?: GameGenre | 'All';
  boardListings?: BoardListing[];
  boardVisibleTypes?: BoardListingType[];
  jobsHub?: JobsHubState;
  networking?: NetworkingState;
  unpinnedServerIds?: string[];
  currentUserId: string;
  users: Record<string, UserProfile>;
  servers: Record<string, Server>;
  serverOrder: string[];
  dms: Record<string, DirectConversation>;
  messages: Record<string, ChatMessage[]>;
  forumPosts: Record<string, ForumPost[]>;
  mediaItems: Record<string, MediaGalleryItem[]>;
  feedPosts: FeedPost[];
  statuses: StatusUpdate[];
  voiceRooms: Record<string, VoiceParticipant[]>;
  bots: Record<string, BotDefinition>;
  gifLibrary: GifPreset[];
  learning: LearningState;
  aboutTrajectory: AboutTrajectoryData;
  quickChatOpen: boolean;
  quickChatTargetId: string | null;
  memberListOpen: boolean;
  activeThreadMessageId: string | null;
  activeProfileUserId: string | null;
  activeServerProfileId: string | null;
  profileFullPage: boolean;
  serverSettingsServerId: string | null;
}
