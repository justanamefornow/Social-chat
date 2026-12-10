export interface RandomMatchPersona {
  id: string;
  displayName: string;
  handle: string;
  location: string;
  accentColor: string;
  tagline: string;
  bio: string;
  interests: string[];
  avatarBg: string;
  initials: string;
  avatarUrl?: string;
  openers: string[];
  followUps: string[];
}

export interface RandomMatchResult {
  persona: RandomMatchPersona;
  sharedInterests: string[];
}

export const STRANGER_PERSONAS: RandomMatchPersona[] = [
  {
    id: 'stranger_sora',
    displayName: 'Sora Takahashi',
    handle: 'sora_arch',
    location: 'Kyoto · Night Owl',
    accentColor: '#3b82f6',
    tagline: 'Minimalist interfaces, Swiss typography, and late-night espresso.',
    bio: 'Independent interaction designer exploring calm local-first software and tactile print posters.',
    interests: ['design', 'typography', 'ui', 'architecture', 'coffee', 'minimalism', 'art'],
    avatarBg: 'linear-gradient(135deg, #1d4ed8 0%, #0f172a 100%)',
    initials: 'ST',
    openers: [
      'Hey! Caught you on a late design rabbit hole — what are you building or sketching tonight?',
      'Hello stranger! Always glad to match with someone who appreciates quiet craft. What brought you here?',
    ],
    followUps: [
      'That actually reminds me of Dieter Rams’ tenth principle — less, but better. Do you keep a swipe file or notebook for ideas like that?',
      'I love how tactile that sounds. Lately I have been obsessed with matte obsidian surfaces and low-glare reading layouts.',
      'Honestly, half my best projects started from a random 10-minute conversation just like this. Are you working on something personal right now?',
      'Totally agree. Have you noticed how fast tools change the way you think compared to bloated web apps?',
    ],
  },
  {
    id: 'stranger_julian',
    displayName: 'Julian Mercer',
    handle: 'jmercer_phil',
    location: 'Edinburgh · Bookshop Regular',
    accentColor: '#8b5cf6',
    tagline: 'Stoicism, philosophy of mind, and fountain pen marginalia.',
    bio: 'Essays on epistemology, digital gardens, and why slow thinking still wins.',
    interests: ['philosophy', 'writing', 'books', 'history', 'psychology', 'reading', 'stoicism'],
    avatarBg: 'linear-gradient(135deg, #6d28d9 0%, #1e1b4b 100%)',
    initials: 'JM',
    openers: [
      'Evening! I just closed a chapter on Borges’ Library of Babel — what idea has been living rent-free in your head lately?',
      'Hi there! Always up for a genuine conversation over small talk. What question are you mulling over today?',
    ],
    followUps: [
      'That is a genuinely sharp framing. It makes me wonder whether our tools shape our thoughts more than we admit.',
      'Interesting take — Wittgenstein had a similar riff on how language sets the boundaries of what we notice.',
      'Do you write your thoughts down to clarify them, or do you prefer hashing them out live in debate?',
      'I’d actually love to read more on that angle. Any essay or book you’d recommend?',
    ],
  },
  {
    id: 'stranger_maya',
    displayName: 'Maya Lin-Kovacs',
    handle: 'maya_synth',
    location: 'Berlin · Modular Studio',
    accentColor: '#10b981',
    tagline: 'Ambient tape loops, analog synths, and cinema soundtracks.',
    bio: 'Sound designer recording rain textures, modular patches, and lo-fi study sessions.',
    interests: ['music', 'synth', 'audio', 'film', 'cinema', 'lofi', 'sound', 'photography'],
    avatarBg: 'linear-gradient(135deg, #059669 0%, #064e3b 100%)',
    initials: 'ML',
    openers: [
      'Hey! Taking a breather between patching a warm ambient loop — what’s been on your headphones today?',
      'Hi stranger! Love matching with fellow creative folks. What track or film blew you away recently?',
    ],
    followUps: [
      'Ooh, great taste. There is something magical about warm analog imperfections compared to sterile perfection.',
      'I just sampled rain against a studio window and layered it under a Rhodes chord — instant focus energy.',
      'If your current week had a soundtrack album cover, what would it look like?',
      'Have you ever tried pairing a silent film or documentary with your own playlist? Weirdly inspiring.',
    ],
  },
  {
    id: 'stranger_devon',
    displayName: 'Devon Okafor',
    handle: 'devon_sys',
    location: 'Toronto · Systems Lab',
    accentColor: '#f59e0b',
    tagline: 'Local-first engines, Rust/TypeScript, and zero-latency apps.',
    bio: 'Building offline-capable personal software, CRDT sync experiments, and fast developer tools.',
    interests: ['coding', 'programming', 'tech', 'local-first', 'typescript', 'rust', 'ai', 'startups'],
    avatarBg: 'linear-gradient(135deg, #d97706 0%, #451a03 100%)',
    initials: 'DO',
    openers: [
      'Yo! Taking a break from debugging a tricky parser — what kind of code or projects are you tinkering with?',
      'Hey! Always cool running into another builder. What’s the most fun thing you shipped lately?',
    ],
    followUps: [
      'Nice! Zero-latency UI makes software feel like an instrument instead of a form.',
      'I’m a huge believer in local-first architectures — owning your files as plain Markdown or JSON just feels right.',
      'What’s your favorite stack right now when you just want to go from idea to working prototype in one evening?',
      'Haha I feel that deeply. Half of software engineering is removing complexity you thought you needed last week.',
    ],
  },
  {
    id: 'stranger_clara',
    displayName: 'Clara Moreau',
    handle: 'clara_film',
    location: 'Lyon · 35mm & Espresso',
    accentColor: '#ec4899',
    tagline: 'Street photography, travel journals, and coastal architecture.',
    bio: 'Shooting medium-format stills and writing quiet field notes from train windows.',
    interests: ['photography', 'travel', 'cinema', 'art', 'coffee', 'architecture', 'writing'],
    avatarBg: 'linear-gradient(135deg, #db2777 0%, #500724 100%)',
    initials: 'CM',
    openers: [
      'Salut! Just got a roll of Portra 400 back from the lab — where in the world are you chatting from?',
      'Hey there! What’s one place you visited that completely shifted your perspective?',
    ],
    followUps: [
      'I can already picture the lighting there! Blue hour makes almost any street look like a cinema still.',
      'Keeping a visual journal changes how closely you notice everyday details.',
      'If you could hop on a train tomorrow with just a notebook and camera, where would you head?',
      'That sounds wonderful — we should definitely trade notes if you want to stay in touch!',
    ],
  },
  {
    id: 'stranger_niko',
    displayName: 'Niko Petrenko',
    handle: 'niko_chess',
    location: 'Warsaw · Strategy & Tea',
    accentColor: '#06b6d4',
    tagline: 'Chess endgames, indie games, sci-fi worldbuilding, and oolong tea.',
    bio: 'Game systems tinkerer and avid reader of hard sci-fi and tabletop mechanics.',
    interests: ['gaming', 'chess', 'scifi', 'worldbuilding', 'coding', 'music', 'tea'],
    avatarBg: 'linear-gradient(135deg, #0891b2 0%, #164e63 100%)',
    initials: 'NP',
    openers: [
      'Hey! Just finished a wild blitz game and brewed some oolong — what do you nerd out about when nobody’s watching?',
      'Hello! Random match roulette paid off. Tell me your current favorite rabbit hole.',
    ],
    followUps: [
      'Oh that’s awesome — emergent systems where simple rules create deep outcomes are my absolute favorite.',
      'Have you noticed how the best indie games feel like someone’s personal sketchbook come alive?',
      'Respect! I’m always hunting for thoughtful recommendations — what would you put at #1 on your list?',
      'This has been a surprisingly great chat. Feel free to add me to DMs if you ever want to continue!',
    ],
  },
];

