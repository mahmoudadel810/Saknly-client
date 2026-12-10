"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { keyframes, useTheme } from "@mui/material/styles";
import AutoAwesome from "@mui/icons-material/AutoAwesome";
import CloseRounded from "@mui/icons-material/CloseRounded";
import { AI_GRADIENT, AI_SPARK, AssistantConversation } from "./AssistantConversation";
import { useRotatingPrompts } from "./prompts";

/** Pages where the assistant would cover the page's own job (and /chatBot, which is the assistant). */
const HIDDEN_ON = ["/chatBot", "/login", "/register", "/resetPassword", "/newPassword", "/confirm-email"];
export const assistantHiddenOn = (pathname: string) => HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`));

const OPEN_EVENT = "saknly:open-assistant";
/** Opens the assistant panel from anywhere (the navbar button), optionally asking `prompt`. */
export const openAssistant = (prompt?: string) => window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { prompt } }));

const PANEL_WIDTH = 420;
const TEASER_KEY = "saknly.assistant.teaser-dismissed";

const glow = keyframes`
  0% { box-shadow: 0 0 0 0 rgba(26, 127, 115, .55), 0 6px 18px rgba(10, 74, 68, .35); }
  35% { box-shadow: 0 0 0 14px rgba(26, 127, 115, 0), 0 6px 18px rgba(10, 74, 68, .35); }
  100% { box-shadow: 0 0 0 0 rgba(26, 127, 115, 0), 0 6px 18px rgba(10, 74, 68, .35); }
`;
const sparkle = keyframes`
  0%, 70%, 100% { transform: rotate(0) scale(1); }
  80% { transform: rotate(18deg) scale(1.2); }
  90% { transform: rotate(-8deg) scale(1); }
`;
const popIn = keyframes`
  from { opacity: 0; transform: scale(.92); }
  to { opacity: 1; transform: none; }
