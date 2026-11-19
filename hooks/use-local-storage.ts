
/**
 * Local Storage Hook
 * Safely interacts with localStorage with type safety
 */

import { useCallback, useSyncExternalStore } from "react";

const LOCAL_STORAGE_EVENT = "local-storage-change";

type LocalStorageChangeEvent = CustomEvent<{ key: string }>;

export function useLocalStorage<T>(
  key: string,
  initialValue: T
): [T, (value: T | ((val: T) => T)) => void, () => void] {
  const readValue = useCallback((): T => {
    try {
      if (typeof window === "undefined") return initialValue;

      const item = window.localStorage.getItem(key);
      return item !== null ? (JSON.parse(item) as T) : initialValue;
    } catch (error) {
      console.warn(`Error reading localStorage key "${key}":`, error);
      return initialValue;
    }
  }, [key, initialValue]);

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (typeof window === "undefined") return () => {};

      const handleStorageChange = (event: StorageEvent) => {
        if (event.key === key || event.key === null) {
          onStoreChange();
        }
      };

      const handleLocalChange = (event: Event) => {
        const customEvent = event as LocalStorageChangeEvent;

        if (customEvent.detail?.key === key) {
          onStoreChange();
        }
      };

      window.addEventListener("storage", handleStorageChange);
      window.addEventListener(LOCAL_STORAGE_EVENT, handleLocalChange);

      return () => {
        window.removeEventListener("storage", handleStorageChange);
        window.removeEventListener(LOCAL_STORAGE_EVENT, handleLocalChange);
      };
    },
    [key]
  );

  const getSnapshot = useCallback((): string | null => {
    try {
      if (typeof window === "undefined") return null;
      return window.localStorage.getItem(key);
    } catch (error) {
      console.warn(`Error reading localStorage key "${key}":`, error);
      return null;
    }
  }, [key]);

  const rawValue = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => null
  );

  let storedValue = initialValue;

  if (rawValue !== null) {
    try {
      storedValue = JSON.parse(rawValue) as T;
    } catch (error) {
      console.warn(`Error parsing localStorage key "${key}":`, error);
    }
  }

  const setValue = useCallback(
    (value: T | ((val: T) => T)) => {
      try {
        if (typeof window === "undefined") return;

        const currentValue = readValue();
        const valueToStore =
          typeof value === "function"
            ? (value as (val: T) => T)(currentValue)
            : value;

        window.localStorage.setItem(key, JSON.stringify(valueToStore));

        window.dispatchEvent(
          new CustomEvent(LOCAL_STORAGE_EVENT, {
            detail: { key },
          })
        );
      } catch (error) {
        console.warn(`Error setting localStorage key "${key}":`, error);
      }
    },
    [key, readValue]
  );

  const removeValue = useCallback(() => {
    try {
      if (typeof window === "undefined") return;

      window.localStorage.removeItem(key);

      window.dispatchEvent(
        new CustomEvent(LOCAL_STORAGE_EVENT, {
          detail: { key },
        })
      );
    } catch (error) {
      console.warn(`Error removing localStorage key "${key}":`, error);
    }
  }, [key]);

  return [storedValue, setValue, removeValue];
}
