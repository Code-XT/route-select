import { Link } from 'react-router-dom';
import { usePageTitle } from '../layout/usePageTitle';
import { Textbox } from '../ui/Textbox';
import styles from './NotFound.module.css';

export function NotFound({ message }: { message?: string }) {
  usePageTitle('Missing route');
  return (
    <div className={`wrap ${styles.page}`}>
      <div className={styles.code} aria-hidden="true">
        404
      </div>
      <Textbox name="Yuzu" className={styles.box}>
        <h1 className={styles.title}>This route doesn&apos;t exist… yet.</h1>
        <p className={styles.text}>
          {message ??
            "We flipped ahead in the script and found a blank page. Maybe the id has a typo, or maybe this branch was never written."}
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
