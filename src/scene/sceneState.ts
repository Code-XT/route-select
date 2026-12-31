export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';
export type Weather =
  | 'clear'
  | 'petals'
  | 'leaves'
  | 'fireflies'
  | 'rain'
  | 'snow'
  | 'meteors'
  | 'rewind'
  | 'fog';
export type Town = 'town' | 'metro' | 'old';

export interface SceneState {
  time: TimeOfDay;
  weather: Weather;
  town: Town;
  /** Share of windows with a light on, 0–1. */
  lights: number;
}

export const DEFAULT_SCENE: SceneState = {
  time: 'dusk',
  weather: 'petals',
  town: 'town',
  lights: 0.4,
};

/** What a dead end looks like: a missing page, or a route with no result. */
export const LOST_SCENE: SceneState = { time: 'night', weather: 'fog', town: 'town', lights: 0.04 };

/** The title screen follows the visitor's own clock and season. */
export function sceneForDate(date: Date): SceneState {
  const hour = date.getHours();
  const time: TimeOfDay =
    hour < 5 ? 'night' : hour < 8 ? 'dawn' : hour < 16 ? 'day' : hour < 20 ? 'dusk' : 'night';
  const month = date.getMonth();
  const weather: Weather =
    month === 11 || month < 2
      ? 'snow'
      : month < 5
        ? 'petals'
        : month < 8
          ? time === 'night'
            ? 'fireflies'
            : 'clear'
          : 'leaves';
  const lights = { dawn: 0.2, day: 0, dusk: 0.45, night: hour < 5 ? 0.12 : 0.6 }[time];
  return { time, weather, town: 'town', lights };
}

const MOOD: Record<string, Partial<SceneState>> = {
  cry: { weather: 'rain' },
  warm: { weather: 'petals' },
  headhurt: { weather: 'rewind' },
  romance: { weather: 'fireflies' },
  scary: { weather: 'fog' },
  surprise: { weather: 'meteors' },
};
const LENGTH: Record<string, Partial<SceneState>> = {
  short: { time: 'dusk' },
  medium: { time: 'night' },
  long: { time: 'dawn' },
  any: { time: 'day' },
};
const ERA: Record<string, Partial<SceneState>> = {
  new: { town: 'metro' },
  old: { town: 'old' },
  any: { town: 'town' },
};
const FAME: Record<string, Partial<SceneState>> = {
  gem: { lights: 0.04 },
  classic: { lights: 0.95 },
  either: { lights: 0.4 },
};

/** New Game paints its scene from the answers so far, one layer per question. */
export function sceneForPicks(keys: string[]): SceneState {
  const [mood = '', length = '', era = '', fame = ''] = keys;
  const scene = { ...DEFAULT_SCENE, ...MOOD[mood], ...LENGTH[length], ...ERA[era], ...FAME[fame] };
  // These two only read against a dark sky.
  if (mood === 'scary' || (mood === 'surprise' && scene.time === 'day')) scene.time = 'night';
  return scene;
}