`;
const motion = (rule: object) => ({ "@media (prefers-reduced-motion: no-preference)": rule });

/**
 * Saknly's AI assistant: a glowing tab on the side edge (desktop) or a gradient button (phones), a teaser that
 * cycles ready prompts, and a side panel that slides in from the same side. On desktop the panel does not
 * block the page, so people can open listings from the chat and keep the conversation.
 */
export default function AssistantLauncher() {
  const pathname = usePathname() ?? "";
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up("md"));
  // Rendered after mount only: the launcher depends on the screen size, which the server cannot know
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [open, setOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [teaser, setTeaser] = useState(false);
  const [teaserPaused, setTeaserPaused] = useState(false);
  const { prompts } = useRotatingPrompts(1, 3500, teaserPaused);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const hidden = assistantHiddenOn(pathname);

  const show = useCallback((prompt?: string) => {
    setOpen(true);
    setTeaser(false);
    if (prompt) setPendingPrompt(prompt);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    window.setTimeout(() => launcherRef.current?.focus(), 0);
  }, []);

  const dismissTeaser = () => {
    setTeaser(false);
    try {
      sessionStorage.setItem(TEASER_KEY, "1");
    } catch {
      /* private mode */
    }
  };

  useEffect(() => {
    const onOpen = (e: Event) => show((e as CustomEvent<{ prompt?: string }>).detail?.prompt);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, [show]);

  // The teaser appears once per visit, a few seconds in, and goes away by itself
  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem(TEASER_KEY) === "1";
    } catch {
      /* private mode */
    }
    if (dismissed) return;
    const showTimer = window.setTimeout(() => setTeaser(true), 2500);
    const hideTimer = window.setTimeout(() => setTeaser(false), 30000);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  // A nudge, not an obstacle: it steps aside as soon as the visitor scrolls or starts typing
  useEffect(() => {
    if (!teaser) return;
    const hide = () => setTeaser(false);
    window.addEventListener("scroll", hide, { once: true, passive: true });
    window.addEventListener("keydown", hide, { once: true });
    // Paste and autofill change a field without a key press
    window.addEventListener("input", hide, { once: true, capture: true });
    return () => {
      window.removeEventListener("scroll", hide);
      window.removeEventListener("keydown", hide);
      window.removeEventListener("input", hide, { capture: true });
    };
  }, [teaser]);

  // Focus the question field once the panel has slid in
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => panelRef.current?.querySelector("textarea")?.focus(), 260);
    return () => window.clearTimeout(timer);
  }, [open]);

  // On phones the panel covers the page: close it when a listing card navigates away
  useEffect(() => {
    if (!desktop) setOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  if (hidden || !mounted) return null;

  const panel = (
    <Box
      ref={panelRef}
      role="dialog"
      aria-modal={!desktop}
      aria-label="مساعد سكنلي الذكي"
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
      sx={{ height: "100%" }}
    >
      <AssistantConversation
        onClose={close}
        pendingPrompt={pendingPrompt}
        onPendingPromptSent={() => setPendingPrompt(null)}
      />
    </Box>
  );

  return (
    <>
      {!open &&
        (desktop ? (
          <ButtonBase
            ref={launcherRef}
            onClick={() => show()}
            aria-label="افتح مساعد سكنلي الذكي"
            aria-haspopup="dialog"
            sx={{
              position: "fixed",
              top: "50%",
              insetInlineStart: 0,
              zIndex: "fab",
              marginTop: "-78px",
              width: 46,
              py: 2,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 1,
              background: AI_GRADIENT,
              color: "#fff",
              borderStartEndRadius: "16px",
              borderEndEndRadius: "16px",
              boxShadow: "0 6px 18px rgba(10, 74, 68, .35)",
              transition: "width .2s ease",
              "&:hover, &:focus-visible": { width: 52 },
              "&:focus-visible": { outline: "3px solid", outlineColor: AI_SPARK, outlineOffset: 2 },
              ...motion({ animation: `${glow} 3.2s ease-out infinite` }),
            }}
          >
            <AutoAwesome sx={{ color: AI_SPARK, fontSize: 22, ...motion({ animation: `${sparkle} 3.2s ease-in-out infinite` }) }} />
            <Box component="span" sx={{ writingMode: "vertical-rl", fontWeight: 700, fontSize: "0.95rem", letterSpacing: 0.5 }}>
              مساعد AI
            </Box>
          </ButtonBase>
        ) : (
          <ButtonBase
            ref={launcherRef}
            onClick={() => show()}
            aria-label="افتح مساعد سكنلي الذكي"
            aria-haspopup="dialog"
            sx={{
              position: "fixed",
              bottom: 16,
              insetInlineStart: 16,
              zIndex: "fab",
              width: 58,
              height: 58,
              borderRadius: "50%",
              background: AI_GRADIENT,
              color: AI_SPARK,
              "&:focus-visible": { outline: "3px solid", outlineColor: AI_SPARK, outlineOffset: 2 },
              ...motion({ animation: `${glow} 3.2s ease-out infinite` }),
            }}
          >
            <AutoAwesome sx={{ fontSize: 28, ...motion({ animation: `${sparkle} 3.2s ease-in-out infinite` }) }} />
            <Box
              component="span"
              aria-hidden
              sx={{
                position: "absolute",
                top: -2,
                insetInlineEnd: -4,
                px: 0.6,
                borderRadius: "999px",
                bgcolor: AI_SPARK,
                color: "#1F1608",
                fontSize: "0.65rem",
                fontWeight: 800,
                lineHeight: 1.6,
              }}
            >
              AI
            </Box>
          </ButtonBase>
        ))}

      {/* Desktop only: on a phone it would cover the page's own search */}
      {teaser && !open && desktop && (
        <Box
          onMouseEnter={() => setTeaserPaused(true)}
          onMouseLeave={() => setTeaserPaused(false)}
          sx={{
            position: "fixed",
            zIndex: "fab",
            top: "50%",
            marginTop: "-40px",
            insetInlineStart: 60,
            width: 260,
            p: 1.5,
            paddingInlineEnd: 4,
            borderRadius: "16px",
            bgcolor: "background.paper",
            border: 1,
            borderColor: "divider",
            boxShadow: "var(--c-card-shadow-hover)",
            ...motion({ animation: `${popIn} .3s ease both` }),
          }}
        >
          <IconButton
            onClick={dismissTeaser}
            aria-label="إخفاء الاقتراح"
            size="small"
            sx={{ position: "absolute", top: 4, insetInlineEnd: 4 }}
          >
            <CloseRounded sx={{ fontSize: 16 }} />
          </IconButton>
          <Typography variant="caption" sx={{ color: "primary.main", fontWeight: 700, display: "flex", alignItems: "center", gap: 0.5 }}>
            <AutoAwesome sx={{ fontSize: 14, color: "var(--c-accent)" }} aria-hidden />
            اسأل المساعد الذكي
          </Typography>
          <ButtonBase
            onClick={() => show(prompts[0])}
            sx={{
              mt: 0.75,
              display: "block",
              textAlign: "start",
              width: "100%",
              borderRadius: "10px",
              px: 1.25,
              py: 0.75,
              bgcolor: "var(--c-primary-soft)",
              "&:hover": { filter: "brightness(0.97)" },
              "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" },
            }}
          >
            <Typography key={prompts[0]} variant="body2" sx={{ fontWeight: 500, ...motion({ animation: `${popIn} .3s ease both` }) }}>
              «{prompts[0]}»
            </Typography>
          </ButtonBase>
        </Box>
      )}

      <Drawer
        anchor="left" // the inline start: the physical right in this RTL theme, the launcher's side
        variant={desktop ? "persistent" : "temporary"}
        open={open}
        onClose={close}
        ModalProps={{ keepMounted: true }}
        slotProps={{
          paper: {
            sx: {
              width: desktop ? PANEL_WIDTH : "min(420px, 92vw)",
              boxShadow: desktop ? "0 0 40px rgba(16, 24, 22, .18)" : undefined,
            },
          },
        }}
      >
        {panel}
      </Drawer>
    </>
  );
}
