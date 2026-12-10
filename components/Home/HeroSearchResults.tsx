"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import AutoAwesome from "@mui/icons-material/AutoAwesome";
import CloseRounded from "@mui/icons-material/CloseRounded";
import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import BedOutlined from "@mui/icons-material/BedOutlined";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import SquareFootOutlined from "@mui/icons-material/SquareFootOutlined";
import SearchOffOutlined from "@mui/icons-material/SearchOffOutlined";
import { canOptimize } from "@/shared/ui/PropertyCard";
import { formatNumber, formatPrice } from "@/shared/ui/Price";
import { AI_GRADIENT, AI_SPARK } from "@/components/assistant/AssistantConversation";

export type QuickResult = {
  _id: string;
  title: string;
  price: number;
  category: string;
  type?: string;
  bedrooms?: number;
  area?: number;
  location?: { city?: string; governorate?: string };
  images?: { url: string; isMain?: boolean }[];
};

const CATEGORY_LABEL: Record<string, string> = { sale: "للبيع", rent: "للإيجار", student: "سكن طلابي" };

/**
 * The home search's results, under the bar: the first matches as rows that open the listing, the match count,
 * and two clear ways on: every result on the browse page, or the same request to the AI assistant (which
 * searches by meaning, so it helps most when the words match nothing).
 */
export default function HeroSearchResults({
  id,
  loading,
  error,
  items,
  total,
  query,
  onClose,
  onShowAll,
  onAskAssistant,
}: {
  id: string;
  loading: boolean;
  error: boolean;
  items: QuickResult[];
  total: number;
  query: string;
  onClose: () => void;
  onShowAll: () => void;
  onAskAssistant: () => void;
}) {
  const firstLoad = loading && items.length === 0;
  const ref = useRef<HTMLDivElement>(null);

  // Bring the whole panel, its "all results" button included, into view once the first results arrive
  useEffect(() => {
    if (!loading) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [loading]);
  const empty = !loading && !error && total === 0;

  return (
    <Box
      ref={ref}
      id={id}
      role="region"
      aria-label="نتائج البحث"
      sx={{
        position: "absolute",
        top: "calc(100% + 8px)",
        scrollMarginBottom: "16px",
        insetInline: 0,
        zIndex: "modal",
        bgcolor: "background.paper",
        borderRadius: "var(--r-card)",
        border: 1,
        borderColor: "divider",
        boxShadow: "0 24px 56px rgba(10, 20, 20, 0.22)",
        overflow: "hidden",
        "@media (prefers-reduced-motion: no-preference)": {
          animation: "heroResultsIn .2s ease-out both",
          "@keyframes heroResultsIn": { from: { opacity: 0, transform: "translateY(-6px)" }, to: { opacity: 1, transform: "none" } },
        },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 2, py: 1.25, borderBottom: 1, borderColor: "divider" }}>
        <Typography aria-live="polite" sx={{ flex: 1, fontWeight: 700, fontSize: "0.95rem" }}>
          {loading && !items.length
            ? "جارٍ البحث…"
            : error
              ? "تعذّر تحميل النتائج"
              : total === 0
                ? "لا توجد نتائج مطابقة"
                : `${formatNumber(total)} ${total === 1 ? "عقار مطابق" : "عقار مطابق لبحثك"}`}
        </Typography>
        <IconButton onClick={onClose} aria-label="إغلاق النتائج" size="small">
          <CloseRounded fontSize="small" />
        </IconButton>
      </Box>

      {firstLoad && (
        <Box sx={{ p: 1 }}>
          {[0, 1, 2].map((i) => (
            <Box key={i} sx={{ display: "flex", gap: 1.5, p: 1 }}>
              <Skeleton variant="rounded" width={88} height={66} />
              <Box sx={{ flex: 1 }}>
                <Skeleton width="40%" />
                <Skeleton width="80%" />
                <Skeleton width="50%" />
              </Box>
            </Box>
          ))}
        </Box>
      )}

      {!firstLoad && items.length > 0 && (
        <Box
          component="ul"
          sx={{
            listStyle: "none",
            m: 0,
            p: 1,
            maxHeight: { xs: "52vh", md: 420 },
            overflowY: "auto",
            opacity: loading ? 0.55 : 1,
            transition: "opacity .15s",
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
            gap: 0.5,
          }}
        >
          {items.map((item) => (
            <li key={item._id}>
              <ResultRow item={item} />
            </li>
          ))}
        </Box>
      )}

      {empty && (
        <Box sx={{ textAlign: "center", px: 3, py: 3 }}>
          <SearchOffOutlined sx={{ fontSize: 40, color: "text.secondary" }} aria-hidden />
          <Typography sx={{ mt: 1, fontWeight: 600 }}>
            {query ? `لم نجد إعلانات فيها «${query}»` : "لا توجد إعلانات بهذه الاختيارات"}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            جرّب كلمة أبسط أو محافظة أخرى، أو اسأل المساعد الذكي: يفهم وصفك ويبحث بالمعنى.
          </Typography>
        </Box>
      )}

      {error && !loading && (
        <Typography variant="body2" color="error" sx={{ px: 2, py: 2 }}>
          حدث خطأ أثناء البحث. حاول مرة أخرى.
        </Typography>
      )}

      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          gap: 1,
          p: 1.5,
          borderTop: 1,
          borderColor: "divider",
          bgcolor: "var(--c-surface-2)",
        }}
      >
        {total > 0 && (
          <Button
            onClick={onShowAll}
            variant="contained"
            endIcon={<ArrowBackRounded />}
            sx={{ flex: { sm: 1 }, minHeight: 44 }}
          >
            {total > items.length ? `عرض كل النتائج (${formatNumber(total)})` : "عرضها في صفحة العقارات"}
          </Button>
        )}
        <Button
          onClick={onAskAssistant}
          startIcon={<AutoAwesome sx={{ color: AI_SPARK }} />}
          sx={{
            flex: { sm: 1 },
            minHeight: 44,
            color: "#fff",
            background: AI_GRADIENT,
            fontWeight: 700,
            "&:hover": { background: AI_GRADIENT, filter: "brightness(1.12)" },
          }}
        >
          {query ? `اسأل المساعد الذكي عن «${query.length > 24 ? `${query.slice(0, 24)}…` : query}»` : "اسأل المساعد الذكي"}
        </Button>
      </Box>
    </Box>
  );
}

