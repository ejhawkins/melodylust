import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { ownsPhotos, styleNoteInput, styleNoteRow } from "@/lib/style-notes";
import { canModerate as hasModeratorRole, reviewChange, runwayOpinionInput, runwayOpinionRow } from "@/lib/runway-opinion";

type NoteRow = Database["public"]["Tables"]["styling_notes"]["Row"];
export type StylingNoteView = NoteRow & { photo_urls: string[] };

const reviewInput = z.object({
  id: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
  reason: z.string().trim().max(500).optional(),
}).strict().refine(value => value.decision === "approved" || Boolean(value.reason), "A rejection reason is required.");

type PhotoSigner = { storage: { from: (bucket: string) => { createSignedUrl: (path: string, seconds: number) => Promise<{ data: { signedUrl: string } | null }> } } };
/** Photos are private, so each gets an hour's link. One that can't be signed comes back empty and the note reads without it. */
async function withSignedPhotos(rows: NoteRow[], signer?: PhotoSigner): Promise<StylingNoteView[]> {
  const storage = async () => {
    if (signer) return signer.storage;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return supabaseAdmin.storage;
  };
  return Promise.all(rows.map(async note => ({ ...note, photo_urls: await Promise.all(note.photo_paths.map(async path => {
    try { return (await (await storage()).from("styling-notes").createSignedUrl(path, 3600)).data?.signedUrl ?? ""; } catch { return ""; }
  })) })));
}

/** Every published note: Style Notes, the older photographed looks and approved film opinions. Read with the public key, as any
 *  visitor could, so the page doesn't depend on the private one. Who owns or reviewed a note stays on the server. */
export const listApprovedStylingNotes = createServerFn({ method: "GET" }).handler(async () => {
  const { publicSupabase } = await import("@/lib/supabase-public.server");
  const { data, error } = await publicSupabase().from("styling_notes")
    .select("*").eq("status", "approved").order("created_at", { ascending: false }).limit(60);
  if (error) { console.error("[Style Notes]", error.message); throw new Error("Style Notes are unavailable."); }
  return { notes: (await withSignedPhotos(data)).map(note => ({ ...note, owner_id: "", photo_paths: [], reviewed_by: null, reviewed_at: null, rejection_reason: null })) };
});

export const getStylingNotesWorkspace = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: profile }, { data: roles }, { data: own, error }] = await Promise.all([
      context.supabase.from("profiles").select("display_name").eq("id", context.userId).maybeSingle(),
      context.supabase.from("user_roles").select("role").eq("user_id", context.userId),
      context.supabase.from("styling_notes").select("*").eq("owner_id", context.userId).order("created_at", { ascending: false }),
    ]);
    if (error) throw new Error("Your submissions could not be loaded.");
    const canModerate = hasModeratorRole((roles ?? []).map(entry => entry.role));
    let queue: NoteRow[] = [];
    if (canModerate) {
      const { data } = await context.supabase.from("styling_notes").select("*").eq("status", "pending").order("created_at", { ascending: true });
      queue = data ?? [];
    }
    return {
      displayName: profile?.display_name ?? "",
      canModerate,
      own: await withSignedPhotos(own ?? [], context.supabase),
      queue: await withSignedPhotos(queue),
    };
  });

export const saveStylingNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => styleNoteInput.parse(input))
  .handler(async ({ data, context }) => {
    if (!ownsPhotos(data.photoPaths, context.userId)) throw new Error("Invalid photo path.");
    const values = styleNoteRow(data, context.userId);
    const profileResult = await context.supabase.from("profiles").update({ display_name: data.displayName, updated_at: new Date().toISOString() }).eq("id", context.userId);
    if (profileResult.error) throw new Error("Your display name could not be saved.");
    // An older photographed look becomes a Style Note when its author edits it; its photos, song and tags come with it.
    const result = data.id
      ? await context.supabase.from("styling_notes").update(values).eq("id", data.id).eq("owner_id", context.userId).in("kind", ["look", "style_note"]).select("id").single()
      : await context.supabase.from("styling_notes").insert(values).select("id").single();
    if (result.error) { console.error("[Style Notes]", result.error.message); throw new Error("Your note could not be submitted."); }
    return { id: result.data.id };
  });

export const deleteStylingNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { data: note } = await context.supabase.from("styling_notes").select("photo_paths").eq("id", data.id).eq("owner_id", context.userId).maybeSingle();
    if (!note) throw new Error("Style Note not found.");
    const { error } = await context.supabase.from("styling_notes").delete().eq("id", data.id).eq("owner_id", context.userId);
    if (error) throw new Error("Your Style Note could not be deleted.");
    if (note.photo_paths.length) await context.supabase.storage.from("styling-notes").remove(note.photo_paths);
    return { ok: true };
  });

export const reviewStylingNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => reviewInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "moderator" });
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!allowed && !admin) throw new Error("Moderator access is required.");
    const { error } = await context.supabase.from("styling_notes")
      .update(reviewChange(data.decision, data.reason, context.userId, new Date())).eq("id", data.id).eq("status", "pending");
    if (error) throw new Error("This review could not be saved.");
    return { ok: true };
  });

/** An editor's choice: at most one published note is featured. The database lets only moderators change it. */
export const featureStylingNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), featured: z.boolean() }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { data: roles } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    if (!hasModeratorRole((roles ?? []).map(entry => entry.role))) throw new Error("Moderator access is required.");
    const { data: rows, error } = await context.supabase.from("styling_notes")
      .update({ featured_at: data.featured ? new Date().toISOString() : null }).eq("id", data.id).eq("status", "approved").select("id");
    if (error || !rows?.length) throw new Error("This note could not be featured.");
    if (data.featured) await context.supabase.from("styling_notes").update({ featured_at: null }).neq("id", data.id).not("featured_at", "is", null);
    return { ok: true };
  });

/** A Runway Style Opinion: saved as a pending Styling Note owned by the signed-in visitor, under the show the page
 *  names. The author's public name is their profile's; editing one sends it back to review. */
export const saveRunwayOpinion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => runwayOpinionInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: profile } = await context.supabase.from("profiles").select("display_name").eq("id", context.userId).maybeSingle();
    const values = runwayOpinionRow(data, context.userId, profile?.display_name ?? "");
    const result = data.id
      ? await context.supabase.from("styling_notes").update(values).eq("id", data.id).eq("owner_id", context.userId).eq("kind", "runway_opinion").select("id").single()
      : await context.supabase.from("styling_notes").insert(values).select("id").single();
    if (result.error) throw new Error("Your Runway Style Opinion could not be submitted.");
    return { id: result.data.id };
  });
