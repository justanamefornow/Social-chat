import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createStarterWorkspace } from '../data/seedData';
import {
  dispatchBotEvent,
  executeSlashCommand,
  handleBotInteraction,
  parseSlashCommandInput,
} from './bots';
import {
  getTotalUnreadCount,
  publishPageToServerChannel,
  saveMessageToWorkspace,
} from './socialActions';
import { filterWorkspaceForExport } from '../utils/export';

describe('Dual-Mode Bot Runtime & Cross-Boundary Bridges', () => {
  it('boots in Social Hub (Chats) by default with seeded social data and unread badge count', () => {
    const ws = createStarterWorkspace();
    assert.ok(ws.social);
    assert.equal(ws.social.keepRailInPrivate, true);
    assert.equal(ws.social.activeSpace, 'dm');
    assert.equal(ws.social.dmSubView, 'chat');
    assert.ok(getTotalUnreadCount(ws.social) >= 2);
    assert.ok(ws.social.serverOrder.length >= 2);
  });

  it('parses quoted slash command arguments cleanly', () => {
    const parsed = parseSlashCommandInput('/poll "Next Sprint?" "Offline Sync" "Bot Studio"');
    assert.ok(parsed);
    assert.equal(parsed.commandName, 'poll');
    assert.deepEqual(parsed.tokens, ['Next Sprint?', 'Offline Sync', 'Bot Studio']);
  });

  it('executes /poll and toggles live interactive votes', () => {
    const ws = createStarterWorkspace();
    const srv = ws.social!.servers['srv_atelier'];
    const textCh = srv.channels.find((c) => c.type === 'text')!;

    const res = executeSlashCommand(ws, {
      serverId: srv.id,
      conversationId: textCh.id,
      authorId: 'user_me',
      rawInput: '/poll "Ship Local Sync?" "Yes" "Wait"',
    });
    assert.ok(res.botMessage);
    assert.equal(res.botMessage.embeds?.[0]?.pollData?.options.length, 2);
    const pollMsgId = res.botMessage.id;
    const firstOptCustomId = res.botMessage.components![0].customId;

    // Vote for option 0
    const voted = handleBotInteraction(res.state, {
      conversationId: textCh.id,
      messageId: pollMsgId,
      customId: firstOptCustomId,
      userId: 'user_me',
    });
    const updatedMsg = voted.state.social!.messages[textCh.id].find(
      (m) => m.id === pollMsgId
    );
    assert.deepEqual(updatedMsg?.embeds?.[0]?.pollData?.options[0]?.votes, ['user_me']);

    // Click same option again to unvote
    const unvoted = handleBotInteraction(voted.state, {
      conversationId: textCh.id,
      messageId: pollMsgId,
      customId: firstOptCustomId,
      userId: 'user_me',
    });
    const afterUnvote = unvoted.state.social!.messages[textCh.id].find(
      (m) => m.id === pollMsgId
    );
    assert.deepEqual(afterUnvote?.embeds?.[0]?.pollData?.options[0]?.votes, []);
  });

  it('executes /capture to insert a new row into the server database', () => {
    const ws = createStarterWorkspace();
    const srv = ws.social!.servers['srv_atelier'];
    const textCh = srv.channels.find((c) => c.type === 'text')!;
    const beforeRows = Object.values(ws.pages).filter(
      (p) => p.databaseId === 'db_srv_atelier_papers'
    ).length;

    const res = executeSlashCommand(ws, {
      serverId: srv.id,
      conversationId: textCh.id,
      authorId: 'user_me',
      rawInput: '/capture "CRDT Latency Benchmark v2"',
    });
    assert.ok(res.botMessage);
    const afterRows = Object.values(res.state.pages).filter(
      (p) => p.databaseId === 'db_srv_atelier_papers'
    ).length;
    assert.equal(afterRows, beforeRows + 1);
  });

  it('executes /wiki, /roll, and /quest + quest completion', () => {
    const ws = createStarterWorkspace();
    const srv = ws.social!.servers['srv_atelier'];
    const textCh = srv.channels.find((c) => c.type === 'text')!;

    const wikiRes = executeSlashCommand(ws, {
      serverId: srv.id,
      conversationId: textCh.id,
      authorId: 'user_me',
      rawInput: '/wiki Research',
    });
    assert.ok(wikiRes.botMessage?.embeds?.[0]?.title);

    const rollRes = executeSlashCommand(ws, {
      serverId: srv.id,
      conversationId: textCh.id,
      authorId: 'user_me',
      rawInput: '/roll 2d6+3',
    });
    assert.ok(rollRes.botMessage?.embeds?.[0]?.title?.includes('2d6+3'));

    const questRes = executeSlashCommand(ws, {
      serverId: srv.id,
      conversationId: textCh.id,
      authorId: 'user_me',
      rawInput: '/quest',
    });
    assert.ok(questRes.botMessage);
    const completeBtn = questRes.botMessage.components?.find((c) =>
      c.customId.startsWith('quest_complete:')
    );
    assert.ok(completeBtn);
    const completed = handleBotInteraction(questRes.state, {
      conversationId: textCh.id,
      messageId: questRes.botMessage.id,
      customId: completeBtn.customId,
      userId: 'user_me',
    });
    const questMsg = completed.state.social!.messages[textCh.id].find(
      (m) => m.id === questRes.botMessage!.id
    );
    assert.ok(questMsg?.embeds?.[0]?.footer?.includes('Completed'));
  });

  it('dispatches DATABASE_ITEM_UPDATED to server bot listeners', () => {
    const ws = createStarterWorkspace();
    const srv = ws.social!.servers['srv_atelier'];
    const listener = Object.values(ws.social!.bots)
      .filter((b) => b.serverId === srv.id)
      .flatMap((b) => b.listeners)
      .find((l) => l.event === 'DATABASE_ITEM_UPDATED' && l.targetChannelId);
    assert.ok(listener?.targetChannelId);
    const targetChId = listener.targetChannelId;

    const beforeCount = (ws.social!.messages[targetChId] || []).length;
    const next = dispatchBotEvent(ws, {
      type: 'DATABASE_ITEM_UPDATED',
      databaseId: 'db_srv_atelier_papers',
      pageId: 'page_srv_paper_1',
      propName: 'Stage',
      valueSummary: 'Synthesized',
    });
    const afterCount = (next.social!.messages[targetChId] || []).length;
    assert.equal(afterCount, beforeCount + 1);
  });

  it('bridges Private OS and Server Workspaces (Publish & Save to OS)', () => {
    const ws = createStarterWorkspace();
    const srv = ws.social!.servers['srv_atelier'];
    const wsCh = srv.channels.find((c) => c.type === 'workspace')!;
    const textCh = srv.channels.find((c) => c.type === 'text')!;
    const privatePageId = ws.activePageId;

    const pub = publishPageToServerChannel(ws, privatePageId, srv.id, wsCh.id);
    assert.ok(pub.publishedPageId);
    const copied = pub.state.pages[pub.publishedPageId];
    assert.equal(copied.spaceId, srv.id);

    const msg = pub.state.social!.messages[textCh.id][0];
    const beforeBlocks = ws.pages[privatePageId].blocks.length;
    const saved = saveMessageToWorkspace(pub.state, msg, privatePageId);
    assert.ok(saved.targetPageTitle);
    const afterBlocks = saved.state.pages[privatePageId].blocks.length;
    assert.ok(afterBlocks > beforeBlocks);
  });

  it('respects exportIncludeSocial toggle when filtering workspace for export', () => {
    const ws = createStarterWorkspace();

    const fullExport = filterWorkspaceForExport({
      ...ws,
      settings: { ...ws.settings, exportIncludeSocial: true },
    });
    assert.ok(fullExport.social);
    assert.ok(Object.values(fullExport.pages).some((p) => Boolean(p.spaceId)));

    const privateOnly = filterWorkspaceForExport({
      ...ws,
      settings: { ...ws.settings, exportIncludeSocial: false },
    });
    assert.equal(privateOnly.social, undefined);
    assert.equal(
      Object.values(privateOnly.pages).some((p) => Boolean(p.spaceId)),
      false
    );
  });
});
