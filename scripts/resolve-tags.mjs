#!/usr/bin/env node
// Resolves VNDB tag names used by the New Game route script to their g#### ids.
// Usage: node scripts/resolve-tags.mjs
// Prints a JSON object mapping each tag name to its first search hit (or null).

const TAGS = [
  'Nakige',
  'Slice of Life',
  'Friendship',
  'Mystery',
  'Time Loop',
  'Romance',
  'Horror',
];

const ENDPOINT = 'https://api.vndb.org/kana/tag';

async function resolve(name) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filters: ['search', '=', name],
      fields: 'id,name',
      results: 25,
    }),
  });
  if (!res.ok) {
    throw new Error(`VNDB ${res.status} while resolving tag "${name}"`);
  }
  const data = await res.json();
  const hit = (data.results ?? []).find((r) => r.name === name || r.name?.toLowerCase() === name.toLowerCase());
  return hit ? hit.id : null;
}

const out = {};
for (const name of TAGS) {
  out[name] = await resolve(name);
  // Be polite to the shared API rate limit.
  await new Promise((r) => setTimeout(r, 250));
}
console.log(JSON.stringify(out, null, 2));
