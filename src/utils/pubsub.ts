type Listener<T> = (value: T) => void;

export class PubSub<TMap extends Record<string, unknown>> {
  private listeners = new Map<keyof TMap, Set<Listener<any>>>();

  subscribe<K extends keyof TMap>(event: K, listener: Listener<TMap[K]>): () => void {
    const set = this.listeners.get(event) ?? new Set();
    set.add(listener as Listener<any>);
    this.listeners.set(event, set);

    return () => {
      const current = this.listeners.get(event);
      if (!current) return;
      current.delete(listener as Listener<any>);
      if (current.size === 0) this.listeners.delete(event);
    };
  }

  emit<K extends keyof TMap>(event: K, value: TMap[K]) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const listener of set) {
      listener(value);
    }
  }
}


