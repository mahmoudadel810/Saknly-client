"use client";

import { Fragment, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { keyframes } from "@mui/material/styles";
import AutoAwesome from "@mui/icons-material/AutoAwesome";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import MicNoneOutlined from "@mui/icons-material/MicNoneOutlined";
import StopRounded from "@mui/icons-material/StopRounded";
import SendRounded from "@mui/icons-material/SendRounded";
import ShuffleRounded from "@mui/icons-material/ShuffleRounded";
import EditNoteOutlined from "@mui/icons-material/EditNoteOutlined";
import OpenInFullRounded from "@mui/icons-material/OpenInFullRounded";
import BedOutlined from "@mui/icons-material/BedOutlined";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import ErrorOutlineRounded from "@mui/icons-material/ErrorOutlineRounded";
import NotificationsActiveOutlined from "@mui/icons-material/NotificationsActiveOutlined";
import SendOutlined from "@mui/icons-material/SendOutlined";
import { visuallyHidden } from "@/shared/ui/a11y";
import { canOptimize } from "@/shared/ui/PropertyCard";
import { formatNumber, formatPrice } from "@/shared/ui/Price";
import { useRotatingPrompts } from "./prompts";
import { useSpeechInput } from "./useSpeechInput";
import { MAX_QUESTION, useAssistantChat, type Approval, type Attachment, type ChatMessage, type ListingCard } from "./useAssistantChat";

/** The assistant's mark: white on a deep teal gradient, the same in light and dark mode. */
export const AI_GRADIENT = "linear-gradient(135deg, #0A4A44 0%, #0E5E57 45%, #1A7F73 100%)";
export const AI_SPARK = "#F2C27B";

const pulse = keyframes`
  0% { transform: scale(1); opacity: .55; }
  100% { transform: scale(2.2); opacity: 0; }
`;
const blink = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0; }
`;
const dots = keyframes`
  0%, 80%, 100% { transform: translateY(0); opacity: .35; }
  40% { transform: translateY(-3px); opacity: 1; }
`;
const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: none; }
`;
const motion = (rule: object) => ({ "@media (prefers-reduced-motion: no-preference)": rule });

export function AssistantAvatar({ size = 36 }: { size?: number }) {
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: "50%",
        display: "grid",
        placeItems: "center",
        background: AI_GRADIENT,
        color: AI_SPARK,
        boxShadow: "0 2px 8px rgba(14, 94, 87, 0.35)",
      }}
    >
      <AutoAwesome sx={{ fontSize: size * 0.55 }} />
    </Box>
  );
}

/**
 * The conversation: header, messages with listing cards, rotating ready prompts, and a composer with voice
 * typing. Used in the side panel and on /chatBot (`showHeader={false}`: that page has its own banner).
 */
