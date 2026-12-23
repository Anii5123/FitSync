"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";

export type PhotoActionResult = {
  error?: string;
  success?: string;
};

const ALLOWED_TYPES = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB (stays under Vercel's 4.5 MB function payload limit)

export async function uploadProgressPhotoAction(
  _prev: PhotoActionResult,
  formData: FormData
): Promise<PhotoActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Please choose an image file (JPG, PNG, or WebP)." };
  }

  const ext = ALLOWED_TYPES.get(file.type);
  if (!ext) {
    return { error: "Only JPG, PNG, and WebP images are supported." };
  }
  if (file.size > MAX_BYTES) {
    return { error: "Image must be 4 MB or smaller." };
  }

  const poseRaw = String(formData.get("poseTag") || "front");
  const poseTag = ["front", "side", "back", "other"].includes(poseRaw) ? poseRaw : "front";
  const note = String(formData.get("note") || "").trim().slice(0, 200);
  const dateParam = String(formData.get("localDate") || "");

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();

  const localDate = /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
    ? dateParam
    : getLocalDateString(new Date(), profile?.timezone ?? DEFAULT_TIMEZONE);

  const storagePath = `${user.id}/${randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await supabase.storage
    .from("progress-photos")
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadErr) {
    return {
      error: uploadErr.message.includes("Bucket not found")
        ? "Run supabase/migrations/0011_phase_2_4_progress_photos.sql in Supabase first."
        : uploadErr.message,
    };
  }

  const { error: dbErr } = await supabase.from("progress_photos").insert({
    user_id: user.id,
    storage_path: storagePath,
    pose_tag: poseTag,
    local_date: localDate,
    note,
    is_private: true,
  });

  if (dbErr) {
    // Clean up orphaned Storage object immediately on DB error
    await supabase.storage.from("progress-photos").remove([storagePath]);
    return { error: dbErr.message };
  }

  revalidatePath("/progress");
  return { success: "Private progress photo uploaded!" };
}

export async function deleteProgressPhotoAction(photoId: string): Promise<PhotoActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { data: photo } = await supabase
    .from("progress_photos")
    .select("id, storage_path")
    .eq("id", photoId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!photo) return { error: "Photo not found." };

  // Hard-delete actual Storage object first (zero orphan private files!)
  const { error: storageErr } = await supabase.storage
    .from("progress-photos")
    .remove([photo.storage_path]);

  if (storageErr) {
    return { error: `Could not delete storage file: ${storageErr.message}` };
  }

  const { error: dbErr } = await supabase
    .from("progress_photos")
    .delete()
    .eq("id", photo.id)
    .eq("user_id", user.id);

  if (dbErr) return { error: dbErr.message };

  revalidatePath("/progress");
  return { success: "Progress photo permanently deleted (DB + Storage)." };
}
