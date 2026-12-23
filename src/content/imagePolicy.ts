import type { VndbImage } from '../api/types';
import type { Settings } from '../settings/settings';

export type ImagePolicyResult = 'show' | 'blur' | 'hide';

export function imagePolicy(
  img: Pick<VndbImage, 'sexual' | 'violence'> | null | undefined,
  s: Settings,
): ImagePolicyResult {
  if (!img) return 'hide';
  if (img.sexual < s.sexualShowBelow && img.violence < s.violenceShowBelow) return 'show';
  if (img.sexual < s.sexualBlurBelow && img.violence < s.violenceBlurBelow) return 'blur';
  return 'hide';
}
