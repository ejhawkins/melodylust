import { createServerFn } from "@tanstack/react-start";
import { LOOK_PHOTO_PROMPT, lookArticlesSchema, lookPhotoSchema, rankLookArticles, readLookAnswer, type LookAnswer, type LookArticle } from "./look-photo";
import { createRateLimiter } from "./rate-limit";

// Every photo costs AI credit, so each visitor gets a few a day.
const limiter = createRateLimiter({ limit: 8, windowMs: 24 * 60 * 60_000 });

/** Reads the clothes in one photo. The photo is passed to the AI reader and dropped: never stored, cached or logged. */
export const readLookPhoto = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => lookPhotoSchema.parse(input))
  .handler(async ({ data }): Promise<LookAnswer> => {
    const { getAIProvider, readAIJSON } = await import("./ai/read-json.server");
    try {
      const provider = getAIProvider();
      if (!provider || provider === "claude") return { status: "not_configured" }; // the Claude command line reads text only
      const { clientKey } = await import("./client-key.server");
      if (!limiter.allow(await clientKey())) return { status: "rate_limited" };
      const { getRequest } = await import("@tanstack/react-start/server");
      const pieces = readLookAnswer(await readAIJSON(LOOK_PHOTO_PROMPT, "Catalogue the clothes in this photo.", getRequest(), data.photo));
      return !pieces ? { status: "unavailable" } : pieces.length ? { status: "ok", pieces } : { status: "no_clothes" };
    } catch (failure) {
      console.error("[Look photo] failed", failure instanceof Error ? failure.name : "unknown"); // never the photo
      return { status: "unavailable" };
    }
  });

/** The collection's articles that name these garments or designers. Plain word matching, so it needs no AI key. */
export const findLookArticles = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => lookArticlesSchema.parse(input))
  .handler(async ({ data }): Promise<{ articles: LookArticle[]; ok: boolean }> => {
    try {
      const { readTrackerDocuments } = await import("./article-tracker.server");
      return { articles: rankLookArticles(await readTrackerDocuments(), data), ok: true };
    } catch (failure) {
      console.error("[Look articles] failed", failure instanceof Error ? failure.message : failure);
      return { articles: [], ok: false };
    }
  });
