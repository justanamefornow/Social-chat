import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSeededBroadcastState,
  createSeededDemocracyState,
} from '../data/broadcastDemocracySeedData';
import {
  appendLiveChatMessage,
  createLiveStreamEntry,
  cyclePlaybackSpeed,
  filterLiveStreams,
  filterPodcastShows,
  formatDurationSeconds,
  toggleQueueEpisode,
  toggleSubscribeShow,
} from './broadcast';
import {
  computePeopleMandate,
  computePolicyScore,
  createPoliticalParty,
  createVerifiedPoliticalThread,
  getPartyWallItems,
  publishPolicyWallItem,
  repostPolicyToSupport,
  togglePartyMembership,
  togglePolicyVote,
} from './democracy';

test('broadcast engine filters live streams, manages podcast subscriptions, queue, speed & chat', () => {
  const seed = createSeededBroadcastState();

  // Live streams sort live ahead of scheduled
  const allStreams = filterLiveStreams(seed.streams, 'All', '');
  assert.equal(allStreams[0].status, 'live');
  assert.equal(allStreams[allStreams.length - 1].status, 'scheduled');

  // Filter podcast shows by format & query
  const videoPods = filterPodcastShows(seed.shows, 'All', 'video_podcast', '');
  assert.ok(videoPods.length >= 2);
  assert.ok(videoPods.every((s) => s.format === 'video_podcast'));

  // Subscribe toggle increments/decrements subscriber count
  const targetShow = seed.shows.find((s) => s.id === 'pod_playtest_radio')!;
  const afterSub = toggleSubscribeShow(seed, targetShow.id);
  assert.ok(afterSub.followedShowIds.includes(targetShow.id));
  assert.equal(
    afterSub.shows.find((s) => s.id === targetShow.id)!.subscriberCount,
    targetShow.subscriberCount + 1
  );

  // Queue & speed cycling
  const afterQueue = toggleQueueEpisode(seed, 'ep_game_08');
  assert.ok(afterQueue.queueEpisodeIds.includes('ep_game_08'));
  assert.equal(cyclePlaybackSpeed(1), 1.25);
  assert.equal(cyclePlaybackSpeed(2), 1);
  assert.equal(formatDurationSeconds(2940), '49:00');
  assert.equal(formatDurationSeconds(3665), '1:01:05');

  // Live chat append & creating new live stream
  const withChat = appendLiveChatMessage(seed, 'stream_studio_live', {
    id: 'msg_test',
    authorName: 'Alex Rivera',
    authorHandle: 'alex',
    authorColor: '#3b82f6',
    text: 'Great stream!',
    createdAt: new Date().toISOString(),
  });
  assert.equal(
    withChat.streams[0].chatMessages[withChat.streams[0].chatMessages.length - 1].text,
    'Great stream!'
  );

  const withNewStream = createLiveStreamEntry(withChat, {
    id: 'stream_new',
    title: 'Design Critique Live',
    hostName: 'Alex Rivera',
    hostHandle: 'alex',
    category: 'Tech & Craft',
    description: 'Live walkthrough',
    thumbnailUrl: '/src/assets/images/live_studio_stream_1796378984130.jpg',
    tags: ['design'],
    nowIso: new Date().toISOString(),
  });
  assert.equal(withNewStream.activeStreamId, 'stream_new');
  assert.equal(withNewStream.streams[0].title, 'Design Critique Live');
});

