"use client";

import { useEffect } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ErrorState from "./ErrorState";

export interface RouteErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
  title?: string;
  description?: string;
  /** Where the secondary action goes: home for public pages, the dashboard for admin. */
  homeHref?: string;
  homeLabel?: string;
  /** False inside a shell that already renders <main> (admin). */
  landmark?: boolean;
}

const CHUNK_RELOAD_KEY = "saknly.chunk-reload-at";

/**
 * A script chunk that failed to download: the connection dropped mid-load (ERR_NETWORK_CHANGED) or a new
 * deploy replaced the old chunks. Re-rendering cannot fix it; reloading the page fetches it again.
 */
const isChunkLoadError = (error: Error) =>
  error.name === "ChunkLoadError" || /Loading (CSS )?chunk [\w-]+ failed|Failed to fetch dynamically imported module/i.test(error.message);

/** Reloads once for a chunk error; a second failure within a minute shows the error instead of looping. */
const reloadForChunkError = (error: Error) => {
  if (typeof window === "undefined" || !isChunkLoadError(error)) return false;
  try {
    const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY)) || 0;
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
};

/**
 * The body of an app/…/error.tsx boundary: plain Arabic, a retry that re-renders the segment, and a way out.
 * The error itself is logged, never shown (it may hold a stack or a server message).
 */
export default function RouteError({
  error,
  reset,
  title = "حدث خطأ أثناء عرض الصفحة",
  description = "حاول مرة أخرى. إن تكرر الخطأ، ارجع إلى الصفحة الرئيسية.",
  homeHref = "/",
  homeLabel = "الصفحة الرئيسية",
  landmark = true,
}: RouteErrorProps) {
  useEffect(() => {
    if (reloadForChunkError(error)) return;
    console.error(error);
  }, [error]);

  return (
    <Box component={landmark ? "main" : "div"} id={landmark ? "main" : undefined} sx={{ maxWidth: 640, mx: "auto", px: 2, py: { xs: 5, md: 9 } }}>
      <Box
        sx={{
          pb: 3,
          border: 1,
          borderColor: "divider",
          borderRadius: "var(--r-card)",
          bgcolor: "background.paper",
          boxShadow: "var(--c-card-shadow)",
        }}
      >
        <ErrorState title={title} description={description} onRetry={reset} />
        <Box sx={{ display: "flex", justifyContent: "center", mt: -3 }}>
          <Button component={Link} href={homeHref} variant="text">
            {homeLabel}
          </Button>
        </Box>
      </Box>
    </Box>
  );
}
