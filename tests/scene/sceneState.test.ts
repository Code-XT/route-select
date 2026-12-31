import { describe, expect, it } from 'vitest';
import { DEFAULT_SCENE, sceneForDate, sceneForPicks } from '../../src/scene/sceneState';
import { litPath, townscape } from '../../src/scene/townscape';

describe('scene state', () => {
  it('follows the clock and the season on the title screen', () => {
    expect(sceneForDate(new Date(2026, 11, 31, 22))).toMatchObject({ time: 'night', weather: 'snow' });
    expect(sceneForDate(new Date(2026, 3, 3, 12))).toMatchObject({ time: 'day', weather: 'petals', lights: 0 });
    expect(sceneForDate(new Date(2026, 9, 3, 18))).toMatchObject({ time: 'dusk', weather: 'leaves' });
  });

  it('adds one layer per New Game answer', () => {
    expect(sceneForPicks([])).toEqual(DEFAULT_SCENE);
    expect(sceneForPicks(['cry'])).toEqual({ ...DEFAULT_SCENE, weather: 'rain' });
    expect(sceneForPicks(['cry', 'long', 'old', 'gem', 'any'])).toEqual({
      weather: 'rain',
      time: 'dawn',
      town: 'old',
      lights: 0.04,
    });
  });

  it('keeps horror at night whatever the length', () => {
    expect(sceneForPicks(['scary', 'any']).time).toBe('night');
  });

  it('lights more windows as the lights go up', () => {
    const { windows } = townscape('metro');
    expect(litPath(windows, 0)).toBe('');
    expect(litPath(windows, 0.9).length).toBeGreaterThan(litPath(windows, 0.1).length);
  });
});
