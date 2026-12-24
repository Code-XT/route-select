import { useEffect, useRef, useState } from 'react';
import { subscribeToasts } from './toast';
import styles from './Toast.module.css';

export { toast } from './toast';

interface ToastItem {
  id: number;
  message: string;
}

let nextId = 0;

export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef<Set<number>>(new Set());

  useEffect(() => {
    const unsubscribe = subscribeToasts((message) => {
      const id = ++nextId;
      setItems((prev) => [...prev.slice(-3), { id, message }]);
      const timer = window.setTimeout(() => {
        timers.current.delete(timer);
        setItems((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
      timers.current.add(timer);
    });
    const active = timers.current;
    return () => {
      unsubscribe();
      for (const t of active) window.clearTimeout(t);
      active.clear();
    };
  }, []);

  return (
    <div className={styles.toasts} aria-live="polite" aria-atomic="false">
      {items.map((t) => (
        <div key={t.id} className={styles.toast} role="status">
          {t.message}
        </div>
      ))}
    </div>
  );
}
