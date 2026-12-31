import { Link, isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { KanaError } from '../api/kana';
import { Scene } from '../scene/Scene';
import { LOST_SCENE } from '../scene/sceneState';
import { Textbox } from '../ui/Textbox';
import { NotFound } from './NotFound';
import styles from './NotFound.module.css';

export function RouteErrorBoundary() {
  const error = useRouteError();

  const is404 =
    (isRouteErrorResponse(error) && error.status === 404) ||
    (error instanceof KanaError && error.status === 404);

  if (is404) {
    return <NotFound />;
  }

  const detail =
    error instanceof KanaError
      ? error.message
      : isRouteErrorResponse(error)
        ? error.statusText || `HTTP ${error.status}`
        : error instanceof Error
          ? error.message
          : '';

  return (
    <div className={styles.page} role="alert">
      <Scene {...LOST_SCENE} />
      <Textbox name="Yuzu" className={styles.box}>
        <h1 className={styles.title}>Something broke the fourth wall.</h1>
        <p className={styles.text}>
          {detail || "We hit an unexpected snag loading this scene. Let's try that again."}
        </p>
        <div className={styles.actions}>
          <button
            type="button"
            className="btn main"
            onClick={() => window.location.reload()}
          >
            Retry
          </button>
          <Link to="/" className="btn">
            Back to title screen
          </Link>
        </div>
      </Textbox>
    </div>
  );
}