export function AssistantConversation({
  onClose,
  showHeader = true,
  autoFocus = false,
  pendingPrompt,
  onPendingPromptSent,
}: {
  onClose?: () => void;
  showHeader?: boolean;
  autoFocus?: boolean;
  /** A prompt chosen outside the panel (the launcher's teaser): sent once. */
  pendingPrompt?: string | null;
  onPendingPromptSent?: () => void;
}) {
  const chat = useAssistantChat();
  const [input, setInput] = useState("");
  const [promptsPaused, setPromptsPaused] = useState(false);
  const { prompts, shuffle } = useRotatingPrompts(4, 6000, promptsPaused);
  const { prompts: hints } = useRotatingPrompts(1, 4000, input.length > 0);
  const speech = useSpeechInput({ onText: setInput });
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const send = (text: string, opts?: { retry?: boolean }) => {
    if (speech.listening) speech.cancel();
    speech.clearError();
    if (!opts?.retry) setInput("");
    chat.send(text, opts);
  };

  useEffect(() => {
    if (!pendingPrompt) return;
    send(pendingPrompt);
    onPendingPromptSent?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  // Follow the newest text unless the reader scrolled up to read something earlier
  useEffect(() => {
    const log = logRef.current;
    if (!log) return;
    const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 120;
    if (nearBottom || chat.busy) log.scrollTo({ top: log.scrollHeight });
  }, [chat.messages, chat.status, chat.failed, chat.busy]);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  const toggleMic = () => {
    if (speech.listening) speech.stop();
    else speech.start(input);
  };

  const empty = chat.messages.length === 0 && !chat.failed;
  const minutes = `${Math.floor(speech.seconds / 60)}:${String(speech.seconds % 60).padStart(2, "0")}`;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0, bgcolor: "background.paper" }}>
      {showHeader && (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.25,
            px: 2,
            py: 1.5,
            borderBottom: 1,
            borderColor: "divider",
            background: "linear-gradient(180deg, var(--c-primary-soft), transparent)",
          }}
        >
          <AssistantAvatar />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography id={titleId} component="h2" sx={{ fontWeight: 700, fontSize: "1.05rem", lineHeight: 1.3 }}>
              مساعد سكنلي الذكي
            </Typography>
            <Typography variant="caption" color="text.secondary" component="p" sx={{ lineHeight: 1.4 }}>
              يبحث بالمعنى في كل العقارات المعروضة. راجع التفاصيل في صفحة العقار.
            </Typography>
          </Box>
          {chat.messages.length > 0 && (
            <Tooltip title="محادثة جديدة">
              <IconButton onClick={chat.reset} aria-label="محادثة جديدة" size="small">
                <EditNoteOutlined />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title="افتح في صفحة كاملة">
            <IconButton component={Link} href="/chatBot" aria-label="افتح المساعد في صفحة كاملة" size="small" onClick={onClose}>
              <OpenInFullRounded fontSize="small" />
            </IconButton>
          </Tooltip>
          {onClose && (
            <IconButton onClick={onClose} aria-label="إغلاق المساعد" size="small" edge="end">
              <CloseOutlined />
            </IconButton>
          )}
        </Box>
      )}

      <Box
        ref={logRef}
        role="log"
        aria-labelledby={showHeader ? titleId : undefined}
        aria-label={showHeader ? undefined : "المحادثة"}
        aria-live="polite"
        aria-busy={chat.busy || undefined}
        sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: 2, py: 2, display: "flex", flexDirection: "column", gap: 1.5 }}
      >
        {empty && (
          <Box sx={{ my: "auto", textAlign: "center", px: 1 }}>
            <Box sx={{ display: "flex", justifyContent: "center", mb: 1.5 }}>
              <AssistantAvatar size={56} />
            </Box>
            <Typography sx={{ fontWeight: 700, fontSize: "1.15rem" }}>أهلاً! أنا مساعد سكنلي</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2.5 }}>
              اوصف السكن اللي في بالك بكلامك، كتابة أو بصوتك، وأنا أدوّر لك.
            </Typography>
            <Box
              onMouseEnter={() => setPromptsPaused(true)}
              onMouseLeave={() => setPromptsPaused(false)}
              onFocus={() => setPromptsPaused(true)}
              onBlur={() => setPromptsPaused(false)}
              sx={{ display: "flex", flexDirection: "column", gap: 1 }}
            >
              {prompts.map((p, i) => (
                <Button
                  key={p}
                  onClick={() => send(p)}
                  disabled={chat.busy}
                  variant="outlined"
                  startIcon={<AutoAwesome sx={{ color: "var(--c-accent)" }} />}
                  sx={{
                    justifyContent: "flex-start",
                    textAlign: "start",
                    borderRadius: "var(--r-inner)",
                    borderColor: "divider",
                    color: "text.primary",
                    bgcolor: "var(--c-surface-2)",
                    fontWeight: 500,
                    py: 1,
                    "&:hover": { borderColor: "primary.main", bgcolor: "var(--c-primary-soft)" },
                    ...motion({ animation: `${fadeUp} .35s ease both`, animationDelay: `${i * 60}ms` }),
                  }}
                >
                  {p}
                </Button>
              ))}
              <Button
                onClick={shuffle}
                size="small"
                startIcon={<ShuffleRounded />}
                sx={{ alignSelf: "center", mt: 0.5, color: "text.secondary" }}
              >
                اقتراحات أخرى
              </Button>
            </Box>
          </Box>
        )}

        {chat.messages.map((msg, i) => (
          <MessageView
            key={msg.id}
            message={msg}
            streaming={chat.busy && i === chat.messages.length - 1 && msg.role === "bot"}
            status={i === chat.messages.length - 1 ? chat.status : null}
            onDecide={(decision) => chat.decide(msg.id, decision)}
            canDecide={!chat.busy}
          />
        ))}

        {chat.failed && !chat.busy && (
          <Box
            role="alert"
            sx={{
              alignSelf: "flex-start",
              maxWidth: "90%",
              border: 1,
              borderColor: "color-mix(in srgb, var(--c-error) 40%, var(--c-border))",
              borderRadius: "var(--r-inner)",
              px: 1.5,
              py: 1,
            }}
          >
            <Typography variant="body2" sx={{ color: "error.main" }}>
              {chat.failed.message}
            </Typography>
            {chat.failed.question && (
              <Button size="small" onClick={() => chat.failed && send(chat.failed.question, { retry: true })} sx={{ mt: 0.5 }}>
                أعد إرسال السؤال
              </Button>
            )}
          </Box>
        )}
      </Box>

      <Box component="form" onSubmit={(e) => { e.preventDefault(); send(input); }} sx={{ p: 1.5, borderTop: 1, borderColor: "divider" }}>
        {(speech.listening || speech.error) && (
          <Box
            role="status"
            sx={{ display: "flex", alignItems: "center", gap: 1, px: 0.5, pb: 1, color: speech.error ? "error.main" : "text.secondary" }}
          >
            {speech.listening ? (
              <>
                <Box sx={{ position: "relative", width: 10, height: 10 }} aria-hidden>
                  <Box sx={{ position: "absolute", inset: 0, borderRadius: "50%", bgcolor: "var(--c-error)" }} />
                  <Box
                    sx={{
                      position: "absolute",
                      inset: 0,
                      borderRadius: "50%",
                      bgcolor: "var(--c-error)",
                      ...motion({ animation: `${pulse} 1.2s ease-out infinite` }),
                    }}
                  />
                </Box>
                <Typography variant="body2" sx={{ flex: 1 }}>
                  بسمعك… اتكلم وبعدين اضغط إيقاف
                </Typography>
                <Typography variant="body2" sx={{ fontVariantNumeric: "tabular-nums" }} dir="ltr">
                  {minutes}
                </Typography>
              </>
            ) : (
              <Typography variant="body2">{speech.error}</Typography>
            )}
          </Box>
        )}
        <Box
          sx={{
            display: "flex",
            alignItems: "flex-end",
            gap: 0.5,
            p: 0.5,
            paddingInlineStart: "12px",
            borderRadius: "24px",
            border: 1,
            borderColor: speech.listening ? "var(--c-error)" : "divider",
            bgcolor: "var(--c-field)",
            transition: "border-color .2s",
            "&:focus-within": { borderColor: speech.listening ? "var(--c-error)" : "primary.main" },
          }}
        >
          <TextField
            inputRef={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              // Enter sends, Shift+Enter adds a line; Enter that confirms an IME composition does nothing.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(input);
              }
            }}
            placeholder={`جرّب: ${hints[0]}`}
            multiline
            maxRows={5}
            fullWidth
            variant="standard"
            slotProps={{
              input: { disableUnderline: true, sx: { py: 1.1, fontSize: "0.95rem" } },
              htmlInput: { maxLength: MAX_QUESTION, "aria-label": "سؤالك للمساعد" },
            }}
          />
          {speech.supported && (
            <Tooltip title={speech.listening ? "إيقاف التسجيل" : "اسأل بصوتك"}>
              <IconButton
                onClick={toggleMic}
                aria-label={speech.listening ? "إيقاف التسجيل" : "اسأل بصوتك"}
                aria-pressed={speech.listening}
                disabled={chat.busy}
                sx={{
                  width: 40,
                  height: 40,
                  flexShrink: 0,
                  color: speech.listening ? "#fff" : "text.secondary",
                  bgcolor: speech.listening ? "var(--c-error)" : "transparent",
                  "&:hover": { bgcolor: speech.listening ? "var(--c-error)" : "action.hover" },
                }}
              >
                {speech.listening ? <StopRounded /> : <MicNoneOutlined />}
              </IconButton>
            </Tooltip>
          )}
          <IconButton
            type="submit"
            disabled={chat.busy || !input.trim()}
            aria-label="إرسال السؤال"
            sx={{
              width: 40,
              height: 40,
              flexShrink: 0,
              background: AI_GRADIENT,
              color: "#fff",
              "&:hover": { filter: "brightness(1.1)" },
              "&.Mui-disabled": { background: "transparent", color: "var(--c-muted)" },
            }}
          >
            {/* The send glyph points right; flip it to point along the reading direction. */}
            <SendRounded sx={{ transform: "scaleX(-1)" }} />
          </IconButton>
        </Box>
        <Typography variant="caption" color="text.secondary" component="p" sx={{ textAlign: "center", mt: 0.75 }}>
          المساعد قد يخطئ. تأكد من التفاصيل قبل التواصل مع المالك.
        </Typography>
      </Box>
    </Box>
  );
}