export function normalizeInterests(raw: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of raw) {
    const clean = tag.trim().toLowerCase().replace(/^#/, '');
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

/**
 * Picks the best matching stranger persona given user interest tags,
 * avoiding recently matched persona IDs when possible.
 */
export function pickStrangerMatch(
  userInterests: string[],
  excludeIds: string[] = [],
  randomSeed: number = Math.random()
): RandomMatchResult {
  const normalized = normalizeInterests(userInterests);
  const candidates = STRANGER_PERSONAS.filter((p) => !excludeIds.includes(p.id));
  const pool = candidates.length > 0 ? candidates : STRANGER_PERSONAS;

  if (normalized.length > 0) {
    const scored = pool.map((persona) => {
      const shared = normalized.filter((tag) =>
        persona.interests.some((pi) => pi.includes(tag) || tag.includes(pi))
      );
      return { persona, sharedInterests: shared };
    });

    const maxShared = Math.max(...scored.map((s) => s.sharedInterests.length));
    if (maxShared > 0) {
      const top = scored.filter((s) => s.sharedInterests.length === maxShared);
      const chosen = top[Math.floor(randomSeed * top.length) % top.length];
      return chosen;
    }
  }

  const chosen = pool[Math.floor(randomSeed * pool.length) % pool.length];
  return { persona: chosen, sharedInterests: [] };
}

export function getStrangerOpener(
  persona: RandomMatchPersona,
  sharedInterests: string[],
  seed: number = Math.random()
): string {
  const base = persona.openers[Math.floor(seed * persona.openers.length) % persona.openers.length];
  if (sharedInterests.length > 0) {
    return `Hey! Saw we both listed ${sharedInterests.map((t) => `#${t}`).join(', ')} — ${base.replace(/^(Hey!|Hello stranger!|Evening!|Hi there!|Hi stranger!|Yo!|Salut!|Hello!)\s*/i, '')}`;
  }
  return base;
}

export function generateStrangerReply(
  persona: RandomMatchPersona,
  userMessage: string,
  sharedInterests: string[],
  turnIndex: number
): string {
  const lower = userMessage.toLowerCase();

  if (/\b(hi|hello|hey|yo|sup|howdy)\b/.test(lower) && userMessage.trim().length < 28) {
    if (sharedInterests.length > 0) {
      return `Hey! Great to meet you — what got you into ${sharedInterests[0]}?`;
    }
    return `Hey! Good to meet you. ${persona.tagline} What are you up to today?`;
  }

  if (/\b(where|from|city|country)\b/.test(lower)) {
    return `I'm based in ${persona.location.split('·')[0].trim()} right now! How about you?`;
  }

  if (/\b(name|who are you)\b/.test(lower)) {
    return `I'm ${persona.displayName} (@${persona.handle}) — ${persona.bio}`;
  }

  if (/\b(music|song|album|lofi|synth)\b/.test(lower)) {
    return `Good soundtracks change everything. Lately I've been looping warm ambient piano and muted analog synths while reading.`;
  }

  if (/\b(code|coding|dev|build|app|software|typescript|rust)\b/.test(lower)) {
    return `Love hearing what people are building! Local-first, ultra-fast tools with clean keyboard shortcuts always win me over.`;
  }

  if (/\b(book|read|philosophy|idea|think)\b/.test(lower)) {
    return `That's a fascinating rabbit hole. Do you take structured notes on what you read, or let ideas connect organically over time?`;
  }

  if (/\b(bye|gotta go|see ya|later)\b/.test(lower)) {
    return `Was really cool crossing paths! Hit "Add Friend" above if you ever want to continue this in DMs.`;
  }

  return persona.followUps[turnIndex % persona.followUps.length];
}
