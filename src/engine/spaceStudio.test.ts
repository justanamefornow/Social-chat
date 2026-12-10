import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSeededSocialBundle } from '../data/socialSeedData';
import {
  buildLatestStatusesList,
  buildLatestStoriesList,
  deleteChannelFromList,
  filterChannelsBySection,
  getPinnedServerIds,
  getSpaceSectionForChannelType,
  getUnpinnedServerIds,
  matchesPollsTypeFilter,
  reorderChannelsInSection,
  reorderSpaceOrder,
  resolveActiveSpaceSection,
  summarizeSpaceMembers,
  togglePinnedServer,
  updateChannelInList,
} from './spaceStudio';

describe('Editorial Space Studio Engine (spaceStudio.ts)', () => {
  const { social } = createSeededSocialBundle();
  const atelier = social.servers['srv_atelier'];

  it('maps channel types and active server views cleanly to the 5 space pillars', () => {
    assert.equal(getSpaceSectionForChannelType('text'), 'discuss');
    assert.equal(getSpaceSectionForChannelType('democratic'), 'discuss');
    assert.equal(getSpaceSectionForChannelType('workspace'), 'workspaces');
    assert.equal(getSpaceSectionForChannelType('media'), 'media');
    assert.equal(getSpaceSectionForChannelType('voice'), 'rooms');

    assert.equal(resolveActiveSpaceSection('website', undefined, atelier.channels[0]), 'home');
    assert.equal(resolveActiveSpaceSection('channel', 'rooms', atelier.channels[0]), 'rooms');
  });

  it('filters channels cleanly into Discuss, Workspaces, Media, and Rooms sections', () => {
    const discuss = filterChannelsBySection(atelier.channels, 'discuss');
    const workspaces = filterChannelsBySection(atelier.channels, 'workspaces');
    const media = filterChannelsBySection(atelier.channels, 'media');
    const rooms = filterChannelsBySection(atelier.channels, 'rooms');

    assert.ok(discuss.length >= 2);
    assert.ok(discuss.every((c) => c.type === 'text' || c.type === 'democratic'));
    assert.ok(workspaces.length >= 1);
    assert.ok(workspaces.every((c) => c.type === 'workspace'));
    assert.ok(media.length >= 1);
    assert.ok(media.every((c) => c.type === 'media'));
    assert.ok(rooms.length >= 1);
    assert.ok(rooms.every((c) => c.type === 'voice'));
  });

  it('reorders, updates, toggles public visibility, and deletes channels cleanly', () => {
    const discuss = filterChannelsBySection(atelier.channels, 'discuss');
    assert.ok(discuss.length >= 2);
    const firstId = discuss[0].id;
    const secondId = discuss[1].id;

    const reorderedAll = reorderChannelsInSection(atelier.channels, 'discuss', secondId, firstId);
    const reorderedDiscuss = filterChannelsBySection(reorderedAll, 'discuss');
    assert.equal(reorderedDiscuss[0].id, secondId);
    assert.equal(reorderedDiscuss[1].id, firstId);

    const updated = updateChannelInList(reorderedAll, firstId, {
      name: 'Design Critique',
      isPublic: false,
    });
    const edited = updated.find((c) => c.id === firstId);
    assert.equal(edited?.name, 'design-critique');
    assert.equal(edited?.isPublic, false);

    const afterDelete = deleteChannelFromList(updated, firstId);
    assert.equal(afterDelete.find((c) => c.id === firstId), undefined);
    assert.equal(afterDelete.length, updated.length - 1);
  });

  it('summarizes online members and groups Space members by role', () => {
    const summary = summarizeSpaceMembers(atelier, social.users);
    assert.ok(summary.all.length >= 3);
    assert.ok(summary.online.length >= 1);
    assert.ok(summary.groupedByRole.length >= 1);
    const totalGrouped = summary.groupedByRole.reduce((acc, g) => acc + g.members.length, 0);
    assert.equal(totalGrouped, summary.all.length);
  });

  it('reorders Spaces cleanly for the horizontal dock', () => {
    const initial = ['srv_atelier', 'srv_creator', 'srv_lab'];
    assert.deepEqual(reorderSpaceOrder(initial, 'srv_lab', 'srv_atelier'), [
      'srv_lab',
      'srv_atelier',
      'srv_creator',
    ]);
    assert.deepEqual(reorderSpaceOrder(initial, 'srv_atelier', 'srv_atelier'), initial);
    assert.deepEqual(reorderSpaceOrder(initial, 'missing', 'srv_atelier'), initial);
  });

  it('pins and unpins Spaces cleanly for the top bar', () => {
    const order = ['srv_atelier', 'srv_creator', 'srv_lab'];
    assert.deepEqual(getPinnedServerIds(order, undefined), order);
    assert.deepEqual(getUnpinnedServerIds(order, undefined), []);

    const afterUnpin = togglePinnedServer(undefined, 'srv_creator');
    assert.deepEqual(afterUnpin, ['srv_creator']);
    assert.deepEqual(getPinnedServerIds(order, afterUnpin), ['srv_atelier', 'srv_lab']);
    assert.deepEqual(getUnpinnedServerIds(order, afterUnpin), ['srv_creator']);

    const afterRepin = togglePinnedServer(afterUnpin, 'srv_creator');
    assert.deepEqual(afterRepin, []);
    assert.deepEqual(getPinnedServerIds(order, afterRepin), order);
  });

  it('filters democratic polls hub posts by type cleanly', () => {
    const rfcWithPoll = { flair: 'RFC / Proposal', poll: { question: 'Adopt?', options: [] } };
    const debateNoPoll = { flair: 'Debate' };
    assert.equal(matchesPollsTypeFilter(rfcWithPoll, 'all'), true);
    assert.equal(matchesPollsTypeFilter(rfcWithPoll, 'polls'), true);
    assert.equal(matchesPollsTypeFilter(rfcWithPoll, 'proposals'), true);
    assert.equal(matchesPollsTypeFilter(rfcWithPoll, 'debates'), false);
    assert.equal(matchesPollsTypeFilter(debateNoPoll, 'polls'), false);
    assert.equal(matchesPollsTypeFilter(debateNoPoll, 'debates'), true);
  });

  it('builds Latest Status and Latest Story lists cleanly with search filtering', () => {
    const statuses = buildLatestStatusesList(social.users, social.statuses, social.currentUserId);
    assert.ok(statuses.length >= 3);
    assert.ok(statuses.every((s) => s.text.length > 0 && !s.user.isBot));

    const filteredStatuses = buildLatestStatusesList(
      social.users,
      social.statuses,
      social.currentUserId,
      'aria'
    );
    assert.ok(filteredStatuses.some((s) => s.user.id === 'user_aria'));

    const stories = buildLatestStoriesList(social.users, social.statuses, social.currentUserId);
    assert.ok(stories.length >= 2);
    assert.ok(stories.every((s) => Boolean(s.latestStory.id) && s.storyCount >= 1));
  });
});