function MessageView({
  message,
  streaming,
  status,
  onDecide,
  canDecide,
}: {
  message: ChatMessage;
  streaming: boolean;
  status: string | null;
  onDecide: (decision: "approve" | "reject") => void;
  canDecide: boolean;
}) {
  const mine = message.role === "user";
  if (mine) {
    return (
      <Box
        sx={{
          alignSelf: "flex-end",
          maxWidth: "85%",
          px: 1.75,
          py: 1,
          borderRadius: "18px",
          borderEndEndRadius: "6px",
          background: AI_GRADIENT,
          color: "#fff",
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
          ...motion({ animation: `${fadeUp} .25s ease both` }),
        }}
      >
        <Box component="span" sx={visuallyHidden}>
          أنت:{" "}
        </Box>
        {message.text}
      </Box>
    );
  }
  return (
    <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start", maxWidth: "100%", ...motion({ animation: `${fadeUp} .25s ease both` }) }}>
      <AssistantAvatar size={28} />
      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}>
        {(message.text || (!message.attachments.length && !message.approval)) && (
          <Box
            sx={{
              alignSelf: "flex-start",
              maxWidth: "100%",
              px: 1.5,
              py: 1,
              borderRadius: "18px",
              borderStartStartRadius: "6px",
              bgcolor: "var(--c-surface-2)",
              border: 1,
              borderColor: "divider",
              overflowWrap: "anywhere",
            }}
          >
            <Box component="span" sx={visuallyHidden}>
              المساعد:{" "}
            </Box>
            {message.text ? (
              <RichText text={message.text} />
            ) : (
              <Thinking label={status ?? "يفكر في سؤالك…"} />
            )}
            {streaming && message.text && (
              <Box
                component="span"
                aria-hidden
                sx={{ display: "inline-block", width: "2px", height: "1em", bgcolor: "primary.main", verticalAlign: "text-bottom", marginInlineStart: "2px", ...motion({ animation: `${blink} 1s step-end infinite` }) }}
              />
            )}
          </Box>
        )}
        {streaming && message.text && status && <Thinking label={status} />}
        {message.attachments.map((a, i) => (
          <AttachmentView key={i} attachment={a} />
        ))}
        {message.approval && <ApprovalCard approval={message.approval} onDecide={onDecide} disabled={!canDecide} />}
      </Box>
    </Box>
  );
}

