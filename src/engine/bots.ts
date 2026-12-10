import {
  BotDefinition,
  BotSlashCommand,
  ChatMessage,
  Database,
  MessageComponent,
  MessageEmbed,
  Page,
  WorkspaceState,
} from '../types/workspace';
import { cloneDeep, stripHtml, uid } from '../utils/id';

export interface ParsedSlashCommand {
  commandName: string;
  rawArgs: string;
  tokens: string[];
}

/**
 * Parses slash commands like `/poll "Next Sprint?" "Local Sync" "Bot Studio"`
 */
export function parseSlashCommandInput(raw: string): ParsedSlashCommand | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return null;

  const firstSpace = trimmed.indexOf(' ');
  const commandName = (firstSpace === -1 ? trimmed.slice(1) : trimmed.slice(1, firstSpace)).toLowerCase();
  if (!commandName) return null;

  const rawArgs = firstSpace === -1 ? '' : trimmed.slice(firstSpace + 1).trim();
  const tokens: string[] = [];
  const regex = /"([^"]+)"|'([^']+)'|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(rawArgs)) !== null) {
    tokens.push(match[1] ?? match[2] ?? match[3]);
  }

  return { commandName, rawArgs, tokens };
}

export function getAvailableSlashCommands(
  state: WorkspaceState,
  serverId: string | null
): { bot: BotDefinition; command: BotSlashCommand }[] {
  const social = state.social;
  if (!social) return [];

  const bots = Object.values(social.bots).filter(
    (b) => b.enabled && (!serverId || b.serverId === serverId)
  );

  const list: { bot: BotDefinition; command: BotSlashCommand }[] = [];
  for (const bot of bots) {
    for (const cmd of bot.commands) {
      list.push({ bot, command: cmd });
    }
  }
  return list;
}

function getBotUserId(state: WorkspaceState, bot: BotDefinition): string {
  const social = state.social;
  if (!social) return 'bot_wiki';
  const found = Object.values(social.users).find((u) => u.botId === bot.id);
  if (found) return found.id;
  if (bot.handle === 'questbot') return 'bot_quest';
  return 'bot_wiki';
}

function findServerDatabases(state: WorkspaceState, serverId: string | null): Database[] {
  const all = Object.values(state.databases);
  if (!serverId) return all;
  const scoped = all.filter((d) => d.spaceId === serverId);
  return scoped.length > 0 ? scoped : all;
}

function findServerPages(state: WorkspaceState, serverId: string | null): Page[] {
  const all = Object.values(state.pages).filter((p) => !p.isTrashed);
  if (!serverId) return all;
  const scoped = all.filter((p) => p.spaceId === serverId);
  return scoped.length > 0 ? scoped : all.filter((p) => p.isPublic);
}

function rollDiceNotation(input: string): { notation: string; rolls: number[]; modifier: number; total: number } {
  const clean = (input || '1d20').trim().toLowerCase();
  const match = clean.match(/^(\d*)d(\d+)([+-]\d+)?$/);
  if (!match) {
    const val = Math.floor(Math.random() * 20) + 1;
    return { notation: '1d20', rolls: [val], modifier: 0, total: val };
  }
  const count = Math.max(1, Math.min(20, parseInt(match[1] || '1', 10)));
  const sides = Math.max(2, Math.min(1000, parseInt(match[2], 10)));
  const modifier = match[3] ? parseInt(match[3], 10) : 0;
  const rolls: number[] = [];
  for (let i = 0; i < count; i++) {
    rolls.push(Math.floor(Math.random() * sides) + 1);
  }
  const total = rolls.reduce((a, b) => a + b, 0) + modifier;
  return { notation: `${count}d${sides}${modifier ? (modifier > 0 ? `+${modifier}` : modifier) : ''}`, rolls, modifier, total };
}

export interface BotExecutionResult {
  state: WorkspaceState;
  botMessage: ChatMessage | null;
  toast?: string;
}

