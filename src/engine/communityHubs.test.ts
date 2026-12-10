import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createSeededBoardListings,
  createSeededGames,
  createSeededJobsHub,
  createSeededPoliticalMeasures,
  DEFAULT_BOARD_VISIBLE_TYPES,
} from '../data/communityHubsSeedData';
import {
  addCvExperienceEntry,
  castPoliticalBallotVote,
  computeBallotResults,
  computeWeeklyGigCapacity,
  createContractFromMatch,
  filterAndSortGames,
  filterBoardListings,
  getRemainingSwipeDeck,
  groupGamesByGenre,
  signJobContract,
  swipeJobCard,
  toggleBoardVisibleType,
  toggleWeeklyAvailabilitySlot,
  updateContractHours,
} from './communityHubs';

describe('Community Hubs Engine (Political Voting, Gaming, Public Board, Jobs)', () => {
  it('casts referendum and ranked-choice political ballots and computes live receipts & tallies', () => {
    const measures = createSeededPoliticalMeasures();
    const refMeasure = measures[0];
    const voted = castPoliticalBallotVote(refMeasure, 'user_me', { optionId: 'opt_24a_yes' });
    const result = computeBallotResults(voted, 'user_me');
    assert.equal(result.userVotedOptionId, 'opt_24a_yes');
    assert.ok(result.receiptCode?.startsWith('CV-'));
    assert.equal(result.totalVoters, 5);

    const ranked = measures[1];
    const rankedVoted = castPoliticalBallotVote(ranked, 'user_me', {
      rankedOrder: ['opt_m09_bike', 'opt_m09_rail', 'opt_m09_ferry'],
    });
    const rankedRes = computeBallotResults(rankedVoted, 'user_me');
    assert.deepEqual(rankedRes.userRankedOrder, ['opt_m09_bike', 'opt_m09_rail', 'opt_m09_ferry']);
    assert.equal(rankedRes.userVotedOptionId, 'opt_m09_bike');
  });

  it('filters, sorts, and groups games cleanly by genre and collaboration needs', () => {
    const games = createSeededGames();
    const adventure = filterAndSortGames(games, { genre: 'Adventure' });
    assert.equal(adventure.length, 1);
    assert.equal(adventure[0].id, 'game_alpine_odyssey');

    const popular = filterAndSortGames(games, { sort: 'popular' });
    assert.ok(popular[0].playersCount >= popular[1].playersCount);

    const grouped = groupGamesByGenre(games);
    assert.ok(grouped.length >= 5);
    assert.equal(grouped[0].genre, 'Adventure');
  });

  it('customizes visible Public Board categories and filters products, services, and servers', () => {
    const listings = createSeededBoardListings();
    const withoutProducts = toggleBoardVisibleType(DEFAULT_BOARD_VISIBLE_TYPES, 'product');
    assert.equal(withoutProducts.includes('product'), false);

    const visible = filterBoardListings(listings, { visibleTypes: withoutProducts });
    assert.ok(visible.length > 0);
    assert.ok(visible.every((l) => l.type !== 'product'));

    const serverRecruits = filterBoardListings(listings, {
      visibleTypes: DEFAULT_BOARD_VISIBLE_TYPES,
      activeType: 'server_recruiting',
    });
    assert.ok(serverRecruits.length >= 2);
    assert.ok(serverRecruits.every((l) => l.type === 'server_recruiting'));

    // Cannot hide the very last remaining visible category
    assert.deepEqual(toggleBoardVisibleType(['service'], 'service'), ['service']);
  });

  it('swipes Tinder-style job cards, respects preferences, creates matches, and updates CV', () => {
    const hub = createSeededJobsHub();
    const remainingBefore = getRemainingSwipeDeck(hub);
    assert.ok(remainingBefore.length >= 2);
    const targetCard = remainingBefore[0];

    const entryOnlyHub = {
      ...hub,
      preferences: {
        ...hub.preferences!,
        experienceLevels: ['Entry / Junior' as const],
        respectPreferencesInDeck: true,
      },
    };
    const entryDeck = getRemainingSwipeDeck(entryOnlyHub);
    assert.ok(entryDeck.length >= 1);
    assert.ok(entryDeck.every((c) => c.experienceLevel === 'Entry / Junior'));

    const { nextHub, createdMatch } = swipeJobCard(hub, targetCard.id, 'like');
    assert.ok(nextHub.likedIds.includes(targetCard.id));
    assert.equal(getRemainingSwipeDeck(nextHub).length, remainingBefore.length - 1);
    if (targetCard.mutualInterest) {
      assert.ok(createdMatch);
      assert.equal(createdMatch.cardId, targetCard.id);
    }

    const updatedCv = addCvExperienceEntry(nextHub.cv, {
      role: 'Design Technologist',
      company: 'Studio North',
      period: '2026',
      summary: 'Built tactile web interfaces.',
    });
    assert.equal(updatedCv.experiences.length, nextHub.cv.experiences.length + 1);
    assert.equal(updatedCv.experiences[0].role, 'Design Technologist');
  });

  it('creates and signs multi-job contracts, tracks weekly gig capacity, and toggles availability slots', () => {
    const hub = createSeededJobsHub();
    const firstMatch = hub.matches[0];
    assert.ok(firstMatch);

    const { nextHub, contract } = createContractFromMatch(hub, firstMatch.id, 'Aria Chen');
    assert.ok(contract);
    assert.equal(nextHub.activeTab, 'contracts');
    assert.equal(nextHub.activeContractId, contract.id);

    const signedContracts = signJobContract(
      nextHub.contracts || [],
      contract.id,
      'Alex Rivera',
      14,
      '2026-12-04T12:00:00.000Z'
    );
    const signed = signedContracts.find((c) => c.id === contract.id);
    assert.equal(signed?.status, 'Signed & Active');
    assert.equal(signed?.signedByName, 'Alex Rivera');
    assert.equal(signed?.hoursPerWeek, 14);
    assert.ok(signed?.documentCode?.startsWith('DOC-'));

    // Multi-job gig stacking: seeded active contract (8 hrs) + newly signed contract (14 hrs) = 22 hrs
    const capacity = computeWeeklyGigCapacity(signedContracts, 36);
    assert.equal(capacity.activeContractsCount, 2);
    assert.equal(capacity.committedHours, 22);
    assert.equal(capacity.remainingHours, 14);
    assert.equal(capacity.isOverbooked, false);

    // Updating hours beyond capacity flags overbooked cleanly
    const heavyContracts = updateContractHours(signedContracts, contract.id, 35);
    const heavyCapacity = computeWeeklyGigCapacity(heavyContracts, 36);
    assert.equal(heavyCapacity.committedHours, 43);
    assert.equal(heavyCapacity.isOverbooked, true);

    // Toggle weekly availability schedule slot
    const toggled = toggleWeeklyAvailabilitySlot(hub.weeklyAvailability!, 'Sat', 'Morning');
    assert.ok(toggled.Sat.includes('Morning'));
    const toggledBack = toggleWeeklyAvailabilitySlot(toggled, 'Sat', 'Morning');
    assert.equal(toggledBack.Sat.includes('Morning'), false);
  });

  it('adds/removes persistent job tags and prioritizes matching opportunities in the swipe deck', async () => {
    const { addJobTag, removeJobTag } = await import('./communityHubs');
    const hub = createSeededJobsHub();

    const tags = addJobTag(['remote'], '  #WebGL ');
    assert.deepEqual(tags, ['remote', 'webgl']);
    assert.deepEqual(addJobTag(tags, 'WEBGL'), ['remote', 'webgl']);
    assert.deepEqual(removeJobTag(tags, 'remote'), ['webgl']);

    const webglDeck = getRemainingSwipeDeck({
      ...hub,
      selectedTags: ['webgl'],
    });
    assert.equal(webglDeck.length, 1);
    assert.equal(webglDeck[0].id, 'job_role_2');

    // Clearing tags shows all preference-matching cards
    const allDeck = getRemainingSwipeDeck({
      ...hub,
      selectedTags: [],
    });
    assert.ok(allDeck.length >= 4);
  });
});