/** What the assistant wants to do, in words, before the user approves it. */
function describeAction(action: Approval["actions"][number]) {
  const a = action.args ?? {};
  if (action.name === "send_inquiry") {
    return {
      icon: <SendOutlined fontSize="small" />,
      title: "إرسال رسالة لصاحب العقار",
      body: typeof a.message === "string" ? a.message : "",
      note: "هتتبعت باسمك وإيميلك ورقم تليفونك المسجلين في حسابك.",
    };
  }
  if (action.name === "save_search") {
    const filters = [
      a.category === "rent" ? "إيجار" : a.category === "sale" ? "بيع" : a.category === "student" ? "سكن طلاب" : null,
      typeof a.type === "string" ? a.type : null,
      typeof a.city === "string" ? a.city : typeof a.governorate === "string" ? a.governorate : null,
      typeof a.maxPrice === "number" ? `حتى ${formatNumber(a.maxPrice)} ج.م` : null,
      typeof a.minBedrooms === "number" ? `${formatNumber(a.minBedrooms)}+ غرف` : null,
      typeof a.query === "string" ? `«${a.query}»` : null,
    ].filter(Boolean);
    return {
      icon: <NotificationsActiveOutlined fontSize="small" />,
      title: `حفظ تنبيه بحث${typeof a.name === "string" ? `: ${a.name}` : ""}`,
      body: filters.join(" · "),
      note: "هيوصلك إيميل لما يتنشر عقار مطابق، وتقدر توقفه في أي وقت.",
    };
  }
  return { icon: <AutoAwesome fontSize="small" />, title: action.name, body: "", note: "" };
}