export function executeSlashCommand(
  prevState: WorkspaceState,
  opts: {
    serverId: string | null;
    conversationId: string;
    authorId: string;
    rawInput: string;
  }
): BotExecutionResult {
  const parsed = parseSlashCommandInput(opts.rawInput);
  if (!parsed || !prevState.social) {
    return { state: prevState, botMessage: null };
  }

  const available = getAvailableSlashCommands(prevState, opts.serverId);
  const matched = available.find((item) => item.command.name.toLowerCase() === parsed.commandName);
  if (!matched) {
    return { state: prevState, botMessage: null };
  }

  const next = cloneDeep(prevState);
  const social = next.social!;
  const { bot, command } = matched;
  const botAuthorId = getBotUserId(next, bot);
  const now = new Date().toISOString();
  const authorName = social.users[opts.authorId]?.displayName || 'Member';

  let embed: MessageEmbed | undefined;
  let components: MessageComponent[] | undefined;
  let content = '';
  let toast: string | undefined;

  switch (command.actionType) {
    case 'builtin_wiki': {
      const q = parsed.rawArgs.trim().toLowerCase();
      const pages = findServerPages(next, opts.serverId);
      const hits = pages
        .filter((p) => {
          if (!q) return true;
          const body = p.blocks.map((b) => stripHtml(b.content)).join(' ');
          return `${p.title} ${body}`.toLowerCase().includes(q);
        })
        .slice(0, 4);

      if (hits.length === 0) {
        embed = {
          title: `📚 Wiki Search: "${parsed.rawArgs || 'all'}"`,
          description: 'No matching workspace pages found. Try another keyword or create a page in a Workspace channel.',
          color: '#64748b',
          author: { name: bot.name, icon: bot.avatar },
          footer: 'Research & Wiki Bot',
        };
      } else {
        embed = {
          title: `📚 Wiki Matches for "${parsed.rawArgs || 'workspace'}"`,
          description: `Found **${hits.length}** matching page${hits.length === 1 ? '' : 's'} in Workspace channels.`,
          color: '#2563eb',
          author: { name: bot.name, icon: bot.avatar },
          fields: hits.map((p) => {
            const snippet = stripHtml(p.blocks[0]?.content || '').slice(0, 90) || 'Open page to view blocks & databases.';
            return { name: `${p.icon || '📄'} ${p.title}`, value: snippet, inline: false };
          }),
          footer: 'Click a button below to jump straight into the Workspace page',
        };
        components = hits.slice(0, 3).map((p) => ({
          id: uid('cmp'),
          kind: 'button',
          label: `Open ${p.title.slice(0, 26)}`,
          style: 'secondary',
          customId: `open_page:${p.id}`,
        }));
      }
      break;
    }

    case 'builtin_capture': {
      const title = parsed.rawArgs.trim() || `Captured Note (${new Date().toLocaleDateString()})`;
      const targetDb =
        (command.targetDatabaseId && next.databases[command.targetDatabaseId]) ||
        findServerDatabases(next, opts.serverId)[0];

      const recentMsgs = (social.messages[opts.conversationId] || []).slice(-5);
      const capturedBlocks = recentMsgs.map((m) => {
        const who = social.users[m.authorId]?.displayName || 'Member';
        return {
          id: uid('blk'),
          type: 'bulleted_list' as const,
          parentId: null,
          content: `<strong>${who}:</strong> ${m.content || m.embeds?.[0]?.title || '(attachment)'}`,
          properties: {},
          children: [],
        };
      });

      const newPageId = uid('page');
      if (targetDb) {
        const uniqueNum = targetDb.nextUniqueNumber;
        targetDb.nextUniqueNumber += 1;
        const firstStatus = targetDb.properties.find((p) => p.type === 'status')?.options?.[0]?.id;
        const statusProp = targetDb.properties.find((p) => p.type === 'status');
        next.pages[newPageId] = {
          id: newPageId,
          title,
          icon: '📝',
          cover: '',
          coverPosition: 50,
          parentId: targetDb.id,
          databaseId: targetDb.id,
          spaceId: targetDb.spaceId || opts.serverId || undefined,
          isFavorite: false,
          isTrashed: false,
          isPublic: true,
          uniqueNumber: uniqueNum,
          style: { font: 'sans', smallText: false, fullWidth: false, locked: false },
          propertyValues: statusProp && firstStatus ? { [statusProp.id]: firstStatus } : {},
          createdAt: now,
          updatedAt: now,
          blocks: capturedBlocks.map((b) => ({ ...b, parentId: newPageId })),
        };
        embed = {
          title: `✅ Captured to ${targetDb.icon} ${targetDb.name}`,
          description: `Created row **${title}** with ${capturedBlocks.length} recent message${capturedBlocks.length === 1 ? '' : 's'} attached.`,
          color: '#059669',
          author: { name: bot.name, icon: bot.avatar },
          footer: `Captured by ${authorName}`,
        };
        components = [
          {
            id: uid('cmp'),
            kind: 'button',
            label: 'Open Captured Row',
            style: 'primary',
            customId: `open_page:${newPageId}`,
          },
        ];
        toast = `Captured "${title}" into ${targetDb.name}`;
      } else {
        content = `No target database found to capture "${title}".`;
      }
      break;
    }

    case 'builtin_summarize': {
      const recent = (social.messages[opts.conversationId] || []).slice(-8);
      const participants = Array.from(
        new Set(recent.map((m) => social.users[m.authorId]?.displayName || 'Member'))
      );
      const highlights = recent
        .filter((m) => m.content.trim().length > 0 && !m.content.startsWith('/'))
        .slice(-4)
        .map((m) => `• **${social.users[m.authorId]?.displayName || 'Member'}**: ${m.content.slice(0, 110)}`);

      embed = {
        title: '🧾 Channel Digest',
        description:
          highlights.length > 0
            ? highlights.join('\n')
            : 'No recent text messages to summarize yet.',
        color: '#2563eb',
        author: { name: bot.name, icon: bot.avatar },
        fields: [
          { name: 'Active Voices', value: participants.join(', ') || 'None', inline: true },
          { name: 'Messages Analyzed', value: String(recent.length), inline: true },
        ],
        footer: `Requested by ${authorName}`,
      };
      break;
    }

    case 'builtin_poll': {
      const question = parsed.tokens[0] || 'Quick Poll';
      const rawOptions = parsed.tokens.slice(1);
      const optionLabels =
        rawOptions.length >= 2 ? rawOptions.slice(0, 5) : ['Yes, ship it', 'Needs iteration'];
      const pollOptions = optionLabels.map((label, idx) => ({
        id: `opt_${idx + 1}`,
        label,
        votes: [],
      }));

      embed = {
        title: `📊 Poll: ${question}`,
        description: 'Click an option below to vote live.',
        color: '#2563eb',
        author: { name: bot.name, icon: bot.avatar },
        footer: `Created by ${authorName} · 0 total votes`,
        pollData: {
          question,
          options: pollOptions,
        },
      };
      components = pollOptions.map((opt, idx) => ({
        id: uid('cmp'),
        kind: 'button',
        label: `${idx + 1}. ${opt.label}`,
        style: 'secondary',
        customId: `poll_vote:${opt.id}`,
      }));
      break;
    }

    case 'builtin_roll': {
      const res = rollDiceNotation(parsed.tokens[0] || '1d20');
      embed = {
        title: `🎲 Dice Roll (${res.notation})`,
        description: `**Total: ${res.total}**`,
        color: '#059669',
        author: { name: bot.name, icon: bot.avatar },
        fields: [
          { name: 'Individual Rolls', value: `[${res.rolls.join(', ')}]`, inline: true },
          ...(res.modifier !== 0
            ? [{ name: 'Modifier', value: res.modifier > 0 ? `+${res.modifier}` : String(res.modifier), inline: true }]
            : []),
        ],
        footer: `Rolled by ${authorName}`,
      };
      break;
    }

    case 'builtin_quest': {
      const dbs = findServerDatabases(next, opts.serverId);
      const targetDb =
        (command.targetDatabaseId && next.databases[command.targetDatabaseId]) || dbs[0];
      const items = targetDb
        ? Object.values(next.pages).filter((p) => p.databaseId === targetDb.id && !p.isTrashed)
        : [];
      const chosen = items.length > 0 ? items[Math.floor(Math.random() * items.length)] : null;

      if (!chosen || !targetDb) {
        embed = {
          title: '⚔️ Quest Board Empty',
          description: 'Add rows to a Workspace database to draw random quests.',
          color: '#64748b',
          author: { name: bot.name, icon: bot.avatar },
        };
      } else {
        embed = {
          title: `⚔️ Active Quest: ${chosen.icon || '🎯'} ${chosen.title}`,
          description: stripHtml(chosen.blocks[0]?.content || '') || `Pulled from **${targetDb.name}**.`,
          color: '#d97706',
          author: { name: bot.name, icon: bot.avatar },
          fields: [
            { name: 'Database', value: targetDb.name, inline: true },
            { name: 'Assigned To', value: authorName, inline: true },
          ],
          footer: 'Complete this quest to update the Workspace database',
        };
        components = [
          {
            id: uid('cmp'),
            kind: 'button',
            label: 'Mark Complete',
            style: 'success',
            customId: `quest_complete:${chosen.id}`,
          },
          {
            id: uid('cmp'),
            kind: 'button',
            label: 'Open Page',
            style: 'secondary',
            customId: `open_page:${chosen.id}`,
          },
        ];
      }
      break;
    }

    case 'custom_reply': {
      content = (command.responseTemplate || 'Command executed!')
        .replace(/\{\{user\}\}/g, authorName)
        .replace(/\{\{input\}\}/g, parsed.rawArgs || '(none)')
        .replace(/\{\{date\}\}/g, new Date().toLocaleDateString());
      break;
    }

    case 'custom_embed': {
      const desc = (command.responseTemplate || 'Custom bot action triggered.')
        .replace(/\{\{user\}\}/g, authorName)
        .replace(/\{\{input\}\}/g, parsed.rawArgs || '(none)')
        .replace(/\{\{date\}\}/g, new Date().toLocaleDateString());
      embed = {
        title: command.embedTitle || `${bot.name} · /${command.name}`,
        description: desc,
        color: command.embedColor || '#2563eb',
        author: { name: bot.name, icon: bot.avatar },
        footer: `Triggered by ${authorName}`,
      };
      break;
    }

    case 'custom_add_db_row': {
      const targetDb =
        (command.targetDatabaseId && next.databases[command.targetDatabaseId]) ||
        findServerDatabases(next, opts.serverId)[0];
      const title = parsed.rawArgs.trim() || `${command.name} entry`;
      if (targetDb) {
        const newPageId = uid('page');
        targetDb.nextUniqueNumber += 1;
        next.pages[newPageId] = {
          id: newPageId,
          title,
          icon: '⚡',
          cover: '',
          coverPosition: 50,
          parentId: targetDb.id,
          databaseId: targetDb.id,
          spaceId: targetDb.spaceId || opts.serverId || undefined,
          isFavorite: false,
          isTrashed: false,
          isPublic: true,
          uniqueNumber: targetDb.nextUniqueNumber - 1,
          style: { font: 'sans', smallText: false, fullWidth: false, locked: false },
          propertyValues: {},
          createdAt: now,
          updatedAt: now,
          blocks: [],
        };
        embed = {
          title: `⚡ Added to ${targetDb.name}`,
          description: `Created **${title}** via \`/${command.name}\`.`,
          color: command.embedColor || '#059669',
          author: { name: bot.name, icon: bot.avatar },
        };
        components = [
          { id: uid('cmp'), kind: 'button', label: 'Open Row', style: 'primary', customId: `open_page:${newPageId}` },
        ];
        toast = `Bot added "${title}" to ${targetDb.name}`;
      }
      break;
    }
  }

  const botMessage: ChatMessage = {
    id: uid('msg'),
    conversationId: opts.conversationId,
    authorId: botAuthorId,
    content,
    createdAt: now,
    reactions: [],
    attachments: [],
    embeds: embed ? [embed] : undefined,
    components,
  };

  if (!social.messages[opts.conversationId]) {
    social.messages[opts.conversationId] = [];
  }
  social.messages[opts.conversationId].push(botMessage);

  return { state: next, botMessage, toast };
}

