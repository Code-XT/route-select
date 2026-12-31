import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router-dom';
import { countPage } from '../analytics';
import { onThrottle } from '../api/kana';
import { getHistory, type Visit } from '../history/history';
import { useSettings } from '../settings/settings';
import { Dialog } from '../ui/Dialog';
import { QuickMenu } from '../ui/QuickMenu';
import { ToastHost, toast } from '../ui/Toast';
import styles from './AppShell.module.css';

const KIND_LABEL: Record<string, string> = {
  vn: 'VN',
  character: 'Character',
  staff: 'Staff',
  producer: 'Producer',
  tag: 'Tag',
  trait: 'Trait',
  release: 'Release',
  search: 'Search',
  page: 'Page',
};

export function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const [settings] = useSettings();
  const [logOpen, setLogOpen] = useState(false);
  const [history, setHistory] = useState<Visit[]>(() => getHistory());

  useEffect(() => countPage(location.pathname), [location.pathname]);

  useEffect(() => {
    const main = mainRef.current;
    // A page may already have put the cursor somewhere useful, such as the search box.
    if (main && !main.contains(document.activeElement)) main.focus({ preventScroll: true });
  }, [location.pathname]);

  useEffect(() => {
    if (settings.reduceMotion) {
      document.documentElement.dataset.reduceMotion = 'true';
    } else {
      delete document.documentElement.dataset.reduceMotion;
    }
  }, [settings.reduceMotion]);

  useEffect(() => {
    return onThrottle(() => {
      toast('Yuzu: "VNDB asked us to slow down. Give it a few seconds…"');
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = document.activeElement as HTMLElement | null;
      if (
        el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.tagName === 'SELECT' ||
          el.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      const search = document.querySelector<HTMLInputElement>('[data-search-input]');
      if (search) {
        search.focus();
      } else {
        navigate('/search');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  function openLog() {
    setHistory(getHistory());
    setLogOpen(true);
  }

  return (
    <div className={styles.shell}>
      <a href="#main" className={styles.skipLink}>
        Skip to main content
      </a>
      <main id="main" ref={mainRef} className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
      <QuickMenu onLog={openLog} logOpen={logOpen} />
      <ToastHost />
      <ScrollRestoration />
      <Dialog
        open={logOpen}
        onClose={() => setLogOpen(false)}
        nameplate="Backlog"
        title="Where you've been"
        wide
      >
        {history.length === 0 ? (
          <p className="muted">
            The backlog is empty. Pages you visit will show up here, like lines you've already read.
          </p>
        ) : (
          <ol className={styles.logList}>
            {history.map((visit, i) => (
              <li key={`${visit.path}-${visit.at}-${i}`}>
                <Link to={visit.path} onClick={() => setLogOpen(false)}>
                  <span className={styles.logKind}>{KIND_LABEL[visit.kind] ?? visit.kind}</span>
                  <span className={styles.logTitle}>{visit.title}</span>
                  <span className={styles.logPath}>{visit.path}</span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </Dialog>
    </div>
  );
}