function ApprovalCard({ approval, onDecide, disabled }: { approval: Approval; onDecide: (d: "approve" | "reject") => void; disabled: boolean }) {
  const titleId = useId();
  const decided = approval.state === "approved" || approval.state === "rejected";
  return (
    <Box
      role="group"
      aria-labelledby={titleId}
      sx={{
        alignSelf: "stretch",
        border: 1,
        borderColor: decided ? "divider" : "color-mix(in srgb, var(--c-primary) 45%, var(--c-border))",
        borderRadius: "var(--r-inner)",
        bgcolor: "var(--c-surface)",
        p: 1.5,
        display: "flex",
        flexDirection: "column",
        gap: 1,
      }}
    >
      <Typography id={titleId} variant="caption" sx={{ fontWeight: 700, color: "text.secondary" }}>
        المساعد محتاج موافقتك قبل ما ينفّذ
      </Typography>
      {approval.actions.map((action, i) => {
        const d = describeAction(action);
        return (
          <Box key={i} sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
            <Box aria-hidden sx={{ color: "primary.main", mt: "2px" }}>{d.icon}</Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>{d.title}</Typography>
              {d.body && (
                <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: "text.primary", mt: 0.25 }}>
                  {d.body}
                </Typography>
              )}
              {d.note && <Typography variant="caption" sx={{ color: "text.secondary" }}>{d.note}</Typography>}
            </Box>
          </Box>
        );
      })}
      {decided ? (
        <Typography variant="caption" role="status" sx={{ fontWeight: 700, color: approval.state === "approved" ? "success.main" : "text.secondary" }}>
          {approval.state === "approved" ? "وافقت على الطلب" : "رفضت الطلب"}
        </Typography>
      ) : (
        <Box sx={{ display: "flex", gap: 1 }}>
          <Button
            size="small"
            variant="contained"
            disableElevation
            disabled={disabled || approval.state === "sending"}
            onClick={() => onDecide("approve")}
            sx={{ background: AI_GRADIENT, color: "#fff", fontWeight: 700 }}
          >
            {approval.state === "sending" ? "جارٍ التنفيذ…" : "موافق، نفّذ"}
          </Button>
          <Button size="small" variant="outlined" disabled={disabled || approval.state === "sending"} onClick={() => onDecide("reject")}>
            لا، شكراً
          </Button>
        </Box>
      )}
    </Box>
  );
}

function Thinking({ label }: { label: string }) {
  return (
    <Box role="status" sx={{ display: "flex", alignItems: "center", gap: 1, color: "text.secondary" }}>
      <Box aria-hidden sx={{ display: "flex", gap: "3px" }}>
        {[0, 1, 2].map((i) => (
          <Box
            key={i}
            sx={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              bgcolor: "primary.main",
              opacity: 0.6,
              ...motion({ animation: `${dots} 1.2s ease-in-out infinite`, animationDelay: `${i * 0.15}s` }),
            }}
          />
        ))}
      </Box>
      <Typography variant="body2">{label}</Typography>
    </Box>
  );
}

type ListItem = { text: string; children: string[] };
type Block = { kind: "p" | "h"; text: string } | { kind: "list"; items: ListItem[] };

/**
 * The model's light Markdown: paragraphs, "#" headings, "-" / "*" / "•" / "1." lists with one nested level,
 * and **bold**. Rendered as React text, never HTML.
 */