export interface InteractionResult {
  state: WorkspaceState;
  navigatePageId?: string;
  toast?: string;
}

export function handleBotInteraction(
  prevState: WorkspaceState,
  opts: {
    conversationId: string;
    messageId: string;
    customId: string;
    userId: string;
  }
): InteractionResult {
  if (!prevState.social) return { state: prevState };

  // Open Page button
  if (opts.customId.startsWith('open_page:')) {
    const pageId = opts.customId.slice('open_page:'.length);
    return { state: prevState, navigatePageId: pageId };
  }

  const next = cloneDeep(prevState);
  const social = next.social!;
  const msgs = social.messages[opts.conversationId] || [];
  const msg = msgs.find((m) => m.id === opts.messageId);
  if (!msg) return { state: prevState };

  // Poll vote toggle
  if (opts.customId.startsWith('poll_vote:')) {
    const optId = opts.customId.slice('poll_vote:'.length);
    const poll = msg.embeds?.[0]?.pollData;
    if (poll) {
      for (const opt of poll.options) {
        if (opt.id === optId) {
          if (opt.votes.includes(opts.userId)) {
            opt.votes = opt.votes.filter((u) => u !== opts.userId);
          } else {
            opt.votes.push(opts.userId);
          }
        }
      }
      const totalVotes = poll.options.reduce((sum, o) => sum + o.votes.length, 0);
      msg.embeds![0].footer = `Interactive Poll · ${totalVotes} total vote${totalVotes === 1 ? '' : 's'}`;
      return { state: next, toast: 'Poll vote updated' };
    }
  }

  // Quest completion
  if (opts.customId.startsWith('quest_complete:')) {
    const pageId = opts.customId.slice('quest_complete:'.length);
    const page = next.pages[pageId];
    if (page && page.databaseId && next.databases[page.databaseId]) {
      const db = next.databases[page.databaseId];
      const checkProp = db.properties.find((p) => p.type === 'checkbox');
      if (checkProp) {
        page.propertyValues[checkProp.id] = true;
      }
      const statusProp = db.properties.find((p) => p.type === 'status');
      const completeOpt = statusProp?.options?.find((o) => o.statusGroup === 'complete');
      if (statusProp && completeOpt) {
        page.propertyValues[statusProp.id] = completeOpt.name;
      }
      if (msg.embeds?.[0]) {
        msg.embeds[0].color = '#059669';
        msg.embeds[0].footer = `✅ Completed by ${social.users[opts.userId]?.displayName || 'Member'}`;
      }
      return { state: next, toast: `Marked "${page.title}" complete in ${db.name}` };
    }
  }

  return { state: next };
}

