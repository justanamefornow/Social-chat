import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_NOTION_PROPERTY_TYPES, Database, DatabaseProperty, Page } from '../types/workspace';
import { getRawPropertyValue } from './rollups';
import {
  clampShortIndex,
  collectPinterestPins,
  collectVerticalShorts,
  collectYouTubeVideos,
  extractPinTopics,
  filterPinsByTopic,
  formatCompactViews,
} from './mediaFeeds';
import { createSeededSocialBundle } from '../data/socialSeedData';

describe('Notion 22-Property Audit & Rollup Value Extraction', () => {
  it('registers all 22 standard Notion property types without duplicates', () => {
    assert.equal(ALL_NOTION_PROPERTY_TYPES.length, 22);
    const unique = new Set(ALL_NOTION_PROPERTY_TYPES);
    assert.equal(unique.size, 22);
    for (const required of ['title', 'person', 'created_by', 'last_edited_by', 'formula', 'relation', 'rollup', 'unique_id', 'button']) {
      assert.ok(unique.has(required as (typeof ALL_NOTION_PROPERTY_TYPES)[number]), `Missing property type: ${required}`);
    }
  });

  it('extracts created_by, last_edited_by, and person values cleanly', () => {
    const page: Page = {
      id: 'row_1',
      title: 'Test Row',
      icon: '📄',
      cover: '',
      coverPosition: 50,
      parentId: null,
      databaseId: 'db_1',
      isFavorite: false,
      isTrashed: false,
      isPublic: false,
      style: { font: 'sans', smallText: false, fullWidth: false, locked: false },
      createdAt: '2026-01-01T10:00:00.000Z',
      updatedAt: '2026-01-02T12:00:00.000Z',
      createdBy: 'Sora Takahashi',
      lastEditedBy: 'Nadia Voss',
      blocks: [],
      propertyValues: {
        prop_owner: 'Sora Takahashi',
      },
    };
    const db = { id: 'db_1', properties: [], views: [], automations: [], templates: [] } as unknown as Database;

    const createdByProp: DatabaseProperty = { id: 'p_cb', name: 'Created By', type: 'created_by' };
    const editedByProp: DatabaseProperty = { id: 'p_eb', name: 'Last Edited By', type: 'last_edited_by' };
    const personProp: DatabaseProperty = { id: 'prop_owner', name: 'Owner', type: 'person' };

    assert.equal(getRawPropertyValue(page, createdByProp, db), 'Sora Takahashi');
    assert.equal(getRawPropertyValue(page, editedByProp, db), 'Nadia Voss');
    assert.equal(getRawPropertyValue(page, personProp, db), 'Sora Takahashi');
  });
});

describe('Dedicated Media Feeds (YouTube Videos, Shorts & Pinterest Pins)', () => {
  const social = createSeededSocialBundle().social;

  it('collects YouTube 16:9 videos, vertical 9:16 shorts, and Pinterest pins separately', () => {
    const videos = collectYouTubeVideos(social);
    const shorts = collectVerticalShorts(social);
    const pins = collectPinterestPins(social);

    assert.ok(videos.length >= 4, `Expected >= 4 videos, got ${videos.length}`);
    assert.ok(shorts.length >= 4, `Expected >= 4 shorts, got ${shorts.length}`);
    assert.ok(pins.length >= 6, `Expected >= 6 pins, got ${pins.length}`);

    for (const v of videos) {
      assert.equal(v.mediaType, 'video');
      assert.equal(v.aspectRatio, '16:9');
    }
    for (const s of shorts) {
      assert.equal(s.mediaType, 'short');
      assert.equal(s.aspectRatio, '9:16');
    }
    for (const p of pins) {
      assert.ok(p.mediaType === 'image' || p.mediaType === 'gif');
    }
  });

  it('extracts ordered pin topics and filters pins accurately by topic and search query', () => {
    const pins = collectPinterestPins(social);
    const topics = extractPinTopics(pins);

    assert.equal(topics[0], 'All');
    assert.ok(topics.includes('Architecture'));
    assert.ok(topics.includes('Design'));

    const archPins = filterPinsByTopic(pins, 'Architecture');
    assert.ok(archPins.length >= 1);
    for (const pin of archPins) {
      const matches =
        pin.category.toLowerCase() === 'architecture' ||
        pin.tags.some((t) => t.toLowerCase() === 'architecture');
      assert.ok(matches);
    }

    const searched = filterPinsByTopic(pins, 'All', 'concrete');
    assert.ok(searched.length >= 1);
  });

  it('clamps short feed indices and formats compact view counts', () => {
    assert.equal(clampShortIndex(-2, 4), 0);
    assert.equal(clampShortIndex(1, 4), 1);
    assert.equal(clampShortIndex(9, 4), 3);
    assert.equal(clampShortIndex(0, 0), 0);

    assert.equal(formatCompactViews(420), '420 views');
    assert.equal(formatCompactViews(18400), '18.4K views');
    assert.equal(formatCompactViews(2_500_000), '2.5M views');
  });
});