function RichText({ text }: { text: string }) {
  const blocks: Block[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) continue; // a Markdown rule between sections
    const heading = /^\s*#{1,6}\s+(.*)$/.exec(line);
    const item = /^(\s*)(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line);
    const last = blocks.at(-1);
    if (heading) {
      blocks.push({ kind: "h", text: heading[1] });
    } else if (item) {
      const nested = item[1].replace(/\t/g, "  ").length >= 2;
      if (last?.kind === "list" && nested && last.items.length) last.items.at(-1)!.children.push(item[2]);
      else if (last?.kind === "list") last.items.push({ text: item[2], children: [] });
      else blocks.push({ kind: "list", items: [{ text: item[2], children: [] }] });
    } else if (line.trim()) {
      blocks.push({ kind: "p", text: line.trim() });
    }
  }
  const listSx = { m: 0, paddingInlineStart: "20px", listStyle: "disc", "& li::marker": { color: "var(--c-primary)" } };
  return (
    <Box sx={{ typography: "body2", lineHeight: 1.75, "& p": { m: 0 }, "& > * + *": { mt: 0.75 } }}>
      {blocks.map((b, i) =>
        b.kind === "list" ? (
          <Box component="ul" key={i} sx={listSx}>
            {b.items.map((item, j) => (
              <li key={j}>
                <Inline text={item.text} />
                {item.children.length > 0 && (
                  <Box component="ul" sx={{ ...listSx, listStyle: "circle", mt: 0.25 }}>
                    {item.children.map((child, k) => (
                      <li key={k}>
                        <Inline text={child} />
                      </li>
                    ))}
                  </Box>
                )}
              </li>
            ))}
          </Box>
        ) : b.kind === "h" ? (
          <p key={i}>
            <strong>
              <Inline text={b.text} />
            </strong>
          </p>
        ) : (
          <p key={i}>
            <Inline text={b.text} />
          </p>
        ),
      )}
    </Box>
  );
}

function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
          <strong key={i}>{part.slice(2, -2)}</strong>
        ) : (
          <Fragment key={i}>{part.replace(/\*\*/g, "")}</Fragment>
        ),
      )}
    </>
  );
}

const CATEGORY_LABEL: Record<string, string> = { sale: "للبيع", rent: "للإيجار", student: "سكن طلاب" };

function AttachmentView({ attachment }: { attachment: Attachment }) {
  if (attachment.type === "listings") {
    if (!attachment.items.length) return null;
    return (
      <Box
        component="ul"
        aria-label="عقارات مقترحة"
        sx={{
          listStyle: "none",
          m: 0,
          p: 0,
          pb: 0.5,
          display: "flex",
          gap: 1,
          overflowX: "auto",
          scrollSnapType: "x mandatory",
          "&::-webkit-scrollbar": { height: 6 },
          "&::-webkit-scrollbar-thumb": { bgcolor: "divider", borderRadius: 3 },
        }}
      >
        {attachment.items.map((item) => (
          <Box component="li" key={item._id} sx={{ flex: "0 0 200px", scrollSnapAlign: "start" }}>
            <ListingMiniCard item={item} />
          </Box>
        ))}
      </Box>
    );
  }
  if (attachment.type === "prices") {
    const unit = attachment.category === "sale" ? "" : " / شهر";
    return (
      <Box sx={{ border: 1, borderColor: "divider", borderRadius: "var(--r-inner)", p: 1.5, bgcolor: "background.paper" }}>
        <Typography variant="body2" sx={{ fontWeight: 700, mb: 1 }}>
          أسعار {CATEGORY_LABEL[attachment.category] ?? ""}
          {attachment.propertyType ? ` · ${attachment.propertyType}` : ""}
          {attachment.place ? ` في ${attachment.place}` : ""}
        </Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1, textAlign: "center" }}>
          {[
            ["أقل سعر", attachment.min],
            ["المتوسط", attachment.median],
            ["أعلى سعر", attachment.max],
          ].map(([label, value]) => (
            <Box key={label as string} sx={{ bgcolor: "var(--c-surface-2)", borderRadius: "8px", py: 0.75 }}>
              <Typography variant="caption" color="text.secondary" component="p">
                {label}
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                {formatNumber(value as number)}
              </Typography>
            </Box>
          ))}
        </Box>
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
          بالجنيه{unit}، من {formatNumber(attachment.count)} إعلان منشور على سكنلي.
        </Typography>
      </Box>
    );
  }
  if (attachment.type === "action_result") {
    const label = attachment.action === "send_inquiry"
      ? attachment.ok ? `اتبعتت رسالتك لصاحب «${attachment.propertyTitle ?? "العقار"}»` : "ماقدرناش نبعت الرسالة"
      : attachment.ok ? `اتحفظ تنبيه البحث «${attachment.name ?? ""}»` : "ماقدرناش نحفظ التنبيه";
    return (
      <Box
        role="status"
        sx={{
          alignSelf: "flex-start",
          display: "inline-flex",
          alignItems: "center",
          gap: 0.75,
          px: 1.25,
          py: 0.5,
          borderRadius: "999px",
          border: 1,
          borderColor: attachment.ok ? "color-mix(in srgb, var(--c-success, #2e7d32) 45%, var(--c-border))" : "divider",
          color: attachment.ok ? "success.main" : "error.main",
          fontSize: "0.8125rem",
          fontWeight: 600,
        }}
      >
        {attachment.ok ? <CheckCircleOutlineRounded fontSize="small" aria-hidden /> : <ErrorOutlineRounded fontSize="small" aria-hidden />}
        {label}
      </Box>
    );
  }
  if (attachment.type === "listing_draft") {
    const draft = attachment.draft as { title?: string; type?: string; price?: number; category?: string };
    return (
      <Box sx={{ border: 1, borderColor: "primary.main", borderRadius: "var(--r-inner)", p: 1.5, bgcolor: "var(--c-primary-soft)" }}>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          مسودة إعلانك
        </Typography>
        <Typography variant="body2" sx={{ mt: 0.5 }}>
          {[draft.type, draft.title, typeof draft.price === "number" ? formatPrice(draft.price, draft.category) : null].filter(Boolean).join(" · ") || "لسه بنجمع التفاصيل"}
        </Typography>
        {attachment.missing.length > 0 && (
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>
            ناقص {formatNumber(attachment.missing.length)} من التفاصيل، تكملها في النموذج.
          </Typography>
        )}
        <Button component={Link} href="/uploadProperty" size="small" variant="contained" sx={{ mt: 1 }}>
          راجع وأضف الصور
        </Button>
      </Box>
    );
  }
  return null;
}

