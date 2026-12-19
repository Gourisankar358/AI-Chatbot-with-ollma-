"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getChatSession, listChatSessions, sendChatMessage } from "@/features/chat/api/chat-api";
import { SiteHeader } from "@/shared/components/layout/SiteHeader";
import { useToast } from "@/shared/ui/ToastProvider";
import { Button } from "@/shared/ui/Button";
import { Select } from "@/shared/ui/Select";
import type { ChatMessage } from "@/features/chat/types/chat";
import styles from "./ChatInterface.module.css";

const suggestions = [
  "Help me untangle a tricky decision",
  "Explain a big idea in plain language",
  "Turn these notes into a clear plan",
];

export function ChatInterface() {
  const { user, signOut } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const sessionQueryKey = ["chat", "sessions", user?.id] as const;

  const sessionsQuery = useQuery({
    queryKey: sessionQueryKey,
    queryFn: () => listChatSessions(),
    enabled: Boolean(user),
  });
  const sessions = sessionsQuery.data?.sessions ?? [];
  const activeSessionExists = Boolean(
    conversationId && sessions.some((session) => session.conversationId === conversationId),
  );
  const sessionQuery = useQuery({
    queryKey: [...sessionQueryKey, conversationId],
    queryFn: () => getChatSession(conversationId!),
    enabled: Boolean(user && activeSessionExists),
  });
  const sendMutation = useMutation({
    mutationFn: (input: { conversationId: string; message: string }) => sendChatMessage(input),
    onSuccess: (response) => {
      setMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), role: "assistant", content: response.reply },
      ]);
      void queryClient.invalidateQueries({ queryKey: sessionQueryKey });
    },
    onError: (requestError: Error) => {
      setError(requestError.message);
      notify(requestError.message, "error");
    },
  });
  const isSending = sendMutation.isPending;
  const isLoadingSession = sessionQuery.isFetching;
  const isLoadingSessions = sessionsQuery.isLoading;

  useEffect(() => {
    if (
      sessionsQuery.error &&
      !(
        sessionsQuery.error instanceof Error &&
        sessionsQuery.error.message.includes("Chat session not found")
      )
    ) {
      notify(sessionsQuery.error.message, "error");
    }
  }, [notify, sessionsQuery.error]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsMobileMenuOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileMenuOpen]);

  function submitMessage(text: string) {
    const content = text.trim();
    if (!content || isSending) return;

    const activeConversationId = conversationId ?? crypto.randomUUID();
    setConversationId(activeConversationId);
    setDraft("");
    if (textareaRef.current) textareaRef.current.style.height = "54px";
    setError(null);
    sendMutation.mutate({
      conversationId: activeConversationId,
      message: content,
    });
    setMessages((current) => [...current, { id: crypto.randomUUID(), role: "user", content }]);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitMessage(draft);
  }

  function startNewChat() {
    setIsMobileMenuOpen(false);
    setMessages([]);
    setConversationId(null);
    setError(null);
    setDraft("");
    if (textareaRef.current) textareaRef.current.style.height = "54px";
  }

  async function switchSession(nextConversationId: string) {
    setIsMobileMenuOpen(false);

    if (!nextConversationId) {
      startNewChat();
      return;
    }

    setError(null);
    setConversationId(nextConversationId);
    try {
      const { session } = await queryClient.fetchQuery({
        queryKey: [...sessionQueryKey, nextConversationId],
        queryFn: () => getChatSession(nextConversationId),
      });
      setMessages(
        session.messages.map((message, index) => ({
          ...message,
          id: `${session.conversationId}-${index}`,
        })),
      );
    } catch (requestError) {
      const message =
        requestError instanceof Error ? requestError.message : "Unable to load that session.";
      if (message.includes("Chat session not found")) return;
      notify(message, "error");
    }
  }

  return (
    <main className={styles.shell}>
      <SiteHeader actionsClassName={styles.topbarRight} className={styles.topbar}>
        <span className={styles.modelStatus}>
          <span className={styles.statusDot} />
          LOCAL MODEL
        </span>
        <Select
          aria-label="Switch chat session"
          className={styles.sessionSelect}
          disabled={isLoadingSessions || isLoadingSession || isSending}
          onChange={(event) => void switchSession(event.target.value)}
          size="medium"
          value={conversationId ?? ""}
        >
          <option value="">Recent sessions</option>
          {sessions.map((session) => (
            <option key={session.conversationId} value={session.conversationId}>
              {session.summary}
            </option>
          ))}
        </Select>
        <Button onClick={startNewChat} size="small" variant="secondary">
          <span aria-hidden="true">+</span>
          <span>New chat</span>
        </Button>
      </SiteHeader>

      <div
        aria-hidden={!isMobileMenuOpen}
        className={`${styles.mobileMenuBackdrop} ${isMobileMenuOpen ? styles.mobileMenuBackdropOpen : ""}`}
        onClick={() => setIsMobileMenuOpen(false)}
      />
      <aside
        aria-label="Chat navigation"
        className={`${styles.mobileMenu} ${isMobileMenuOpen ? styles.mobileMenuOpen : ""}`}
        id="mobile-chat-menu"
      >
        <div className={styles.mobileMenuHeader}>
          <span>Chat menu</span>
          <button
            aria-label="Close chat menu"
            onClick={() => setIsMobileMenuOpen(false)}
            type="button"
          >
            ×
          </button>
        </div>

        <Button
          fullWidth
          onClick={startNewChat}
          size="large"
          variant="primary"
          className={styles.mobileNewChatButton}
        >
          <span aria-hidden="true">＋</span>
          New chat
        </Button>

        <label className={styles.mobileMenuLabel} htmlFor="mobile-session-select">
          Recent sessions
        </label>
        <Select
          aria-label="Switch chat session"
          className={styles.mobileSessionSelect}
          disabled={isLoadingSessions || isLoadingSession || isSending}
          fullWidth
          id="mobile-session-select"
          onChange={(event) => void switchSession(event.target.value)}
          size="medium"
          value={conversationId ?? ""}
        >
          <option value="">Choose a session</option>
          {sessions.map((session) => (
            <option key={session.conversationId} value={session.conversationId}>
              {session.summary}
            </option>
          ))}
        </Select>

        <div className={styles.mobileMenuFooter}>
          <button
            aria-expanded={isAccountMenuOpen}
            aria-haspopup="menu"
            className={styles.mobileAccountButton}
            onClick={() => setIsAccountMenuOpen((open) => !open)}
            type="button"
          >
            {user?.name ?? user?.email ?? "Account"} ⌄
          </button>
          <div
            className={`${styles.mobileAccountMenu} ${isAccountMenuOpen ? styles.mobileAccountMenuOpen : ""}`}
            role="menu"
          >
            <span className={styles.mobileAccountItem}>{user?.email}</span>
            <button
              aria-label="Logout"
              className={styles.mobileSignOutButton}
              onClick={() => {
                signOut();
                setIsAccountMenuOpen(false);
                setIsMobileMenuOpen(false);
              }}
              type="button"
            >
              Logout
            </button>
          </div>
        </div>
      </aside>

      <section className={styles.chatArea} aria-label="Chat">
        <div className={styles.transcript} aria-live="polite">
          {messages.length === 0 ? (
            <div className={styles.welcome}>
              <span className={styles.eyebrow}>A LITTLE ROOM TO THINK</span>
              <h1>
                What&apos;s on
                <br />
                your mind<span>?</span>
              </h1>
              <p>Start anywhere. We can work it out together.</p>
              {error && (
                <p className={styles.errorMessage} role="alert">
                  {error}
                </p>
              )}
              <div className={styles.suggestions}>
                {suggestions.map((suggestion, index) => (
                  <button
                    className={styles.suggestion}
                    key={suggestion}
                    onClick={() => void submitMessage(suggestion)}
                    type="button"
                  >
                    <span className={styles.suggestionNumber}>0{index + 1}</span>
                    <span>{suggestion}</span>
                    <span className={styles.suggestionArrow} aria-hidden="true">
                      ↗
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className={styles.messageList}>
              {messages.map((message) =>
                message.role === "user" ? (
                  <div className={styles.userMessageGroup} key={message.id}>
                    <span className={styles.userLabel}>{user?.name ?? user?.email ?? "You"}</span>
                    <article className={styles.userMessage}>
                      <p>{message.content}</p>
                    </article>
                  </div>
                ) : (
                  <article className={styles.assistantMessage} key={message.id}>
                    <span className={styles.assistantLabel}>GS</span>
                    <p>{message.content}</p>
                  </article>
                ),
              )}
              {isSending && (
                <div className={styles.thinking} role="status">
                  <span /> <span /> <span />
                  <span className={styles.srOnly}>GS is thinking</span>
                </div>
              )}
              {error && (
                <p className={styles.errorMessage} role="alert">
                  {error}
                </p>
              )}
            </div>
          )}
        </div>

        <div className={styles.composerWrap}>
          <form className={styles.composer} onSubmit={handleSubmit}>
            <textarea
              aria-label="Your message"
              onChange={(event) => {
                const textarea = event.currentTarget;
                setDraft(textarea.value);
                textarea.style.height = "auto";
                textarea.style.height = `${textarea.scrollHeight}px`;
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void submitMessage(draft);
                }
              }}
              placeholder="Write what you’re thinking..."
              ref={textareaRef}
              rows={1}
              value={draft}
            />
            <div className={styles.composerFooter}>
              <span className={styles.composerHint}>SHIFT + ENTER FOR A NEW LINE</span>
              <button
                aria-label="Send message"
                className={styles.sendButton}
                disabled={!draft.trim() || isSending}
                type="submit"
              >
                <span aria-hidden="true">↑</span>
              </button>
            </div>
          </form>
          <p className={styles.privacyNote}>Your messages are saved to your MongoDB database.</p>
        </div>
      </section>
    </main>
  );
}
