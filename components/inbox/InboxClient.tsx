"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export interface ConversationItem {
  chatId: string;
  name: string;
  lastMessage: string;
  unread: number;
}
interface ThreadMessage {
  id: string;
  from: "me" | "them";
  text: string;
}

export function InboxClient({
  conversations,
}: {
  conversations: ConversationItem[];
}) {
  const [active, setActive] = useState<ConversationItem | null>(null);
  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [drafting, setDrafting] = useState(false);

  async function open(c: ConversationItem) {
    setActive(c);
    setReply("");
    setMessages([]);
    setLoadingThread(true);
    try {
      const res = await fetch(`/api/inbox/${c.chatId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load thread");
      setMessages(data.messages);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoadingThread(false);
    }
  }

  async function draft() {
    if (!active) return;
    const lastTheirs = [...messages].reverse().find((m) => m.from === "them");
    if (!lastTheirs) return toast.error("No incoming message to reply to");
    setDrafting(true);
    try {
      const res = await fetch("/api/ai/draft-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          incomingMessage: lastTheirs.text,
          senderName: active.name,
          thread: messages.map((m) => ({ from: m.from, text: m.text })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Draft failed");
      setReply(data.draft);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setDrafting(false);
    }
  }

  async function send() {
    if (!active || !reply.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`/api/inbox/${active.chatId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: reply }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Send failed");
      toast.success("Reply sent");
      setMessages((m) => [
        ...m,
        { id: data.messageId || `local-${Date.now()}`, from: "me", text: reply },
      ]);
      setReply("");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid h-[calc(100vh-12rem)] grid-cols-1 gap-4 md:grid-cols-[320px_1fr]">
      {/* Conversation list */}
      <div className="overflow-y-auto rounded-md border">
        {conversations.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">
            No conversations. Connect LinkedIn and sync on the Accounts page.
          </p>
        ) : (
          conversations.map((c) => (
            <button
              key={c.chatId}
              onClick={() => open(c)}
              className={cn(
                "block w-full border-b px-4 py-3 text-left text-sm hover:bg-muted",
                active?.chatId === c.chatId && "bg-muted"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="truncate font-medium">{c.name}</span>
                {c.unread > 0 ? (
                  <span className="ml-2 rounded-full bg-primary px-1.5 text-xs text-primary-foreground">
                    {c.unread}
                  </span>
                ) : null}
              </div>
              <p className="truncate text-xs text-muted-foreground">
                {c.lastMessage}
              </p>
            </button>
          ))
        )}
      </div>

      {/* Thread + reply */}
      <div className="flex flex-col rounded-md border">
        {!active ? (
          <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
            Select a conversation
          </div>
        ) : (
          <>
            <div className="border-b px-4 py-3 font-medium">{active.name}</div>
            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {loadingThread ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={cn(
                      "max-w-[80%] rounded-lg px-3 py-2 text-sm",
                      m.from === "me"
                        ? "ml-auto bg-primary text-primary-foreground"
                        : "bg-muted"
                    )}
                  >
                    {m.text}
                  </div>
                ))
              )}
            </div>
            <div className="space-y-2 border-t p-3">
              <Textarea
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Write a reply…"
                rows={3}
              />
              <div className="flex justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={draft}
                  disabled={drafting || loadingThread}
                >
                  {drafting ? "Drafting…" : "AI draft"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={send}
                  disabled={sending || !reply.trim()}
                >
                  {sending ? "Sending…" : "Send"}
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
