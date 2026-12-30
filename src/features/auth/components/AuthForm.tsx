"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "@/shared/ui/ToastProvider";
import { SiteHeader } from "@/shared/components/layout/SiteHeader";
import { Button } from "@/shared/ui/Button";
import styles from "./AuthPanel.module.css";

type AuthMode = "login" | "register";

export function AuthForm({ mode }: { mode: AuthMode }) {
  const { signIn, signUp } = useAuth();
  const { notify } = useToast();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      if (mode === "register") {
        await signUp({ name, email, phone, password });
        notify("Your account is ready.", "success");
      } else {
        await signIn({ identifier: email, password });
        notify("Welcome back.", "success");
      }
      router.replace("/");
    } catch (requestError) {
      let message = "Unable to authenticate. Please try again.";

      if (typeof requestError === "string" && requestError.trim()) {
        message = requestError;
      } else if (requestError instanceof Error && requestError.message.trim()) {
        message = requestError.message;
      } else if (
        requestError &&
        typeof requestError === "object" &&
        "message" in requestError &&
        typeof requestError.message === "string" &&
        requestError.message.trim()
      ) {
        message = requestError.message;
      }

      notify(message, "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className={styles.authPage}>
      <SiteHeader className={styles.authHeader}>
        <Button href={mode === "login" ? "/register" : "/login"} size="small" variant="link">
          {mode === "login" ? "Create account" : "Sign in"}
        </Button>
      </SiteHeader>
      <section className={styles.authPanel} aria-labelledby="auth-title">
        <p className={styles.eyebrow}>YOUR PRIVATE WORKSPACE</p>
        <h1 id="auth-title">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p className={styles.subtitle}>
          {mode === "login"
            ? "Sign in to continue your conversations."
            : "Your conversations stay linked to your account."}
        </p>

        <form className={styles.form} onSubmit={handleSubmit}>
          {mode === "register" && (
            <>
              <label htmlFor="auth-name">Name</label>
              <input
                autoComplete="name"
                id="auth-name"
                maxLength={80}
                onChange={(event) => setName(event.target.value)}
                required
                type="text"
                value={name}
              />
              <label htmlFor="auth-email">Email</label>
              <input
                autoComplete="email"
                id="auth-email"
                maxLength={254}
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
              <label htmlFor="auth-phone">Phone</label>
              <input
                autoComplete="tel"
                id="auth-phone"
                maxLength={16}
                onChange={(event) => setPhone(event.target.value)}
                pattern="[+][1-9][0-9]{7,14}"
                placeholder="+14155552671"
                required
                type="tel"
                value={phone}
              />
            </>
          )}
          {mode === "login" && (
            <>
              <label htmlFor="auth-identifier">Email or phone</label>
              <input
                autoComplete="username"
                id="auth-identifier"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Email or +14155552671"
                required
                type="text"
                value={email}
              />
            </>
          )}
          <label htmlFor="auth-password">Password</label>
          <div className={styles.passwordField}>
            <input
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              id="auth-password"
              maxLength={16}
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              required
              type={showPassword ? "text" : "password"}
              value={password}
            />
            <button
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className={styles.passwordToggle}
              onClick={() => setShowPassword((visible) => !visible)}
              type="button"
            >
              {showPassword ? (
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
                  <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8" />
                  <path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.8 4.3 10 7-.4.9-1.2 2-2.3 3M6.2 6.2C3.9 7.7 2.5 10 2 12c1.2 2.7 5 7 10 7 1.1 0 2.2-.2 3.2-.6" />
                </svg>
              ) : (
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>
          {mode === "register" && <p className={styles.passwordHint}>Use 8 to 16 characters.</p>}
          <Button disabled={isSubmitting} fullWidth size="large" type="submit" variant="primary">
            {isSubmitting ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
          </Button>
        </form>
      </section>
    </main>
  );
}
