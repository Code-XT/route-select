import { Link } from 'react-router-dom';
import { usePageTitle } from '../layout/usePageTitle';
import { Scene } from '../scene/Scene';
import { LOST_SCENE } from '../scene/sceneState';
import { Textbox } from '../ui/Textbox';
import styles from './NotFound.module.css';

export function NotFound({ message }: { message?: string }) {
  usePageTitle('Missing route');
  return (
    <div className={styles.page}>
      <Scene {...LOST_SCENE} />
      <Textbox name="Yuzu" className={styles.box}>
        <h1 className={styles.title}>This route doesn&apos;t exist.</h1>
        <p className={styles.text}>
          {message ??
            "The last train left and this stop isn't on the map. Check the address for a typo, or search for the page by name."}
        </p>
        <div className={styles.actions}>
          <Link to="/" className="btn main">
            Back to title screen
          </Link>
          <Link to="/search" className="btn">
            Search VNDB
          </Link>
        </div>
      </Textbox>
    </div>
  );
}
