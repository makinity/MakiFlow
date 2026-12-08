import type { GiphyMediaPayload } from "@/types/database";

interface GiphyImageVariant {
  url?: string;
  width?: string;
  height?: string;
}

interface GiphyRawItem {
  id?: string;
  type?: string;
  title?: string;
  images?: {
    fixed_height?: GiphyImageVariant;
    fixed_height_small?: GiphyImageVariant;
    fixed_width?: GiphyImageVariant;
    original?: GiphyImageVariant;
  };
}

function normalizeGiphyItem(
  item: GiphyRawItem,
  requestedType: "gif" | "sticker"
): GiphyMediaPayload | null {
  const id = item.id ? String(item.id) : "";
  const images = item.images ?? {};
  const preview =
    images.fixed_height_small?.url ??
    images.fixed_height?.url ??
    images.fixed_width?.url ??
    images.original?.url ??
    "";
  const media =
    images.fixed_height?.url ??
    images.original?.url ??
    images.fixed_width?.url ??
    preview;

  if (!id || !media) return null;

  const widthRaw = images.fixed_height?.width ?? images.original?.width;
  const heightRaw = images.fixed_height?.height ?? images.original?.height;

  return {
    id,
    type: requestedType,
    title: item.title ? String(item.title) : requestedType.toUpperCase(),
    preview_url: preview || media,
    media_url: media,
    width: widthRaw ? Number(widthRaw) : null,
    height: heightRaw ? Number(heightRaw) : null,
  };
}

export async function fetchGiphyMedia(params: {
  mode: "trending" | "search";
  type: "gif" | "sticker";
  query?: string;
  limit?: number;
  offset?: number;
}): Promise<GiphyMediaPayload[]> {
  const apiKey = process.env.GIPHY_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GIPHY_API_KEY is not configured in .env.local or Vercel Environment Variables."
    );
  }

  const baseUrl = (
    process.env.GIPHY_BASE_URL || "https://api.giphy.com/v1"
  ).replace(/\/+$/, "");
  const rating = process.env.GIPHY_RATING || "pg-13";
  const resource = params.type === "sticker" ? "stickers" : "gifs";

  const url = new URL(`${baseUrl}/${resource}/${params.mode}`);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set(
    "limit",
    String(Math.min(Math.max(params.limit ?? 24, 1), 40))
  );
  url.searchParams.set("offset", String(Math.max(params.offset ?? 0, 0)));
  url.searchParams.set("rating", rating);

  if (params.mode === "search" && params.query?.trim()) {
    url.searchParams.set("q", params.query.trim());
  }

  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`GIPHY API error (${res.status}).`);
  }

  const json = (await res.json()) as { data?: GiphyRawItem[] };
  return (json.data ?? [])
    .map((item) => normalizeGiphyItem(item, params.type))
    .filter((item): item is GiphyMediaPayload => item !== null);
}
