"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PropsWithChildren } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/hooks/useAuth";
import styles from "./SiteHeader.module.css";

type SiteHeaderProps = PropsWithChildren<{
  className?: string;
  actionsClassName?: string;
}>;

export function SiteHeader({ children, className, actionsClassName }: SiteHeaderProps) {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!accountRef.current?.contains(event.target as Node)) {
        setIsAccountOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsAccountOpen(false);
    }

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  async function handleSignOut() {
    setIsAccountOpen(false);
    await signOut();
    router.replace("/login");
  }

  return (
    <header className={`${styles.header} ${className ?? ""}`}>
      <Link className={styles.brand} href="/" aria-label="GS home">
        <span className={styles.brandMark} aria-hidden="true">
          GS
        </span>
        <span>GS</span>
      </Link>

      <div className={`${styles.actions} ${actionsClassName ?? ""}`}>
        {children}

        <div className={styles.accountMenu} ref={accountRef}>
          <button
            aria-expanded={isAccountOpen}
            aria-haspopup="menu"
            className={styles.accountButton}
            onClick={() => setIsAccountOpen((current) => !current)}
            type="button"
          >
            {user?.name ?? "Account"}
            <span aria-hidden="true">⌄</span>
          </button>

          {isAccountOpen && (
            <div aria-label="Account menu" className={styles.accountDropdown} role="menu">
              {user ? (
                <>
                  <span className={styles.accountIdentity}>{user.email}</span>
                  <button
                    className={styles.accountMenuItem}
                    onClick={() => void handleSignOut()}
                    role="menuitem"
                    type="button"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link
                    className={styles.accountMenuItem}
                    href="/login"
                    role="menuitem"
                    onClick={() => setIsAccountOpen(false)}
                  >
                    Login
                  </Link>
                  <Link
                    className={styles.accountMenuItem}
                    href="/register"
                    role="menuitem"
                    onClick={() => setIsAccountOpen(false)}
                  >
                    Create new account
                  </Link>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
