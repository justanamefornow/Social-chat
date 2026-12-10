import { NetworkingState, NetworkProfile } from '../types/social';

export interface FilteredNetworkProfile {
  profile: NetworkProfile;
  matchedOptions: string[];
}

export function normalizeNetworkOption(raw: string): string {
  return raw.trim().toLowerCase().replace(/^#+/, '').replace(/\s+/g, ' ');
}

export function addNetworkOption(options: string[], raw: string): string[] {
  const normalized = normalizeNetworkOption(raw);
  if (!normalized) return options;
  if (options.some((o) => normalizeNetworkOption(o) === normalized)) {
    return options;
  }
  return [...options, normalized];
}

export function removeNetworkOption(options: string[], target: string): string[] {
  const normalized = normalizeNetworkOption(target);
  return options.filter((o) => normalizeNetworkOption(o) !== normalized);
}

export function filterSuggestedOptions(
  allOptions: string[],
  savedOptions: string[],
  query: string
): string[] {
  const savedSet = new Set(savedOptions.map(normalizeNetworkOption));
  const q = normalizeNetworkOption(query);
  return allOptions.filter((opt) => {
    const norm = normalizeNetworkOption(opt);
    if (savedSet.has(norm)) return false;
    if (!q) return true;
    return norm.includes(q);
  });
}

export function computeMatchedOptions(
  profile: NetworkProfile,
  savedOptions: string[]
): string[] {
  if (savedOptions.length === 0) return [];
  const searchable = [
    ...profile.interests,
    profile.role,
    profile.lookingFor,
    profile.area,
    profile.city,
    profile.bio,
  ]
    .join(' ')
    .toLowerCase();

  return savedOptions.filter((opt) => {
    const norm = normalizeNetworkOption(opt);
    if (!norm) return false;
    if (profile.interests.some((i) => i.toLowerCase() === norm || i.toLowerCase().includes(norm))) {
      return true;
    }
    return searchable.includes(norm);
  });
}

export function filterAndSortNetworkProfiles(
  profiles: NetworkProfile[],
  state: Pick<
    NetworkingState,
    | 'savedOptions'
    | 'locationFilterEnabled'
    | 'maxDistanceKm'
    | 'selectedArea'
    | 'sortBy'
    | 'onlineOnly'
  >,
  liveSearchQuery: string = ''
): FilteredNetworkProfile[] {
  const query = normalizeNetworkOption(liveSearchQuery);

  const results: FilteredNetworkProfile[] = [];

  for (const profile of profiles) {
    if (state.onlineOnly && !profile.online) continue;

    if (state.locationFilterEnabled) {
      if (!profile.isNearby) continue;
      if (state.maxDistanceKm !== null && profile.distanceKm > state.maxDistanceKm) {
        continue;
      }
      if (
        state.selectedArea &&
        state.selectedArea !== 'All Nearby' &&
        profile.area.toLowerCase() !== state.selectedArea.toLowerCase()
      ) {
        continue;
      }
    }

    const matchedOptions = computeMatchedOptions(profile, state.savedOptions);

    if (state.savedOptions.length > 0 && matchedOptions.length === 0) {
      continue;
    }

    if (query) {
      const haystack = [
        profile.displayName,
        profile.handle,
        profile.role,
        profile.area,
        profile.city,
        profile.bio,
        profile.lookingFor,
        ...profile.interests,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) continue;
    }

    results.push({ profile, matchedOptions });
  }

  results.sort((a, b) => {
    if (state.sortBy === 'online') {
      if (a.profile.online !== b.profile.online) return a.profile.online ? -1 : 1;
      return a.profile.distanceKm - b.profile.distanceKm;
    }
    if (state.sortBy === 'interests') {
      if (b.matchedOptions.length !== a.matchedOptions.length) {
        return b.matchedOptions.length - a.matchedOptions.length;
      }
      if (a.profile.online !== b.profile.online) return a.profile.online ? -1 : 1;
      return a.profile.distanceKm - b.profile.distanceKm;
    }
    // Default: 'nearest' — sort by distance when location filter is on, otherwise by match count then distance
    if (state.locationFilterEnabled) {
      if (a.profile.distanceKm !== b.profile.distanceKm) {
        return a.profile.distanceKm - b.profile.distanceKm;
      }
      return b.matchedOptions.length - a.matchedOptions.length;
    }
    if (b.matchedOptions.length !== a.matchedOptions.length) {
      return b.matchedOptions.length - a.matchedOptions.length;
    }
    return a.profile.distanceKm - b.profile.distanceKm;
  });

  return results;
}

export function formatDistanceLabel(profile: NetworkProfile): string {
  if (profile.isNearby) {
    if (profile.distanceKm < 1) {
      return `${Math.round(profile.distanceKm * 1000)}m · ${profile.area}`;
    }
    return `${profile.distanceKm.toFixed(1)} km · ${profile.area}`;
  }
  return profile.city;
}
