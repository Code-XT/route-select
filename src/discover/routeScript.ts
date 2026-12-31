import type { Filter } from '../api/types';

export interface RouteChoice {
  key: string;
  label: string;
  reply: string;
  filters: Filter[];
}

export interface RouteStep {
  id: string;
  lines: string[];
  choices: RouteChoice[];
}

// Tag ids resolved with `node scripts/resolve-tags.mjs` against the live VNDB API.
// Iyashikei has no VNDB tag; the "warm" mood pairs Slice of Life with Friendship instead.
export const ROUTE_TAGS = {
  Nakige: 'g596',
  SliceOfLife: 'g454',
  Friendship: 'g710',
  Mystery: 'g19',
  TimeLoop: 'g349',
  Romance: 'g96',
  Horror: 'g7',
} as const;

const tag = (id: string): Filter => ['tag', '=', [id, 0, 0]];

export const routeScript: RouteStep[] = [
  {
    id: 'mood',
    lines: [
      "Oh, a reader with opinions. Good — I like those better than the ones who say 'anything'.",
      "Five questions, and then I hand you a route. No peeking at the ending first.",
    ],
    choices: [
      {
        key: 'cry',
        label: 'Wreck me. I want to cry on a Tuesday.',
        reply: 'Nakige it is. Bring tissues — and maybe a backup heart.',
        filters: [tag(ROUTE_TAGS.Nakige)],
      },
      {
        key: 'warm',
        label: 'Something warm. Nobody dies.',
        reply: "Cozy and friendly. I'll keep the knives in the drawer.",
        filters: [tag(ROUTE_TAGS.SliceOfLife), tag(ROUTE_TAGS.Friendship)],
      },
      {
        key: 'headhurt',
        label: 'Make my head hurt.',
        reply: "Mystery or a time loop. I'll let the universe decide which headache you deserve.",
        filters: [
          [
            'or',
            tag(ROUTE_TAGS.Mystery),
            tag(ROUTE_TAGS.TimeLoop),
          ],
        ],
      },
      {
        key: 'romance',
        label: 'I want to fall in love, preferably with a whole sky.',
        reply: 'Romance. Bold of you to assume your heart comes back intact.',
        filters: [tag(ROUTE_TAGS.Romance)],
      },
      {
        key: 'scary',
        label: "Scare me. I'm done sleeping anyway.",
        reply: "Horror. I'll be right here, narrating from behind a cushion.",
        filters: [tag(ROUTE_TAGS.Horror)],
      },
      {
        key: 'surprise',
        label: 'Surprise me. I trust you.',
        reply: "You trust me? Dangerous. Let's pretend you didn't say that and pick something anyway.",
        filters: [],
      },
    ],
  },
  {
    id: 'length',
    lines: [
      'Next, the practical part.',
      'How many evenings am I taking from you?',
    ],
    choices: [
      {
        key: 'short',
        label: 'One sitting. I have a bedtime.',
        reply: 'A short night. Good — I have more stops planned.',
        filters: [
          [
            'or',
            ['length', '=', 1],
            ['length', '=', 2],
          ],
        ],
      },
      {
        key: 'medium',
        label: 'A weekend.',
        reply: "Medium. The sweet spot between 'nice' and 'what happened to the sun?'",
        filters: [['length', '=', 3]],
      },
      {
        key: 'long',
        label: 'Take your time. I want to live there.',
        reply: "Long. I'd say I'll water the plants, but you'll be the one living inside.",
        filters: [
          [
            'or',
            ['length', '=', 4],
            ['length', '=', 5],
          ],
        ],
      },
      {
        key: 'any',
        label: 'Length is a social construct.',
        reply: "No length filter. Chaos, my favourite genre.",
        filters: [],
      },
    ],
  },
  {
    id: 'era',
    lines: ['Now, when was this made? Old and dusty, or new and shiny?'],
    choices: [
      {
        key: 'new',
        label: 'Something recent.',
        reply: '2020 or later. Fresh ink.',
        filters: [['released', '>=', '2020-01-01']],
      },
      {
        key: 'old',
        label: 'Give me a classic from before 2010.',
        reply: "2009 and earlier. Wear a coat, it's retro in there.",
        filters: [['released', '<=', '2009-12-31']],
      },
      {
        key: 'any',
        label: 'Any era.',
        reply: 'Any year. Timeless of me, honestly.',
        filters: [],
      },
    ],
  },
  {
    id: 'fame',
    lines: [
      'Almost there. How famous should your next obsession be?',
      "Hidden gem, or something everyone's already cried about?",
    ],
    choices: [
      {
        key: 'gem',
        label: "A hidden gem nobody's heard of.",
        reply: "Hidden gem. You're going to be so smug about finding it first.",
        filters: [
          ['votecount', '>=', 30],
          ['votecount', '<=', 300],
          ['rating', '>=', 75],
        ],
      },
      {
        key: 'classic',
        label: 'Give me the classic everyone knows.',
        reply: 'A classic. Time to see what all the fuss is about.',
        filters: [['votecount', '>=', 1000]],
      },
      {
        key: 'either',
        label: 'Either. Surprise me.',
        reply: 'Fame is a construct. Moving on.',
        filters: [],
      },
    ],
  },
  {
    id: 'language',
    lines: [
      "Last one, then I go and fetch your route.",
      'Does it have to be in English?',
    ],
    choices: [
      {
        key: 'english',
        label: 'English, please.',
        reply: "English it is. I'll ask for the 100 highest-rated matches and pick one you don't already own.",
        filters: [['lang', '=', 'en']],
      },
      {
        key: 'any',
        label: "I'm brave. Any language.",
        reply: 'No language filter. Machine translation counts as an adventure.',
        filters: [],
      },
    ],
  },
];

/** Keys such as "any" repeat across steps, so pass the step when it is known. */
export function findChoice(key: string, stepIndex?: number): RouteChoice | undefined {
  const steps = stepIndex == null ? routeScript : routeScript.slice(stepIndex, stepIndex + 1);
  for (const step of steps) {
    const hit = step.choices.find((choice) => choice.key === key);
    if (hit) return hit;
  }
  return undefined;
}
