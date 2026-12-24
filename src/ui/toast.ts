type ToastListener = (message: string) => void;

const listeners = new Set<ToastListener>();

export function toast(message: string): void {
  for (const listener of [...listeners]) {
    try {
      listener(message);
    } catch {
      // ignore broken listener
    }
  }
}

export function subscribeToasts(listener: ToastListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