test('democracy People Mandate algorithm ranks policy packages, policies & ideas live on votes & reposts', () => {
  const seed = createSeededDemocracyState();
  const initial = computePeopleMandate(seed.policyItems, seed.parties);
  assert.ok(initial.ranked.length >= 6);
  assert.equal(initial.ranked[0].rank, 1);
  assert.ok(initial.ranked[0].score.mandateScore >= initial.ranked[1].score.mandateScore);
  assert.ok(initial.summary.totalVotesCast > 0);

  // Upvoting & reposting a lower-ranked policy raises its mandate score
  const target = seed.policyItems.find((p) => p.id === 'pol_idea_civic_stipend')!;
  const scoreBefore = computePolicyScore(target).mandateScore;
  let updated = togglePolicyVote(seed.policyItems, target.id, 'usr_new_1', 'up');
  updated = togglePolicyVote(updated, target.id, 'usr_new_2', 'up');
  const repostRes = repostPolicyToSupport(updated, target.id, 'usr_new_1', 'party_open_digital');
  assert.equal(repostRes.reposted, true);
  const updatedTarget = repostRes.items.find((p) => p.id === target.id)!;
  const scoreAfter = computePolicyScore(updatedTarget).mandateScore;
  assert.ok(scoreAfter > scoreBefore + 5);

  // Reposted policy appears on the endorsing party's wall!
  const openFutureWall = getPartyWallItems(repostRes.items, 'party_open_digital');
  assert.ok(openFutureWall.some((item) => item.id === target.id));
});

test('democracy enforces civic verification for grassroots parties, policies & political threads', () => {
  const seed = createSeededDemocracyState();
  const nowIso = new Date().toISOString();

  // Unverified user blocked from founding party or starting verified political thread
  const blockedParty = createPoliticalParty(seed.parties, {
    id: 'party_blocked',
    name: 'Unverified Party',
    emblem: '🌱',
    accentColor: '#10b981',
    tagline: 'Test',
    charter: 'Test charter',
    founderId: 'usr_me',
    founderName: 'Alex Rivera',
    isVerifiedFounder: false,
    focusAreas: ['Civic Reform'],
    nowIso,
  });
  assert.ok(blockedParty.error);
  assert.equal(blockedParty.parties.length, seed.parties.length);

  const blockedThread = createVerifiedPoliticalThread(seed.threads, {
    id: 'vt_blocked',
    title: 'Blocked Thread',
    body: 'Should not create without verification',
    category: 'Civic Reform',
    authorId: 'usr_me',
    authorName: 'Alex Rivera',
    isVerifiedAuthor: false,
    nowIso,
  });
  assert.ok(blockedThread.error);

  // Verified user creates party, joins/leaves, publishes Policy Package, and creates verified thread
  const createdPartyRes = createPoliticalParty(seed.parties, {
    id: 'party_commons_tech',
    name: 'Neighborhood Makers Party',
    emblem: '🛠️',
    accentColor: '#ea580c',
    tagline: 'Public workshops, local rail, and worker ownership.',
    charter: 'Built by verified neighborhood citizens.',
    founderId: 'usr_me',
    founderName: 'Alex Rivera',
    isVerifiedFounder: true,
    focusAreas: ['Economy & Labor', 'Housing & Transit'],
    nowIso,
  });
  assert.ok(createdPartyRes.created);
  assert.equal(createdPartyRes.created.handle, 'neighborhood_makers_party');

  const afterJoin = togglePartyMembership(createdPartyRes.parties, 'party_commons_tech', 'usr_sora');
  assert.ok(afterJoin[0].memberIds.includes('usr_sora'));

  const pubRes = publishPolicyWallItem(seed.policyItems, {
    id: 'pol_makers_pkg',
    kind: 'package',
    partyId: 'party_commons_tech',
    authorId: 'usr_me',
    authorName: 'Alex Rivera',
    isVerifiedAuthor: true,
    title: 'Local Maker Workshops & Apprenticeship Package',
    summary: 'Establishes neighborhood tool libraries and paid craft apprenticeships.',
    bulletPoints: ['Free weekend wood & electronics shops', 'Stipend for young apprentices'],
    category: 'Economy & Labor',
    nowIso,
  });
  assert.ok(pubRes.created);
  assert.equal(getPartyWallItems(pubRes.items, 'party_commons_tech').length, 1);

  const threadRes = createVerifiedPoliticalThread(seed.threads, {
    id: 'vt_ok',
    title: 'Open Hearings on Regional Rail Electrification',
    body: 'Verified citizens can propose station upgrades here.',
    category: 'Housing & Transit',
    authorId: 'usr_me',
    authorName: 'Alex Rivera',
    isVerifiedAuthor: true,
    linkedPartyId: 'party_commons_tech',
    nowIso,
  });
  assert.ok(threadRes.created);
  assert.equal(threadRes.threads.length, seed.threads.length + 1);
});
