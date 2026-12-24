import type { Vn } from '../../api/types';
import { BBCode } from '../../bbcode/Render';
import { Textbox } from '../../ui/Textbox';
import styles from './vn.module.css';

export function Story({ vn }: { vn: Vn }) {
  return (
    <section id="story" aria-label="Story">
      <Textbox name="Story" caret={Boolean(vn.description)} className={styles.story}>
        {vn.description ? (
          <BBCode source={vn.description} />
        ) : (
          <p className="muted">VNDB doesn&apos;t have a description for this one yet.</p>
        )}
      </Textbox>
    </section>
  );
}
