'use client';

import { useEffect, useCallback } from 'react';

// Simple event emitter for notification updates
type NotificationEvent = 'delete' | 'clear-all' | 'mark-read' | 'mark-unread' | 'mark-all-read';

interface NotificationUpdateEvent {
  type: NotificationEvent;
  notificationId?: string;
}

class NotificationEventEmitter {
  private listeners: Set<(event: NotificationUpdateEvent) => void> = new Set();

  subscribe(callback: (event: NotificationUpdateEvent) => void) {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  emit(event: NotificationUpdateEvent) {
    this.listeners.forEach(callback => callback(event));
  }
}

// Global instance
const notificationEmitter = new NotificationEventEmitter();

export function useNotificationsSync() {
  const subscribe = useCallback((callback: (event: NotificationUpdateEvent) => void) => {
    return notificationEmitter.subscribe(callback);
  }, []);

  const emitDelete = useCallback((notificationId: string) => {
    notificationEmitter.emit({ type: 'delete', notificationId });
  }, []);

  const emitClearAll = useCallback(() => {
    notificationEmitter.emit({ type: 'clear-all' });
  }, []);

  const emitMarkAllRead = useCallback(() => {
    notificationEmitter.emit({ type: 'mark-all-read' });
  }, []);

  return {
    subscribe,
    emitDelete,
    emitClearAll,
    emitMarkAllRead,
  };
}

// Export emitter functions for use in non-hook contexts
export const notificationSync = {
  emitDelete: (id: string) => notificationEmitter.emit({ type: 'delete', notificationId: id }),
  emitClearAll: () => notificationEmitter.emit({ type: 'clear-all' }),
  emitMarkAllRead: () => notificationEmitter.emit({ type: 'mark-all-read' }),
};
