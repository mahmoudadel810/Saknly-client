"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, API_URL } from "@/shared/services/api";
import { authHeader } from "@/shared/utils/auth";
import { arabicErrorMessage } from "@/shared/ui/form/errorMessage";

/** server/modules/chatBot rejects longer questions; the agent accepts 1000. */
export const MAX_QUESTION = 500;

export type ListingCard = {
  _id: string;
  title: string;
  price: number;
  category: string;
  type?: string;
  location?: { city?: string; governorate?: string };
  bedrooms?: number;
  area?: number;
  images?: { url: string }[];
};

export type Attachment =
  | { type: "listings"; items: ListingCard[] }
  | { type: "prices"; category: string; propertyType: string | null; place: string | null; count: number; min: number; median: number; max: number }
  | { type: "listing_draft"; draft: Record<string, unknown>; missing: string[] };

export type ChatMessage = { id: number; role: "user" | "bot"; text: string; attachments: Attachment[] };

/** What the assistant is doing, by tool (server/modules/agent/tools.js). */
const TOOL_STATUS: Record<string, string> = {
  search_listings: "يبحث في العقارات المعروضة…",
  get_listing: "يفتح تفاصيل العقار…",
  market_prices: "يحسب أسعار السوق…",
  my_listings: "يراجع إعلاناتك…",
  search_help: "يبحث في مركز المساعدة…",
  update_listing_draft: "يجهّز مسودة إعلانك…",
  show_listing_draft: "يجهّز مسودة إعلانك…",
};
const THINKING = "يفكر في سؤالك…";
const UNAVAILABLE = "المساعد غير متاح الآن. حاول مرة أخرى بعد قليل.";

const THREAD_KEY = "saknly.assistant.thread";

const newThreadId = () => {
  const random = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().replace(/-/g, "")
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  try {
    sessionStorage.setItem(THREAD_KEY, random);
  } catch {
    /* private mode: the thread lasts as long as the page */
  }
  return random;
};

const currentThreadId = () => {
  try {
    return sessionStorage.getItem(THREAD_KEY) ?? newThreadId();
  } catch {
    return newThreadId();
  }
};

class ChatError extends Error {}

/**
 * Adds an attachment to an answer's list. Listing cards already in the answer are not shown twice (the agent
 * often searches, then opens one of the results for details): only new cards are kept, and none means none.
 */
export const withAttachment = (list: Attachment[], next: Attachment): Attachment[] => {
  if (next.type !== "listings") return [...list, next];
  const shown = new Set(list.flatMap((a) => (a.type === "listings" ? a.items.map((item) => item._id) : [])));
  const items = next.items.filter((item) => !shown.has(item._id) && shown.add(item._id));
  return items.length ? [...list, { ...next, items }] : list;
};

/** Server-Sent Events from a fetch body: calls `onEvent` for each complete `event:` / `data:` block. */
async function readEvents(body: ReadableStream<Uint8Array>, onEvent: (event: string, data: unknown) => void) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? "";
      for (const block of blocks) {
        let event = "message";
        const data: string[] = [];
        for (const line of block.split(/\r?\n/)) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
        }
        if (!data.length) continue; // a ": keep-alive" comment
        let parsed: unknown;
        try {
          parsed = JSON.parse(data.join("\n"));
        } catch {
          continue; // a malformed block: skip it
        }
        onEvent(event, parsed); // may throw (an "error" event): ends the stream
      }
    }
  } catch (error) {
    reader.cancel().catch(() => {});
    throw error;
  }
}

/**
 * One conversation with Saknly's assistant. Streams from the agent (POST /agent/chat/stream: token, tool,
 * attachment, done, error events) and falls back to the original Q&A endpoint (POST /chat) where the agent is
 * not deployed. The thread lasts for the browser session.
 */