function ListingMiniCard({ item }: { item: ListingCard }) {
  const cover = item.images?.[0]?.url;
  const place = [item.location?.city, item.location?.governorate].filter(Boolean).join("، ");
  return (
    <Box
      component={Link}
      href={`/properties/${item._id}`}
      sx={{
        display: "block",
        height: "100%",
        color: "inherit",
        textDecoration: "none",
        border: 1,
        borderColor: "divider",
        borderRadius: "var(--r-inner)",
        overflow: "hidden",
        bgcolor: "background.paper",
        transition: "box-shadow .2s, transform .2s",
        "&:hover": { boxShadow: "var(--c-card-shadow-hover)", transform: "translateY(-2px)" },
        "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
      }}
    >
      <Box sx={{ position: "relative", height: 112, bgcolor: "var(--c-field)" }}>
        {cover && (
          <Image src={cover} alt="" fill sizes="200px" style={{ objectFit: "cover" }} unoptimized={!canOptimize(cover)} />
        )}
        <Box
          sx={{
            position: "absolute",
            top: 8,
            insetInlineStart: 8,
            px: 1,
            py: 0.25,
            borderRadius: "999px",
            fontSize: "0.7rem",
            fontWeight: 700,
            bgcolor: item.category === "student" ? "var(--c-student)" : "rgba(10, 74, 68, 0.88)",
            color: "#fff",
          }}
        >
          {CATEGORY_LABEL[item.category] ?? item.category}
        </Box>
      </Box>
      <Box sx={{ p: 1.25 }}>
        <Typography variant="body2" sx={{ fontWeight: 700, color: "primary.main", fontVariantNumeric: "tabular-nums" }}>
          {formatPrice(item.price, item.category)}
        </Typography>
        <Typography
          variant="body2"
          sx={{ mt: 0.25, fontWeight: 500, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", minHeight: "2.9em" }}
        >
          {item.title}
        </Typography>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 0.5, color: "text.secondary", fontSize: "0.75rem" }}>
          {place && (
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.25, minWidth: 0 }}>
              <PlaceOutlined sx={{ fontSize: 14 }} aria-hidden />
              <Box component="span" sx={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {place}
              </Box>
            </Box>
          )}
          {typeof item.bedrooms === "number" && item.bedrooms > 0 && (
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.25, flexShrink: 0 }}>
              <BedOutlined sx={{ fontSize: 14 }} aria-hidden />
              {formatNumber(item.bedrooms)}
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}
