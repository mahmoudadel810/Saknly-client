"use client";

import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Tooltip from "@mui/material/Tooltip";
import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
import type { AiReview } from "@/shared/services/pendingProperties";

const VERDICTS: Record<AiReview["verdict"], { label: string; color: "success" | "warning" | "error" }> = {
  ok: { label: "سليم", color: "success" },
  check: { label: "يحتاج مراجعة", color: "warning" },
  reject_suggested: { label: "مقترح رفضه", color: "error" },
};

/** The AI pre-moderation verdict of a pending listing; the issues show on hover or focus. */
export default function AiReviewCell({ review }: { review?: AiReview | null }) {
  if (!review?.verdict) {
    return (
      <Box component="span" sx={{ color: "text.secondary", fontSize: "0.8125rem" }}>
        لم تتم بعد
      </Box>
    );
  }
  const { label, color } = VERDICTS[review.verdict] ?? VERDICTS.check;
  const issues = review.issues ?? [];
  const details = (
    <Box sx={{ p: 0.5, maxWidth: 320 }}>
      {review.summary ? <Box sx={{ fontWeight: 600, mb: issues.length ? 0.75 : 0 }}>{review.summary}</Box> : null}
      {issues.length ? (
        <Box component="ul" sx={{ m: 0, paddingInlineStart: 2, listStyle: "disc" }}>
          {issues.map((issue, i) => (
            <li key={`${issue.code}-${i}`}>{issue.message}</li>
          ))}
        </Box>
      ) : null}
      <Box sx={{ mt: 0.75, opacity: 0.75, fontSize: "0.75rem" }}>اقتراح من الذكاء الاصطناعي، والقرار لك.</Box>
    </Box>
  );
  return (
    <Tooltip title={details} arrow placement="bottom-start">
      <Chip
        tabIndex={0}
        size="small"
        variant="outlined"
        color={color}
        icon={<AutoAwesomeOutlined fontSize="small" />}
        label={issues.length ? `${label} · ${issues.length}` : label}
        aria-label={`مراجعة الذكاء الاصطناعي: ${label}${review.summary ? `. ${review.summary}` : ""}`}
        sx={{ fontWeight: 600 }}
      />
    </Tooltip>
  );
}