export function useAssistantChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ question: string; message: string } | null>(null);
  const nextId = useRef(1);
  const threadId = useRef<string | null>(null);
  const legacy = useRef(false);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  const patchBot = (id: number, patch: (m: ChatMessage) => ChatMessage) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? patch(m) : m)));

  const askLegacy = async (question: string, botId: number) => {
    const res = await api.post("/chat", { question });
    const answer = typeof res.data?.answer === "string" ? res.data.answer.trim() : "";
    if (!answer) throw new ChatError(UNAVAILABLE);
    patchBot(botId, (m) => ({ ...m, text: answer }));
  };

  const askAgent = async (question: string, botId: number, signal: AbortSignal) => {
    threadId.current ??= currentThreadId();
    const res = await fetch(`${API_URL}/agent/chat/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream", ...authHeader() },
      body: JSON.stringify({ threadId: threadId.current, message: question, language: "ar" }),
      signal,
    });
    // No agent on this server (not deployed, or no model configured): use the original endpoint from now on
    if (res.status === 404 || res.status === 405 || res.status === 503) {
      legacy.current = true;
      return askLegacy(question, botId);
    }
    if (!res.ok || !res.body) {
      const body = await res.json().catch(() => null);
      const message = res.status < 500 && typeof body?.message === "string" ? body.message : UNAVAILABLE;
      throw new ChatError(message);
    }

    let streamed = "";
    let gotAttachments = false;
    await readEvents(res.body, (event, data) => {
      const d = data as Record<string, unknown>;
      if (event === "token" && typeof d.text === "string") {
        streamed += d.text;
        setStatus(null);
        patchBot(botId, (m) => ({ ...m, text: m.text + d.text }));
      } else if (event === "tool" && typeof d.name === "string") {
        setStatus(TOOL_STATUS[d.name] ?? THINKING);
      } else if (event === "attachment" && d && typeof d.type === "string") {
        gotAttachments = true;
        patchBot(botId, (m) => ({ ...m, attachments: withAttachment(m.attachments, d as Attachment) }));
      } else if (event === "done") {
        const reply = typeof d.reply === "string" ? d.reply.trim() : "";
        const attachments = Array.isArray(d.attachments) ? (d.attachments as Attachment[]) : [];
        // The final reply is authoritative (it may replace a stopped-by-limit message)
        patchBot(botId, (m) => ({
          ...m,
          text: reply || m.text,
          attachments: gotAttachments ? m.attachments : attachments.reduce(withAttachment, [] as Attachment[]),
        }));
        if (reply) streamed = reply;
      } else if (event === "error") {
        throw new ChatError(typeof d.message === "string" ? d.message : UNAVAILABLE);
      }
    });
    if (!streamed.trim() && !gotAttachments) throw new ChatError(UNAVAILABLE);
  };

  const send = useCallback(async (raw: string, { retry = false } = {}) => {
    const question = raw.trim().slice(0, MAX_QUESTION);
    if (!question || busy) return;
    setFailed(null);
    const botId = nextId.current++;
    setMessages((prev) => [
      ...(retry ? prev : [...prev, { id: nextId.current++, role: "user" as const, text: question, attachments: [] }]),
      { id: botId, role: "bot", text: "", attachments: [] },
    ]);
    setBusy(true);
    setStatus(THINKING);
    const controller = new AbortController();
    abort.current = controller;
    try {
      if (legacy.current) await askLegacy(question, botId);
      else await askAgent(question, botId, controller.signal);
    } catch (err) {
      if (controller.signal.aborted) return;
      setMessages((prev) => prev.filter((m) => !(m.id === botId && !m.text && !m.attachments.length)));
      setFailed({ question, message: err instanceof ChatError ? err.message : arabicErrorMessage(err, UNAVAILABLE) });
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        setBusy(false);
        setStatus(null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy]);

  /** A fresh conversation: stops the current answer and starts a new thread. */
  const reset = useCallback(() => {
    abort.current?.abort();
    abort.current = null;
    threadId.current = newThreadId();
    setMessages([]);
    setFailed(null);
    setBusy(false);
    setStatus(null);
  }, []);

  return { messages, busy, status, failed, send, reset };
}
