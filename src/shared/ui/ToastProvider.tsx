"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { PropsWithChildren } from "react";
import { Button } from "./Button";
import styles from "./ToastProvider.module.css";

type ToastTone = "success" | "error" | "info";
type ToastMessage = { id: number; message: string; tone: ToastTone };
type ToastContextValue = {
  notify: (message: string, tone?: ToastTone) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

function ToastItem({ toast, dismiss }: { toast: ToastMessage; dismiss: (id: number) => void }) {
  useEffect(() => {
    const timeout = window.setTimeout(() => dismiss(toast.id), 4500);
    return () => window.clearTimeout(timeout);
  }, [dismiss, toast.id]);

  return (
    <div className={`${styles.toast} ${styles[toast.tone]}`} role="status">
      <span>{toast.message}</span>
      <Button
        aria-label="Dismiss notification"
        className={styles.dismissButton}
        onClick={() => dismiss(toast.id)}
        size="small"
        type="button"
        variant="ghost"
      >
        ×
      </Button>
    </div>
  );
}

export function ToastProvider({ children }: PropsWithChildren) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);
  const notify = useCallback((message: string, tone: ToastTone = "info") => {
    showToast(message, tone);
  }, []);

  useEffect(() => {
    const subscriber: ToastSubscriber = (message, tone) => {
      setToasts((current) => {
        const last = current.at(-1);
        if (last?.message === message && last.tone === tone) return current;
        const id = Date.now() + Math.random();
        return [...current.slice(-3), { id, message, tone }];
      });
    };

    toastSubscribers.add(subscriber);
    pendingToasts.splice(0).forEach((pending) => {
      subscriber(pending.message, pending.tone);
    });

    return () => {
      toastSubscribers.delete(subscriber);
    };
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div className={styles.viewport} aria-live="polite" aria-relevant="additions">
        {toasts.map((toast) => (
          <ToastItem dismiss={dismiss} key={toast.id} toast={toast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider.");
  return context;
}

type ToastSubscriber = (message: string, tone: ToastTone) => void;

const toastSubscribers = new Set<ToastSubscriber>();
const pendingToasts: Array<{ message: string; tone: ToastTone }> = [];

export function showToast(message: string, tone: ToastTone = "info") {
  const notification = { message: message.trim(), tone };
  if (!notification.message) return;

  if (toastSubscribers.size === 0) {
    pendingToasts.push(notification);
    if (pendingToasts.length > 4) pendingToasts.shift();
    return;
  }

  toastSubscribers.forEach((subscriber) => subscriber(notification.message, tone));
}

export const toast = {
  success: (message: string) => showToast(message, "success"),
  error: (message: string) => showToast(message, "error"),
  info: (message: string) => showToast(message, "info"),
};
