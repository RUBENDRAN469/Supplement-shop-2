const SEARCH_HISTORY_KEY = 'aurea_recent_searches_v1';
const MAX_HISTORY_ITEMS = 6;

export function getRecentSearches() {
  try {
    const raw = window.localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item) => typeof item === 'string' && item.trim().length > 0).slice(0, MAX_HISTORY_ITEMS)
      : [];
  } catch {
    return [];
  }
}

export function saveRecentSearch(term) {
  const cleaned = String(term || '').trim();
  if (!cleaned || cleaned.length < 2) return getRecentSearches();

  const existing = getRecentSearches();
  const deduped = [
    cleaned,
    ...existing.filter((item) => item.toLowerCase() !== cleaned.toLowerCase()),
  ].slice(0, MAX_HISTORY_ITEMS);

  try {
    window.localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(deduped));
  } catch {
    // Ignore storage quota issues
  }
  return deduped;
}

export function removeRecentSearch(term) {
  const target = String(term || '').toLowerCase();
  const next = getRecentSearches().filter((item) => item.toLowerCase() !== target);
  try {
    window.localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
  return next;
}

export function clearRecentSearches() {
  try {
    window.localStorage.removeItem(SEARCH_HISTORY_KEY);
  } catch {
    // Ignore storage quota issues
  }
  return [];
}
