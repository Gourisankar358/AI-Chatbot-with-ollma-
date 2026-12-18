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
          <input
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            id="auth-password"
            maxLength={16}
            minLength={8}
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
          {mode === "register" && <p className={styles.passwordHint}>Use 8 to 16 characters.</p>}
          <Button disabled={isSubmitting} fullWidth size="large" type="submit" variant="primary">
            {isSubmitting ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
          </Button>
        </form>
      </section>
    </main>
  );
}
