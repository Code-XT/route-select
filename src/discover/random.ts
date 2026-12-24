import { QUOTE } from '../api/fields';
import { query } from '../api/queries';
import type { Quote } from '../api/types';

/** A fresh random quote from VNDB. Never cached. */
export async function randomQuote(): Promise<Quote | null> {
  const res = await query<Quote>('quote', {
    filters: ['random', '=', 1],
    fields: QUOTE,
    results: 1,
  });
  return res.results[0] ?? null;
}