export function dispatchBotEvent(
  prevState: WorkspaceState,
  event:
    | { type: 'MESSAGE_CREATE'; serverId: string; conversationId: string; message: ChatMessage }
    | { type: 'DATABASE_ITEM_UPDATED'; databaseId: string; pageId: string; propName: string; valueSummary: string }
): WorkspaceState {
  if (!prevState.social) return prevState;
  const next = cloneDeep(prevState);
  const social = next.social!;
  const now = new Date().toISOString();

  if (event.type === 'MESSAGE_CREATE') {
    const author = social.users[event.message.authorId];
    if (author?.isBot) return prevState;
    const bots = Object.values(social.bots).filter((b) => b.enabled && b.serverId === event.serverId);
    let mutated = false;
    for (const bot of bots) {
      for (const listener of bot.listeners) {
        if (!listener.enabled || listener.event !== 'MESSAGE_CREATE') continue;
        if (
          listener.triggerKeyword &&
          event.message.content.toLowerCase().includes(listener.triggerKeyword.toLowerCase())
        ) {
          const targetCh = listener.targetChannelId || event.conversationId;
          if (!social.messages[targetCh]) social.messages[targetCh] = [];
          social.messages[targetCh].push({
            id: uid('msg'),
            conversationId: targetCh,
            authorId: getBotUserId(next, bot),
            content: listener.actionTemplate
              .replace(/\{\{user\}\}/g, author?.displayName || 'Member')
              .replace(/\{\{message\}\}/g, event.message.content),
            createdAt: now,
            reactions: [],
            attachments: [],
          });
          mutated = true;
        }
      }
    }
    return mutated ? next : prevState;
  }

  if (event.type === 'DATABASE_ITEM_UPDATED') {
    const db = next.databases[event.databaseId];
    const page = next.pages[event.pageId];
    if (!db || !page || !db.spaceId) return prevState;
    const bots = Object.values(social.bots).filter((b) => b.enabled && b.serverId === db.spaceId);
    let mutated = false;
    for (const bot of bots) {
      for (const listener of bot.listeners) {
        if (!listener.enabled || listener.event !== 'DATABASE_ITEM_UPDATED' || !listener.targetChannelId) continue;
        if (!social.messages[listener.targetChannelId]) social.messages[listener.targetChannelId] = [];
        social.messages[listener.targetChannelId].push({
          id: uid('msg'),
          conversationId: listener.targetChannelId,
          authorId: getBotUserId(next, bot),
          content: '',
          createdAt: now,
          reactions: [],
          attachments: [],
          embeds: [
            {
              title: `${db.icon} ${db.name} Updated`,
              description: `**${page.title}** · \`${event.propName}\` changed to **${event.valueSummary}**`,
              color: '#059669',
              author: { name: bot.name, icon: bot.avatar },
              footer: 'DATABASE_ITEM_UPDATED listener',
            },
          ],
          components: [
            {
              id: uid('cmp'),
              kind: 'button',
              label: 'Open Item',
              style: 'secondary',
              customId: `open_page:${page.id}`,
            },
          ],
        });
        mutated = true;
      }
    }
    return mutated ? next : prevState;
  }

  return prevState;
}
