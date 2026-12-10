export type FluentEmojiCategory =
  | 'Smileys'
  | 'Gestures'
  | 'Objects'
  | 'Nature'
  | 'Symbols'
  | 'Activities'
  | 'Food';

export interface FluentEmojiEntry {
  char: string;
  name: string;
  category: FluentEmojiCategory;
  repoCategory: string;
  fileName: string;
  keywords: string[];
}

export const FLUENT_EMOJI_CATEGORIES: { id: FluentEmojiCategory; label: string; icon: string }[] = [
  { id: 'Smileys', label: 'Smileys', icon: '😀' },
  { id: 'Gestures', label: 'Gestures', icon: '👋' },
  { id: 'Objects', label: 'Objects', icon: '📄' },
  { id: 'Nature', label: 'Nature', icon: '🌿' },
  { id: 'Symbols', label: 'Symbols', icon: '✨' },
  { id: 'Activities', label: 'Activities', icon: '🎯' },
  { id: 'Food', label: 'Food', icon: '☕' },
];

const RAW_BASE =
  'https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis';
const JSDELIVR_BASE =
  'https://cdn.jsdelivr.net/gh/Tarikul-Islam-Anik/Animated-Fluent-Emojis@master/Emojis';

export const FLUENT_EMOJI_LIST: FluentEmojiEntry[] = [
  // ================= SMILEYS (34) =================
  { char: '😀', name: 'Grinning Face', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Grinning Face', keywords: ['happy', 'smile', 'joy'] },
  { char: '😃', name: 'Grinning Face with Big Eyes', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Grinning Face with Big Eyes', keywords: ['happy', 'smile'] },
  { char: '😄', name: 'Grinning Face with Smiling Eyes', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Grinning Face with Smiling Eyes', keywords: ['happy', 'laugh'] },
  { char: '😁', name: 'Beaming Face', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Beaming Face with Smiling Eyes', keywords: ['grin', 'happy'] },
  { char: '😆', name: 'Grinning Squinting Face', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Grinning Squinting Face', keywords: ['laugh', 'haha', 'lol'] },
  { char: '😂', name: 'Face with Tears of Joy', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Face with Tears of Joy', keywords: ['lol', 'laugh', 'cry', 'funny'] },
  { char: '🤣', name: 'Rolling on the Floor Laughing', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Rolling on the Floor Laughing', keywords: ['rofl', 'lmao', 'funny'] },
  { char: '😊', name: 'Smiling Face', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Smiling Face with Smiling Eyes', keywords: ['blush', 'warm', 'nice'] },
  { char: '😇', name: 'Smiling Face with Halo', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Smiling Face with Halo', keywords: ['angel', 'innocent'] },
  { char: '😉', name: 'Winking Face', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Winking Face', keywords: ['wink', 'flirt'] },
  { char: '😍', name: 'Heart Eyes', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Smiling Face with Heart-Eyes', keywords: ['love', 'adore', 'heart'] },
  { char: '🥰', name: 'Smiling Face with Hearts', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Smiling Face with Hearts', keywords: ['love', 'affection'] },
  { char: '🤩', name: 'Star-Struck', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Star-Struck', keywords: ['wow', 'amazed', 'star'] },
  { char: '😎', name: 'Smiling Face with Sunglasses', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Smiling Face with Sunglasses', keywords: ['cool', 'chill'] },
  { char: '🤓', name: 'Nerd Face', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Nerd Face', keywords: ['geek', 'study', 'research'] },
  { char: '🧐', name: 'Face with Monocle', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Face with Monocle', keywords: ['inspect', 'curious', 'research'] },
  { char: '🤔', name: 'Thinking Face', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Thinking Face', keywords: ['hmm', 'think', 'wonder'] },
  { char: '🫡', name: 'Saluting Face', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Saluting Face', keywords: ['respect', 'yes', 'roger'] },
  { char: '🤯', name: 'Exploding Head', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Exploding Head', keywords: ['mindblown', 'wow', 'shock'] },
  { char: '😮', name: 'Face with Open Mouth', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Face with Open Mouth', keywords: ['surprise', 'wow'] },
  { char: '🥳', name: 'Partying Face', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Partying Face', keywords: ['celebrate', 'party', 'congrats'] },
  { char: '😌', name: 'Relieved Face', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Relieved Face', keywords: ['calm', 'peace', 'zen'] },
  { char: '😴', name: 'Sleeping Face', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Sleeping Face', keywords: ['sleep', 'tired', 'zzz'] },
  { char: '😢', name: 'Crying Face', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Crying Face', keywords: ['sad', 'tear'] },
  { char: '😭', name: 'Loudly Crying Face', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Loudly Crying Face', keywords: ['sob', 'cry'] },
  { char: '😤', name: 'Face with Steam From Nose', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Face with Steam From Nose', keywords: ['determined', 'triumph'] },
  { char: '😡', name: 'Enraged Face', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Enraged Face', keywords: ['angry', 'mad'] },
  { char: '😱', name: 'Face Screaming in Fear', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Face Screaming in Fear', keywords: ['shock', 'omg'] },
  { char: '🫠', name: 'Melting Face', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Melting Face', keywords: ['melt', 'hot', 'sarcasm'] },
  { char: '🫣', name: 'Face with Peeking Eye', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Face with Peeking Eye', keywords: ['peek', 'shy'] },
  { char: '👻', name: 'Ghost', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Ghost', keywords: ['spooky', 'boo'] },
  { char: '🤖', name: 'Robot', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Robot', keywords: ['bot', 'ai', 'automation'] },
  { char: '👽', name: 'Alien', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Alien', keywords: ['space', 'ufo'] },
  { char: '💀', name: 'Skull', category: 'Smileys', repoCategory: 'Smilies', fileName: 'Skull', keywords: ['dead', 'funny'] },

  // ================= GESTURES (22) =================
  { char: '👋', name: 'Waving Hand', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Waving Hand', keywords: ['hello', 'hi', 'bye', 'wave'] },
  { char: '👍', name: 'Thumbs Up', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Thumbs Up', keywords: ['like', 'yes', 'approve', 'upvote'] },
  { char: '👎', name: 'Thumbs Down', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Thumbs Down', keywords: ['dislike', 'no', 'downvote'] },
  { char: '👏', name: 'Clapping Hands', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Clapping Hands', keywords: ['applause', 'bravo', 'congrats'] },
  { char: '🙌', name: 'Raising Hands', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Raising Hands', keywords: ['hooray', 'celebrate'] },
  { char: '🙏', name: 'Folded Hands', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Folded Hands', keywords: ['thanks', 'please', 'grateful'] },
  { char: '🤝', name: 'Handshake', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Handshake', keywords: ['deal', 'agree', 'collab'] },
  { char: '✌️', name: 'Victory Hand', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Victory Hand', keywords: ['peace', 'win'] },
  { char: '🤞', name: 'Crossed Fingers', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Crossed Fingers', keywords: ['luck', 'hope'] },
  { char: '👌', name: 'OK Hand', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'OK Hand', keywords: ['ok', 'perfect'] },
  { char: '🫡', name: 'Salute', category: 'Gestures', repoCategory: 'Smilies', fileName: 'Saluting Face', keywords: ['salute', 'respect'] },
  { char: '💪', name: 'Flexed Biceps', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Flexed Biceps', keywords: ['strong', 'power', 'workout'] },
  { char: '🫶', name: 'Heart Hands', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Heart Hands', keywords: ['love', 'appreciate'] },
  { char: '✍️', name: 'Writing Hand', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Writing Hand', keywords: ['write', 'notes', 'journal'] },
  { char: '👀', name: 'Eyes', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Eyes', keywords: ['look', 'watch', 'review'] },
  { char: '🧠', name: 'Brain', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Brain', keywords: ['smart', 'mind', 'ideas', 'knowledge'] },
  { char: '☝️', name: 'Index Pointing Up', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Index Pointing Up', keywords: ['point', 'idea', 'note'] },
  { char: '👉', name: 'Backhand Index Pointing Right', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Backhand Index Pointing Right', keywords: ['right', 'next'] },
  { char: '🤙', name: 'Call Me Hand', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Call Me Hand', keywords: ['chill', 'hang loose'] },
  { char: '🤘', name: 'Sign of the Horns', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Sign of the Horns', keywords: ['rock', 'music'] },
  { char: '✊', name: 'Raised Fist', category: 'Gestures', repoCategory: 'Hand gestures', fileName: 'Raised Fist', keywords: ['solidarity', 'power'] },
  { char: '🎉', name: 'Party Popper', category: 'Gestures', repoCategory: 'Activities', fileName: 'Party Popper', keywords: ['celebrate', 'tada', 'launch'] },

  // ================= OBJECTS (38) =================
  { char: '📄', name: 'Page Facing Up', category: 'Objects', repoCategory: 'Objects', fileName: 'Page Facing Up', keywords: ['doc', 'page', 'note', 'file'] },
  { char: '📝', name: 'Memo', category: 'Objects', repoCategory: 'Objects', fileName: 'Memo', keywords: ['write', 'note', 'edit'] },
  { char: '🗒️', name: 'Spiral Notepad', category: 'Objects', repoCategory: 'Objects', fileName: 'Spiral Notepad', keywords: ['scratchpad', 'notes'] },
  { char: '📒', name: 'Ledger', category: 'Objects', repoCategory: 'Objects', fileName: 'Ledger', keywords: ['notebook', 'book'] },
  { char: '📚', name: 'Books', category: 'Objects', repoCategory: 'Objects', fileName: 'Books', keywords: ['wiki', 'library', 'study', 'reading'] },
  { char: '📖', name: 'Open Book', category: 'Objects', repoCategory: 'Objects', fileName: 'Open Book', keywords: ['read', 'manual', 'docs'] },
  { char: '📑', name: 'Bookmark Tabs', category: 'Objects', repoCategory: 'Objects', fileName: 'Bookmark Tabs', keywords: ['papers', 'research', 'tabs'] },
  { char: '🗂️', name: 'Card Index Dividers', category: 'Objects', repoCategory: 'Objects', fileName: 'Card Index Dividers', keywords: ['database', 'archive', 'folder'] },
  { char: '📁', name: 'File Folder', category: 'Objects', repoCategory: 'Objects', fileName: 'File Folder', keywords: ['folder', 'directory'] },
  { char: '📦', name: 'Package', category: 'Objects', repoCategory: 'Objects', fileName: 'Package', keywords: ['export', 'bundle', 'box'] },
  { char: '💡', name: 'Light Bulb', category: 'Objects', repoCategory: 'Objects', fileName: 'Light Bulb', keywords: ['idea', 'tip', 'callout', 'insight'] },
  { char: '📌', name: 'Pushpin', category: 'Objects', repoCategory: 'Objects', fileName: 'Pushpin', keywords: ['pin', 'important'] },
  { char: '🔖', name: 'Bookmark', category: 'Objects', repoCategory: 'Objects', fileName: 'Bookmark', keywords: ['save', 'bookmark'] },
  { char: '📅', name: 'Calendar', category: 'Objects', repoCategory: 'Objects', fileName: 'Calendar', keywords: ['date', 'schedule', 'plan'] },
  { char: '📊', name: 'Bar Chart', category: 'Objects', repoCategory: 'Objects', fileName: 'Bar Chart', keywords: ['chart', 'analytics', 'poll'] },
  { char: '📈', name: 'Chart Increasing', category: 'Objects', repoCategory: 'Objects', fileName: 'Chart Increasing', keywords: ['growth', 'metrics'] },
  { char: '💻', name: 'Laptop', category: 'Objects', repoCategory: 'Objects', fileName: 'Laptop', keywords: ['code', 'computer', 'dev'] },
  { char: '⌨️', name: 'Keyboard', category: 'Objects', repoCategory: 'Objects', fileName: 'Keyboard', keywords: ['typing', 'shortcuts'] },
  { char: '🖥️', name: 'Desktop Computer', category: 'Objects', repoCategory: 'Objects', fileName: 'Desktop Computer', keywords: ['screen', 'monitor', 'os'] },
  { char: '⚙️', name: 'Gear', category: 'Objects', repoCategory: 'Objects', fileName: 'Gear', keywords: ['settings', 'config', 'system'] },
  { char: '🔧', name: 'Wrench', category: 'Objects', repoCategory: 'Objects', fileName: 'Wrench', keywords: ['tool', 'fix', 'build'] },
  { char: '🛠️', name: 'Hammer and Wrench', category: 'Objects', repoCategory: 'Objects', fileName: 'Hammer and Wrench', keywords: ['tools', 'engineering'] },
  { char: '🔬', name: 'Microscope', category: 'Objects', repoCategory: 'Objects', fileName: 'Microscope', keywords: ['science', 'lab', 'research'] },
  { char: '🔭', name: 'Telescope', category: 'Objects', repoCategory: 'Objects', fileName: 'Telescope', keywords: ['vision', 'explore', 'roadmap'] },
  { char: '📐', name: 'Triangular Ruler', category: 'Objects', repoCategory: 'Objects', fileName: 'Triangular Ruler', keywords: ['design', 'grid', 'architecture'] },
  { char: '🎨', name: 'Artist Palette', category: 'Objects', repoCategory: 'Activities', fileName: 'Artist Palette', keywords: ['art', 'design', 'color'] },
  { char: '🎬', name: 'Clapper Board', category: 'Objects', repoCategory: 'Objects', fileName: 'Clapper Board', keywords: ['film', 'video', 'cinema'] },
  { char: '🎞️', name: 'Film Frames', category: 'Objects', repoCategory: 'Objects', fileName: 'Film Frames', keywords: ['creator', 'media', 'movie'] },
  { char: '📷', name: 'Camera', category: 'Objects', repoCategory: 'Objects', fileName: 'Camera', keywords: ['photo', 'image'] },
  { char: '🎙️', name: 'Studio Microphone', category: 'Objects', repoCategory: 'Objects', fileName: 'Studio Microphone', keywords: ['voice', 'podcast', 'audio'] },
  { char: '🎧', name: 'Headphone', category: 'Objects', repoCategory: 'Objects', fileName: 'Headphone', keywords: ['music', 'huddle', 'listen'] },
  { char: '💬', name: 'Speech Balloon', category: 'Objects', repoCategory: 'Smilies', fileName: 'Speech Balloon', keywords: ['chat', 'message', 'comment'] },
  { char: '🗳️', name: 'Ballot Box with Ballot', category: 'Objects', repoCategory: 'Objects', fileName: 'Ballot Box with Ballot', keywords: ['vote', 'democratic', 'proposal', 'forum'] },
  { char: '🔑', name: 'Key', category: 'Objects', repoCategory: 'Objects', fileName: 'Key', keywords: ['access', 'secret', 'unlock'] },
  { char: '🔒', name: 'Locked', category: 'Objects', repoCategory: 'Objects', fileName: 'Locked', keywords: ['private', 'secure'] },
  { char: '🧭', name: 'Compass', category: 'Objects', repoCategory: 'Travel and places', fileName: 'Compass', keywords: ['explore', 'guide', 'start'] },
  { char: '🏛️', name: 'Classical Building', category: 'Objects', repoCategory: 'Travel and places', fileName: 'Classical Building', keywords: ['atelier', 'collective', 'museum'] },
  { char: '🖨️', name: 'Printer', category: 'Objects', repoCategory: 'Objects', fileName: 'Printer', keywords: ['print', 'editorial'] },

  // ================= NATURE (22) =================
  { char: '🔥', name: 'Fire', category: 'Nature', repoCategory: 'Travel and places', fileName: 'Fire', keywords: ['hot', 'lit', 'trending', 'flame'] },
  { char: '⚡', name: 'High Voltage', category: 'Nature', repoCategory: 'Travel and places', fileName: 'High Voltage', keywords: ['fast', 'lightning', 'automation', 'energy'] },
  { char: '🌟', name: 'Glowing Star', category: 'Nature', repoCategory: 'Travel and places', fileName: 'Glowing Star', keywords: ['star', 'favorite', 'highlight'] },
  { char: '⭐', name: 'Star', category: 'Nature', repoCategory: 'Travel and places', fileName: 'Star', keywords: ['star', 'favorite', 'award'] },
  { char: '☀️', name: 'Sun', category: 'Nature', repoCategory: 'Travel and places', fileName: 'Sun', keywords: ['light', 'day', 'morning'] },
  { char: '🌙', name: 'Crescent Moon', category: 'Nature', repoCategory: 'Travel and places', fileName: 'Crescent Moon', keywords: ['dark', 'night', 'obsidian'] },
  { char: '🌈', name: 'Rainbow', category: 'Nature', repoCategory: 'Travel and places', fileName: 'Rainbow', keywords: ['color', 'pride', 'joy'] },
  { char: '🌊', name: 'Water Wave', category: 'Nature', repoCategory: 'Travel and places', fileName: 'Water Wave', keywords: ['ocean', 'flow', 'coastal'] },
  { char: '🌿', name: 'Herb', category: 'Nature', repoCategory: 'Animals', fileName: 'Herb', keywords: ['plant', 'calm', 'nature'] },
  { char: '🌱', name: 'Seedling', category: 'Nature', repoCategory: 'Animals', fileName: 'Seedling', keywords: ['grow', 'new', 'garden'] },
  { char: '🪴', name: 'Potted Plant', category: 'Nature', repoCategory: 'Animals', fileName: 'Potted Plant', keywords: ['studio', 'desk', 'plant'] },
  { char: '🌸', name: 'Cherry Blossom', category: 'Nature', repoCategory: 'Animals', fileName: 'Cherry Blossom', keywords: ['flower', 'spring'] },
  { char: '🍀', name: 'Four Leaf Clover', category: 'Nature', repoCategory: 'Animals', fileName: 'Four Leaf Clover', keywords: ['luck', 'green'] },
  { char: '🌲', name: 'Evergreen Tree', category: 'Nature', repoCategory: 'Animals', fileName: 'Evergreen Tree', keywords: ['forest', 'evergreen'] },
  { char: '🌍', name: 'Globe Europe-Africa', category: 'Nature', repoCategory: 'Travel and places', fileName: 'Globe Showing Europe-Africa', keywords: ['world', 'global', 'earth'] },
  { char: '🦋', name: 'Butterfly', category: 'Nature', repoCategory: 'Animals', fileName: 'Butterfly', keywords: ['transform', 'nature'] },
  { char: '🦉', name: 'Owl', category: 'Nature', repoCategory: 'Animals', fileName: 'Owl', keywords: ['wisdom', 'night', 'study'] },
  { char: '🦊', name: 'Fox', category: 'Nature', repoCategory: 'Animals', fileName: 'Fox', keywords: ['clever', 'animal'] },
  { char: '🐱', name: 'Cat Face', category: 'Nature', repoCategory: 'Animals', fileName: 'Cat Face', keywords: ['cat', 'pet'] },
  { char: '🐶', name: 'Dog Face', category: 'Nature', repoCategory: 'Animals', fileName: 'Dog Face', keywords: ['dog', 'pet'] },
  { char: '🐝', name: 'Honeybee', category: 'Nature', repoCategory: 'Animals', fileName: 'Honeybee', keywords: ['bee', 'busy'] },
  { char: '❄️', name: 'Snowflake', category: 'Nature', repoCategory: 'Travel and places', fileName: 'Snowflake', keywords: ['cold', 'winter', 'freeze'] },

  // ================= SYMBOLS (22) =================
  { char: '✨', name: 'Sparkles', category: 'Symbols', repoCategory: 'Activities', fileName: 'Sparkles', keywords: ['magic', 'clean', 'new', 'polish'] },
  { char: '❤️', name: 'Red Heart', category: 'Symbols', repoCategory: 'Smilies', fileName: 'Red Heart', keywords: ['love', 'heart', 'like'] },
  { char: '🧡', name: 'Orange Heart', category: 'Symbols', repoCategory: 'Smilies', fileName: 'Orange Heart', keywords: ['heart', 'warm'] },
  { char: '💛', name: 'Yellow Heart', category: 'Symbols', repoCategory: 'Smilies', fileName: 'Yellow Heart', keywords: ['heart', 'friend'] },
  { char: '💚', name: 'Green Heart', category: 'Symbols', repoCategory: 'Smilies', fileName: 'Green Heart', keywords: ['heart', 'nature'] },
  { char: '💙', name: 'Blue Heart', category: 'Symbols', repoCategory: 'Smilies', fileName: 'Blue Heart', keywords: ['heart', 'trust'] },
  { char: '💜', name: 'Purple Heart', category: 'Symbols', repoCategory: 'Smilies', fileName: 'Purple Heart', keywords: ['heart', 'creative'] },
  { char: '💯', name: 'Hundred Points', category: 'Symbols', repoCategory: 'Smilies', fileName: 'Hundred Points', keywords: ['100', 'perfect', 'agree'] },
  { char: '✅', name: 'Check Mark Button', category: 'Symbols', repoCategory: 'Symbols', fileName: 'Check Mark Button', keywords: ['done', 'complete', 'yes', 'ok'] },
  { char: '❌', name: 'Cross Mark', category: 'Symbols', repoCategory: 'Symbols', fileName: 'Cross Mark', keywords: ['no', 'wrong', 'cancel'] },
  { char: '⚠️', name: 'Warning', category: 'Symbols', repoCategory: 'Symbols', fileName: 'Warning', keywords: ['alert', 'caution'] },
  { char: '❗', name: 'Red Exclamation Mark', category: 'Symbols', repoCategory: 'Symbols', fileName: 'Red Exclamation Mark', keywords: ['important', 'urgent'] },
  { char: '❓', name: 'Red Question Mark', category: 'Symbols', repoCategory: 'Symbols', fileName: 'Red Question Mark', keywords: ['help', 'question'] },
  { char: '💎', name: 'Gem Stone', category: 'Symbols', repoCategory: 'Objects', fileName: 'Gem Stone', keywords: ['diamond', 'gem', 'award', 'quality'] },
  { char: '👑', name: 'Crown', category: 'Symbols', repoCategory: 'Objects', fileName: 'Crown', keywords: ['king', 'queen', 'admin', 'award'] },
  { char: '🔔', name: 'Bell', category: 'Symbols', repoCategory: 'Objects', fileName: 'Bell', keywords: ['notify', 'reminder', 'alert'] },
  { char: '🎵', name: 'Musical Note', category: 'Symbols', repoCategory: 'Objects', fileName: 'Musical Note', keywords: ['music', 'audio', 'song'] },
  { char: '🎶', name: 'Musical Notes', category: 'Symbols', repoCategory: 'Objects', fileName: 'Musical Notes', keywords: ['music', 'melody'] },
  { char: '♻️', name: 'Recycling Symbol', category: 'Symbols', repoCategory: 'Symbols', fileName: 'Recycling Symbol', keywords: ['sync', 'cycle', 'repeat'] },
  { char: '🔴', name: 'Red Circle', category: 'Symbols', repoCategory: 'Symbols', fileName: 'Red Circle', keywords: ['live', 'record', 'dot'] },
  { char: '🟢', name: 'Green Circle', category: 'Symbols', repoCategory: 'Symbols', fileName: 'Green Circle', keywords: ['online', 'active'] },
  { char: '🟣', name: 'Purple Circle', category: 'Symbols', repoCategory: 'Symbols', fileName: 'Purple Circle', keywords: ['dot', 'status'] },

  // ================= ACTIVITIES (18) =================
  { char: '🚀', name: 'Rocket', category: 'Activities', repoCategory: 'Travel and places', fileName: 'Rocket', keywords: ['launch', 'ship', 'fast', 'space'] },
  { char: '🎯', name: 'Bullseye', category: 'Activities', repoCategory: 'Activities', fileName: 'Bullseye', keywords: ['goal', 'target', 'focus'] },
  { char: '🏆', name: 'Trophy', category: 'Activities', repoCategory: 'Activities', fileName: 'Trophy', keywords: ['win', 'award', 'first'] },
  { char: '🥇', name: '1st Place Medal', category: 'Activities', repoCategory: 'Activities', fileName: '1st Place Medal', keywords: ['gold', 'medal', 'award'] },
  { char: '🎲', name: 'Game Die', category: 'Activities', repoCategory: 'Activities', fileName: 'Game Die', keywords: ['roll', 'random', 'dice', 'quest'] },
  { char: '🧩', name: 'Puzzle Piece', category: 'Activities', repoCategory: 'Activities', fileName: 'Puzzle Piece', keywords: ['architecture', 'module', 'solve'] },
  { char: '🎮', name: 'Video Game', category: 'Activities', repoCategory: 'Activities', fileName: 'Video Game', keywords: ['game', 'play', 'controller'] },
  { char: '♟️', name: 'Chess Pawn', category: 'Activities', repoCategory: 'Activities', fileName: 'Chess Pawn', keywords: ['strategy', 'chess', 'think'] },
  { char: '🎸', name: 'Guitar', category: 'Activities', repoCategory: 'Objects', fileName: 'Guitar', keywords: ['music', 'band'] },
  { char: '🎹', name: 'Musical Keyboard', category: 'Activities', repoCategory: 'Objects', fileName: 'Musical Keyboard', keywords: ['piano', 'synth', 'music'] },
  { char: '🏀', name: 'Basketball', category: 'Activities', repoCategory: 'Activities', fileName: 'Basketball', keywords: ['sport', 'ball'] },
  { char: '⚽', name: 'Soccer Ball', category: 'Activities', repoCategory: 'Activities', fileName: 'Soccer Ball', keywords: ['sport', 'football'] },
  { char: '🏃', name: 'Person Running', category: 'Activities', repoCategory: 'People', fileName: 'Person Running', keywords: ['sprint', 'run', 'fitness'] },
  { char: '🧘', name: 'Person in Lotus Position', category: 'Activities', repoCategory: 'People', fileName: 'Person in Lotus Position', keywords: ['calm', 'meditate', 'focus'] },
  { char: '✈️', name: 'Airplane', category: 'Activities', repoCategory: 'Travel and places', fileName: 'Airplane', keywords: ['travel', 'trip', 'flight'] },
  { char: '⛺', name: 'Tent', category: 'Activities', repoCategory: 'Travel and places', fileName: 'Tent', keywords: ['camp', 'outdoors'] },
  { char: '🎆', name: 'Fireworks', category: 'Activities', repoCategory: 'Activities', fileName: 'Fireworks', keywords: ['celebrate', 'boom'] },
  { char: '🎈', name: 'Balloon', category: 'Activities', repoCategory: 'Activities', fileName: 'Balloon', keywords: ['party', 'fun'] },

  // ================= FOOD (16) =================
  { char: '☕', name: 'Hot Beverage', category: 'Food', repoCategory: 'Food', fileName: 'Hot Beverage', keywords: ['coffee', 'tea', 'morning', 'cafe'] },
  { char: '🍵', name: 'Teacup Without Handle', category: 'Food', repoCategory: 'Food', fileName: 'Teacup Without Handle', keywords: ['matcha', 'tea', 'calm'] },
  { char: '🍕', name: 'Pizza', category: 'Food', repoCategory: 'Food', fileName: 'Pizza', keywords: ['food', 'party', 'slice'] },
  { char: '🍔', name: 'Hamburger', category: 'Food', repoCategory: 'Food', fileName: 'Hamburger', keywords: ['burger', 'lunch'] },
  { char: '🍜', name: 'Steaming Bowl', category: 'Food', repoCategory: 'Food', fileName: 'Steaming Bowl', keywords: ['ramen', 'noodles', 'soup'] },
  { char: '🍣', name: 'Sushi', category: 'Food', repoCategory: 'Food', fileName: 'Sushi', keywords: ['japanese', 'dinner'] },
  { char: '🥐', name: 'Croissant', category: 'Food', repoCategory: 'Food', fileName: 'Croissant', keywords: ['bakery', 'breakfast'] },
  { char: '🍩', name: 'Doughnut', category: 'Food', repoCategory: 'Food', fileName: 'Doughnut', keywords: ['sweet', 'treat'] },
  { char: '🍪', name: 'Cookie', category: 'Food', repoCategory: 'Food', fileName: 'Cookie', keywords: ['snack', 'sweet'] },
  { char: '🎂', name: 'Birthday Cake', category: 'Food', repoCategory: 'Food', fileName: 'Birthday Cake', keywords: ['cake', 'birthday', 'celebrate'] },
  { char: '🍓', name: 'Strawberry', category: 'Food', repoCategory: 'Food', fileName: 'Strawberry', keywords: ['fruit', 'berry'] },
  { char: '🥑', name: 'Avocado', category: 'Food', repoCategory: 'Food', fileName: 'Avocado', keywords: ['healthy', 'green'] },
  { char: '🍎', name: 'Red Apple', category: 'Food', repoCategory: 'Food', fileName: 'Red Apple', keywords: ['fruit', 'health'] },
  { char: '🍿', name: 'Popcorn', category: 'Food', repoCategory: 'Food', fileName: 'Popcorn', keywords: ['movie', 'watch', 'drama'] },
  { char: '🥂', name: 'Clinking Glasses', category: 'Food', repoCategory: 'Food', fileName: 'Clinking Glasses', keywords: ['cheers', 'toast'] },
  { char: '🍺', name: 'Beer Mug', category: 'Food', repoCategory: 'Food', fileName: 'Beer Mug', keywords: ['drink', 'cheers'] },
];

export function normalizeEmojiKey(char: string): string {
  return char.replace(/\uFE0F/g, '').trim();
}

const EMOJI_LOOKUP_MAP = new Map<string, FluentEmojiEntry>();
for (const entry of FLUENT_EMOJI_LIST) {
  const key = normalizeEmojiKey(entry.char);
  if (!EMOJI_LOOKUP_MAP.has(key)) {
    EMOJI_LOOKUP_MAP.set(key, entry);
  }
}

export function getFluentEmojiEntry(char: string): FluentEmojiEntry | undefined {
  if (!char) return undefined;
  return EMOJI_LOOKUP_MAP.get(normalizeEmojiKey(char));
}

export function getFluentEmojiUrls(char: string): { primary: string; mirror: string } | null {
  const entry = getFluentEmojiEntry(char);
  if (!entry) return null;
  const path = `${encodeURIComponent(entry.repoCategory)}/${encodeURIComponent(entry.fileName)}.png`;
  return {
    primary: `${RAW_BASE}/${path}`,
    mirror: `${JSDELIVR_BASE}/${path}`,
  };
}

export function searchFluentEmojis(query: string, category?: FluentEmojiCategory | 'All'): FluentEmojiEntry[] {
  const q = query.trim().toLowerCase();
  const seen = new Set<string>();
  return FLUENT_EMOJI_LIST.filter((entry) => {
    const key = normalizeEmojiKey(entry.char);
    if (seen.has(key)) return false;
    seen.add(key);
    if (category && category !== 'All' && entry.category !== category) return false;
    if (!q) return true;
    return (
      entry.name.toLowerCase().includes(q) ||
      entry.char.includes(q) ||
      entry.keywords.some((kw) => kw.includes(q))
    );
  });
}

export const QUICK_REACTION_EMOJIS = ['👍', '❤️', '🔥', '🚀', '😂', '✨', '👀', '🎉'];
export const VOICE_BURST_EMOJIS = ['🔥', '👏', '😂', '❤️', '🚀', '🤯', '🎉', '👀', '💯', '✨'];
export const FORUM_AWARD_EMOJIS = ['🏆', '💎', '🔥', '💡', '👏', '❤️'];