function ResultRow({ item }: { item: QuickResult }) {
  const cover = (item.images?.find((img) => img.isMain) ?? item.images?.[0])?.url;
  const place = [item.location?.city, item.location?.governorate].filter(Boolean).join("، ");
  return (
    <Box
      component={Link}
      href={`/properties/${item._id}`}
      sx={{
        display: "flex",
        gap: 1.5,
        p: 1,
        borderRadius: "12px",
        color: "inherit",
        textDecoration: "none",
        "&:hover": { bgcolor: "var(--c-primary-soft)" },
        "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: -2 },
      }}
    >
      <Box sx={{ position: "relative", width: 88, height: 66, flexShrink: 0, borderRadius: "10px", overflow: "hidden", bgcolor: "var(--c-field)" }}>
        {cover && <Image src={cover} alt="" fill sizes="88px" style={{ objectFit: "cover" }} unoptimized={!canOptimize(cover)} />}
      </Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
          <Typography variant="body2" sx={{ fontWeight: 700, color: "primary.main", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
            {formatPrice(item.price, item.category)}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
            {[item.type, CATEGORY_LABEL[item.category]].filter(Boolean).join(" · ")}
          </Typography>
        </Box>
        <Typography variant="body2" sx={{ fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {item.title}
        </Typography>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mt: 0.25, color: "text.secondary", fontSize: "0.75rem" }}>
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
          {typeof item.area === "number" && (
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.25, flexShrink: 0 }}>
              <SquareFootOutlined sx={{ fontSize: 14 }} aria-hidden />
              {formatNumber(item.area)} م²
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}
