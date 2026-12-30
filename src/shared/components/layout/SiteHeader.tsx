"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PropsWithChildren } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { Button } from "@/shared/ui/Button";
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
          <Button
            aria-expanded={isAccountOpen}
            aria-haspopup="menu"
            className={styles.accountButton}
            onClick={() => setIsAccountOpen((current) => !current)}
            size="medium"
            type="button"
            variant="ghost"
          >
            {user?.name ?? "Account"}
            <span aria-hidden="true">⌄</span>
          </Button>

          {isAccountOpen && (
            <div aria-label="Account menu" className={styles.accountDropdown} role="menu">
              {user ? (
                <>
                  <span className={styles.accountIdentity}>{user.email}</span>
                  <Button
                    className={styles.accountMenuItem}
                    onClick={() => void handleSignOut()}
                    role="menuitem"
                    size="medium"
                    type="button"
                    variant="danger"
                  >
                    Logout
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    className={styles.accountMenuItem}
                    href="/login"
                    role="menuitem"
                    onClick={() => setIsAccountOpen(false)}
                    size="medium"
                    variant="ghost"
                  >
                    Login
                  </Button>
                  <Button
                    className={styles.accountMenuItem}
                    href="/register"
                    role="menuitem"
                    onClick={() => setIsAccountOpen(false)}
                    size="medium"
                    variant="ghost"
                  >
                    Create new account
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
