import { Link, useLocation } from 'react-router-dom';
import styles from './QuickMenu.module.css';

export interface QuickMenuProps {
  onLog?: () => void;
  logOpen?: boolean;
}

export function QuickMenu({ onLog, logOpen }: QuickMenuProps) {
  const { pathname } = useLocation();
  const entity = /^\/[vrcspgi]\//.test(pathname);
  const searchActive = pathname.startsWith('/search') || entity;
  const listActive = pathname.startsWith('/list');
  const discoverActive = pathname.startsWith('/discover');
  const configActive = pathname.startsWith('/config');
  const homeActive = pathname === '/';

  return (
    <nav className={styles.quick} aria-label="Main navigation">
      <Link to="/" className={styles.logo}>
        Route Select
      </Link>
      <Link to="/" className={homeActive ? styles.on : ''} aria-current={homeActive ? 'page' : undefined}>
        HOME
      </Link>
      <Link
        to="/search"
        className={searchActive ? styles.on : ''}
        aria-current={searchActive ? 'page' : undefined}
      >
        SEARCH
      </Link>
      <Link
        to="/list"
        className={listActive ? styles.on : ''}
        aria-current={listActive ? 'page' : undefined}
      >
        LOAD
      </Link>
      <Link
        to="/discover"
        className={discoverActive ? styles.on : ''}
        aria-current={discoverActive ? 'page' : undefined}
      >
        DISCOVER
      </Link>
      <button
        type="button"
        className={`${styles.quickBtn} ${logOpen ? styles.on : ''}`}
        onClick={onLog}
        aria-haspopup="dialog"
        aria-expanded={Boolean(logOpen)}
      >
        LOG
      </button>
      <Link
        to="/config"
        className={configActive ? styles.on : ''}
        aria-current={configActive ? 'page' : undefined}
      >
        CONFIG
      </Link>
    </nav>
  );
}
