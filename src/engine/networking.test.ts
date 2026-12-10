import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addNetworkOption,
  filterAndSortNetworkProfiles,
  filterSuggestedOptions,
  removeNetworkOption,
} from './networking';
import { createSeededNetworkProfiles, SUGGESTED_NETWORK_OPTIONS } from '../data/networkingSeedData';

describe('networking engine', () => {
  it('adds and removes persistent options without duplicates', () => {
    let opts: string[] = ['design'];
    opts = addNetworkOption(opts, '  #Coffee  ');
    assert.deepEqual(opts, ['design', 'coffee']);

    opts = addNetworkOption(opts, 'DESIGN');
    assert.deepEqual(opts, ['design', 'coffee']);

    opts = addNetworkOption(opts, '   ');
    assert.deepEqual(opts, ['design', 'coffee']);

    opts = removeNetworkOption(opts, 'Design');
    assert.deepEqual(opts, ['coffee']);
  });

  it('filters suggested options excluding already saved items', () => {
    const filtered = filterSuggestedOptions(SUGGESTED_NETWORK_OPTIONS, ['coffee', 'coding'], 'co');
    assert.ok(!filtered.includes('coffee'));
    assert.ok(!filtered.includes('coding'));
    assert.ok(filtered.includes('co-working'));
  });

  it('excludes global profiles when locationFilterEnabled is true and sorts nearest first', () => {
    const profiles = createSeededNetworkProfiles();
    const results = filterAndSortNetworkProfiles(profiles, {
      savedOptions: [],
      locationFilterEnabled: true,
      maxDistanceKm: 25,
      selectedArea: 'All Nearby',
      sortBy: 'nearest',
      onlineOnly: false,
    });

    assert.ok(results.length > 0);
    assert.ok(results.every((r) => r.profile.isNearby));
    for (let i = 1; i < results.length; i++) {
      assert.ok(results[i - 1].profile.distanceKm <= results[i].profile.distanceKm);
    }
  });

  it('includes global profiles when locationFilterEnabled is false', () => {
    const profiles = createSeededNetworkProfiles();
    const results = filterAndSortNetworkProfiles(profiles, {
      savedOptions: ['typography'],
      locationFilterEnabled: false,
      maxDistanceKm: 5,
      selectedArea: 'Mission District',
      sortBy: 'nearest',
      onlineOnly: false,
    });

    const ids = results.map((r) => r.profile.id);
    assert.ok(ids.includes('net_kenji_global'), 'Expected Tokyo profile when location filter is OFF');
    assert.ok(ids.includes('net_sora'), 'Expected local profile matching typography');
    assert.ok(results.every((r) => r.matchedOptions.includes('typography')));
  });

  it('combines location radius + area + selected options accurately', () => {
    const profiles = createSeededNetworkProfiles();
    const results = filterAndSortNetworkProfiles(profiles, {
      savedOptions: ['coding', 'founders'],
      locationFilterEnabled: true,
      maxDistanceKm: 5,
      selectedArea: 'SoMa',
      sortBy: 'interests',
      onlineOnly: true,
    });

    assert.ok(results.length >= 2);
    assert.ok(results.every((r) => r.profile.area === 'SoMa'));
    assert.ok(results.every((r) => r.profile.online));
    // Devon matches both 'coding' and 'founders', so should rank ahead or equal
    assert.equal(results[0].profile.id, 'net_devon');
    assert.deepEqual(results[0].matchedOptions, ['coding', 'founders']);
  });
});
