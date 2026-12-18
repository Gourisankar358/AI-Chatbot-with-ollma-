"use client";

import type { PropsWithChildren } from "react";
import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../hooks/useAuth";
import styles from "./AuthPanel.module.css";

type AuthGateProps = PropsWithChildren<{
  mode?: "protected" | "guest";
}>;

export function AuthGate({ children, mode = "protected" }: AuthGateProps) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const isMounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!isMounted || isLoading) return;
    if (mode === "protected" && !user) router.replace("/login");
    if (mode === "guest" && user) router.replace("/");
  }, [isMounted, isLoading, mode, router, user]);

  if (!isMounted || isLoading || (mode === "protected" && !user) || (mode === "guest" && user)) {
    return (
      <main className={styles.authPage}>
        <p className={styles.loading} role="status">
          Checking your session...
        </p>
      </main>
    );
  }

  return children;
}
