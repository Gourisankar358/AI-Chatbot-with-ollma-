"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  deleteChatSession,
  getChatSession,
  listChatSessions,
  renameChatSession,
  sendChatMessageStream,
  uploadKnowledgeFile,
} from "@/features/chat/api/chat-api";
import { SiteHeader } from "@/shared/components/layout/SiteHeader";
import { useToast } from "@/shared/ui/ToastProvider";
import { Button } from "@/shared/ui/Button";
import type { ChatMessage } from "@/features/chat/types/chat";
import styles from "./ChatInterface.module.css";

const suggestions = [
  "Help me untangle a tricky decision",
  "Explain a big idea in plain language",
  "Turn these notes into a clear plan",
];

export function ChatInterface() {
  const { accessToken, user, signOut } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const followLatestMessageRef = useRef(true);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSavingKnowledge, setIsSavingKnowledge] = useState(false);
  const [knowledgeFile, setKnowledgeFile] = useState<File | null>(null);
  const [editingConversationId, setEditingConversationId] = useState<string | null>(null);
  const [openActionsConversationId, setOpenActionsConversationId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const savingRenameRef = useRef(new Set<string>());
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
    mutationFn: (input: {
      conversationId: string;
      message: string;
      assistantMessageId: string;
    }) => {
      if (!accessToken) throw new Error("Your session has expired. Please sign in again.");
      return sendChatMessageStream(
        { conversationId: input.conversationId, message: input.message },
        accessToken,
        (token) => {
          setMessages((current) =>
            current.map((item) =>
              item.id === input.assistantMessageId
                ? { ...item, content: item.content + token }
                : item,
            ),
          );
        },
      );
    },
    onSuccess: () => {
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

  useEffect(() => {
    if (!followLatestMessageRef.current) return;
    const transcript = transcriptRef.current;
    if (transcript) {
      transcript.scrollTo({ top: transcript.scrollHeight, behavior: "smooth" });
    }
  }, [messages]);

  function handleTranscriptScroll() {
    const transcript = transcriptRef.current;
    if (!transcript) return;
    const distanceFromBottom =
      transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight;
    followLatestMessageRef.current = distanceFromBottom < 120;
  }

  async function submitMessage(text: string) {
    const content = text.trim();
    if (!content || isSending) return;

    if (knowledgeFile) {
      setIsSavingKnowledge(true);
      try {
        const result = await uploadKnowledgeFile(knowledgeFile);
        notify(`Added ${result.chunks} knowledge chunks from ${knowledgeFile.name}.`, "success");
        setKnowledgeFile(null);
      } catch (requestError) {
        const message =
          requestError instanceof Error ? requestError.message : "Unable to process the document.";
        setError(message);
        notify(message, "error");
        setIsSavingKnowledge(false);
        return;
      }
      setIsSavingKnowledge(false);
    }

    const activeConversationId = conversationId ?? crypto.randomUUID();
    setConversationId(activeConversationId);
    setDraft("");
    if (textareaRef.current) textareaRef.current.style.height = "54px";
    followLatestMessageRef.current = true;
    setError(null);
    const userMessageId = crypto.randomUUID();
    const assistantMessageId = crypto.randomUUID();
    sendMutation.mutate({
      conversationId: activeConversationId,
      message: content,
      assistantMessageId,
    });
    setMessages((current) => [
      ...current,
      { id: userMessageId, role: "user", content },
      { id: assistantMessageId, role: "assistant", content: "" },
    ]);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitMessage(draft);
  }

  function startNewChat() {
    setIsMobileMenuOpen(false);
    followLatestMessageRef.current = true;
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
    followLatestMessageRef.current = true;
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

  async function renameSession(conversationId: string, title = editingTitle) {
    const summary = title.trim();
    if (!summary || savingRenameRef.current.has(conversationId)) return;
    const currentSummary = sessions.find(
      (session) => session.conversationId === conversationId,
    )?.summary;
    if (currentSummary === summary) {
      setEditingConversationId(null);
      setEditingTitle("");
      setOpenActionsConversationId(null);
      return;
    }
    savingRenameRef.current.add(conversationId);
    try {
      await renameChatSession(conversationId, summary);
      setEditingConversationId(null);
      setEditingTitle("");
      setOpenActionsConversationId(null);
      await queryClient.invalidateQueries({ queryKey: sessionQueryKey });
      notify("Chat renamed", "success");
    } catch (requestError) {
      notify(
        requestError instanceof Error ? requestError.message : "Unable to rename chat.",
        "error",
      );
    } finally {
      savingRenameRef.current.delete(conversationId);
    }
  }

  async function deleteSession(deleteConversationId: string) {
    try {
      await deleteChatSession(deleteConversationId);
      if (deleteConversationId === conversationId) startNewChat();
      await queryClient.invalidateQueries({ queryKey: sessionQueryKey });
      notify("Chat deleted", "success");
    } catch (requestError) {
      notify(
        requestError instanceof Error ? requestError.message : "Unable to delete chat.",
        "error",
      );
    }
  }

  return (
    <main className={styles.shell}>
      <SiteHeader actionsClassName={styles.topbarRight} className={styles.topbar}>
        <Button
          aria-expanded={isMobileMenuOpen}
          aria-label="Open chat history"
          className={styles.mobileMenuButton}
          onClick={() => setIsMobileMenuOpen(true)}
          size="medium"
          type="button"
          variant="ghost"
        >
          <span />
          <span />
          <span />
        </Button>
        <span className={styles.modelStatus}>
          <span className={styles.statusDot} />
          LOCAL MODEL
        </span>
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
          <Button
            aria-label="Close chat menu"
            className={styles.mobileMenuCloseButton}
            onClick={() => setIsMobileMenuOpen(false)}
            size="small"
            type="button"
            variant="ghost"
          >
            ×
          </Button>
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

        <div className={styles.mobileMenuLabel}>Recent chats</div>
        <div className={styles.mobileHistoryList}>
          {sessions.map((session) => (
            <div
              className={`${styles.historyItem} ${conversationId === session.conversationId ? styles.historyItemActive : ""} ${openActionsConversationId === session.conversationId ? styles.historyItemActionsOpen : ""}`}
              key={session.conversationId}
            >
              {editingConversationId === session.conversationId ? (
                <form
                  className={styles.renameForm}
                  onSubmit={(event) => {
                    event.preventDefault();
                    void renameSession(session.conversationId);
                  }}
                >
                  <input
                    aria-label="Chat title"
                    autoFocus
                    className={styles.renameInput}
                    maxLength={140}
                    onChange={(event) => setEditingTitle(event.target.value)}
                    onBlur={(event) =>
                      void renameSession(session.conversationId, event.currentTarget.value)
                    }
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void renameSession(session.conversationId, event.currentTarget.value);
                      }
                      if (event.key === "Escape") {
                        setEditingConversationId(null);
                        setEditingTitle("");
                      }
                    }}
                    value={editingTitle}
                  />
                </form>
              ) : (
                <Button
                  className={styles.historyTitleButton}
                  disabled={isLoadingSession || isSending}
                  onClick={() => void switchSession(session.conversationId)}
                  size="medium"
                  type="button"
                  variant="ghost"
                >
                  <span className={styles.historyTitleText}>{session.summary}</span>
                </Button>
              )}
              <Button
                aria-expanded={openActionsConversationId === session.conversationId}
                aria-label={`Actions for ${session.summary}`}
                className={styles.historyActionsToggle}
                onClick={() =>
                  setOpenActionsConversationId((current) =>
                    current === session.conversationId ? null : session.conversationId,
                  )
                }
                size="small"
                type="button"
                variant="ghost"
              >
                ···
              </Button>
              {editingConversationId !== session.conversationId && (
                <div className={styles.historyActions}>
                  <Button
                    onClick={() => {
                      setOpenActionsConversationId(null);
                      setEditingConversationId(session.conversationId);
                      setEditingTitle(session.summary);
                    }}
                    size="small"
                    type="button"
                    variant="ghost"
                  >
                    Rename
                  </Button>
                  <Button
                    onClick={() => {
                      if (window.confirm("Delete this chat?"))
                        void deleteSession(session.conversationId);
                    }}
                    size="small"
                    type="button"
                    variant="danger"
                  >
                    Delete
                  </Button>
                </div>
              )}
            </div>
          ))}
          {!isLoadingSessions && sessions.length === 0 && (
            <span className={styles.historyEmpty}>No chats yet</span>
          )}
        </div>

        <div className={styles.mobileMenuFooter}>
          <div className={styles.mobileIdentity}>
            <strong>{user?.name ?? "Account"}</strong>
            <span>{user?.email}</span>
          </div>
          <Button
            aria-label="Logout"
            className={styles.mobileSignOutButton}
            onClick={() => {
              void signOut();
              setIsMobileMenuOpen(false);
            }}
            size="small"
            type="button"
            variant="danger"
          >
            Logout
          </Button>
        </div>
      </aside>

      <div className={styles.workspaceBody}>
        <aside className={styles.historySidebar} aria-label="Chat history">
          <Button
            fullWidth
            onClick={startNewChat}
            size="large"
            variant="primary"
            className={styles.sidebarNewChatButton}
          >
            <span aria-hidden="true">＋</span>
            New chat
          </Button>

          <div className={styles.historyHeading}>Chat history</div>
          <div className={styles.historyList}>
            {sessions.map((session) => (
              <div
                className={`${styles.historyItem} ${conversationId === session.conversationId ? styles.historyItemActive : ""} ${openActionsConversationId === session.conversationId ? styles.historyItemActionsOpen : ""}`}
                key={session.conversationId}
              >
                {editingConversationId === session.conversationId ? (
                  <form
                    className={styles.renameForm}
                    onSubmit={(event) => {
                      event.preventDefault();
                      void renameSession(session.conversationId);
                    }}
                  >
                    <input
                      aria-label="Chat title"
                      autoFocus
                      className={styles.renameInput}
                      maxLength={140}
                      onChange={(event) => setEditingTitle(event.target.value)}
                      onBlur={(event) =>
                        void renameSession(session.conversationId, event.currentTarget.value)
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void renameSession(session.conversationId, event.currentTarget.value);
                        }
                        if (event.key === "Escape") {
                          setEditingConversationId(null);
                          setEditingTitle("");
                        }
                      }}
                      value={editingTitle}
                    />
                  </form>
                ) : (
                  <Button
                    className={styles.historyTitleButton}
                    disabled={isLoadingSession || isSending}
                    onClick={() => void switchSession(session.conversationId)}
                    size="medium"
                    type="button"
                    variant="ghost"
                  >
                    <span className={styles.historyTitleText}>{session.summary}</span>
                  </Button>
                )}

                <Button
                  aria-expanded={openActionsConversationId === session.conversationId}
                  aria-label={`Actions for ${session.summary}`}
                  className={styles.historyActionsToggle}
                  onClick={() =>
                    setOpenActionsConversationId((current) =>
                      current === session.conversationId ? null : session.conversationId,
                    )
                  }
                  size="small"
                  type="button"
                  variant="ghost"
                >
                  ···
                </Button>

                {editingConversationId !== session.conversationId && (
                  <div className={styles.historyActions}>
                    <Button
                      aria-label={`Rename ${session.summary}`}
                      onClick={() => {
                        setOpenActionsConversationId(null);
                        setEditingConversationId(session.conversationId);
                        setEditingTitle(session.summary);
                      }}
                      size="small"
                      type="button"
                      variant="ghost"
                    >
                      Rename
                    </Button>
                    <Button
                      aria-label={`Delete ${session.summary}`}
                      onClick={() => {
                        if (window.confirm("Delete this chat?"))
                          void deleteSession(session.conversationId);
                      }}
                      size="small"
                      type="button"
                      variant="danger"
                    >
                      Delete
                    </Button>
                  </div>
                )}
              </div>
            ))}
            {isLoadingSessions && <span className={styles.historyEmpty}>Loading chats...</span>}
            {!isLoadingSessions && sessions.length === 0 && (
              <span className={styles.historyEmpty}>No chats yet</span>
            )}
          </div>
        </aside>

        <section className={styles.chatArea} aria-label="Chat">
          <div
            className={`${styles.transcript} ${messages.length ? styles.transcriptWithMessages : ""}`}
            ref={transcriptRef}
            onScroll={handleTranscriptScroll}
            aria-live="polite"
          >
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
                    <Button
                      className={styles.suggestion}
                      key={suggestion}
                      onClick={() => void submitMessage(suggestion)}
                      size="medium"
                      type="button"
                      variant="secondary"
                    >
                      <span className={styles.suggestionNumber}>0{index + 1}</span>
                      <span>{suggestion}</span>
                      <span className={styles.suggestionArrow} aria-hidden="true">
                        ↗
                      </span>
                    </Button>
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
                <div className={styles.composerTools}>
                  <span className={styles.composerHint}>SHIFT + ENTER FOR A NEW LINE</span>
                  <label
                    className={styles.attachButton}
                    htmlFor="chat-knowledge-file"
                    title="Upload a document or image for reference"
                  >
                    {isSavingKnowledge
                      ? "Indexing…"
                      : knowledgeFile
                        ? knowledgeFile.name
                        : "＋ Attach file"}
                  </label>
                  <input
                    accept=".pdf,.txt,.docx,.pptx,.xlsx,.odt,.ods,.odp,.png,.jpg,.jpeg,.webp,.bmp,.tif,.tiff,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/*"
                    className={styles.fileInput}
                    disabled={isSavingKnowledge}
                    id="chat-knowledge-file"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) {
                        setKnowledgeFile(file);
                      }
                    }}
                    type="file"
                  />
                </div>
                <Button
                  aria-label="Send message"
                  className={styles.sendButton}
                  disabled={!draft.trim() || isSending || isSavingKnowledge}
                  size="medium"
                  type="submit"
                  variant="primary"
                >
                  <span aria-hidden="true">↑</span>
                </Button>
              </div>
            </form>
            <p className={styles.privacyNote}>Your messages are saved to your MongoDB database.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
