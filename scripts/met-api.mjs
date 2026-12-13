// The Met Collection API (public, no key: https://metmuseum.github.io/), shared by the research scripts.
export const API = 'https://collectionapi.metmuseum.org/public/collection/v1';
// v1/search was retired on 2026-10-01; v1.1/search is paginated with offset and limit.
export const SEARCH = 'https://collectionapi.metmuseum.org/public/collection/v1.1/search';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** JSON, or null for a 404, or undefined if the API still fails after backoff (callers record it as unchecked). */
export async function getJSON(url) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url);
    if (res.ok) return res.json();
    if (res.status === 404) return null;
    await sleep(500 * 2 ** attempt); // the API rate-limits bursts
  }
  return undefined;
}
