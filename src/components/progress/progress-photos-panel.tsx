"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Columns2, Lock, Trash2, X } from "lucide-react";
import {
  deleteProgressPhotoAction,
  uploadProgressPhotoAction,
  type PhotoActionResult,
} from "@/app/(app)/progress/photos-actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/utils";

export interface ProgressPhotoDTO {
  id: string;
  pose_tag: string;
  local_date: string;
  note: string;
  signedUrl: string | null;
}

const emptyState: PhotoActionResult = {};

export function ProgressPhotosPanel({
  today,
  photos,
}: {
  today: string;
  photos: ProgressPhotoDTO[];
}) {
  const router = useRouter();
  const [uploadState, uploadAction] = useActionState(uploadProgressPhotoAction, emptyState);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function toggleCompare(id: string) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  }

  const comparePhotos = compareIds
    .map((id) => photos.find((p) => p.id === id))
    .filter((p): p is ProgressPhotoDTO => Boolean(p));

  const inputClass =
    "w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500";

  return (
    <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Camera className="h-4 w-4 text-emerald-400" /> Private Progress Photos
          </h2>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
            <Lock className="h-3 w-3 text-amber-400" /> Strictly private (5-min signed URLs).
            Deleting permanently removes both database row &amp; Storage file.
          </p>
        </div>
        {comparePhotos.length === 2 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-300">
            <Columns2 className="h-3.5 w-3.5" /> Comparing 2 photos
          </span>
        )}
      </div>

      {toast && (
        <div
          className={cn(
            "flex items-center justify-between rounded-xl border px-3 py-2 text-xs",
            toast.type === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-300"
          )}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Upload Form */}
      <form
        action={uploadAction}
        className="grid gap-3 rounded-xl border border-[#1e3346] bg-[#07111a]/60 p-4 sm:grid-cols-4"
      >
        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] text-slate-400">
            Image (JPG, PNG, WebP · max 4 MB)
          </label>
          <input
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required
            className="w-full rounded-xl border border-[#1e3346] bg-[#0d1a26] px-2.5 py-1.5 text-xs text-slate-300 file:mr-2 file:rounded-lg file:border-0 file:bg-emerald-500/20 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-emerald-300"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">Pose</label>
          <select name="poseTag" defaultValue="front" className={inputClass}>
            <option value="front">Front</option>
            <option value="side">Side</option>
            <option value="back">Back</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">Date</label>
          <input name="localDate" type="date" defaultValue={today} className={inputClass} />
        </div>
        <div className="sm:col-span-3">
          <input name="note" type="text" placeholder="Optional note (e.g., Week 4 morning)" className={inputClass} />
        </div>
        <div>
          <SubmitButton pendingText="Uploading..." className="py-2 text-xs">
            Upload Private
          </SubmitButton>
        </div>
        {uploadState.error && (
          <p className="text-xs text-red-400 sm:col-span-4">{uploadState.error}</p>
        )}
        {uploadState.success && (
          <p className="text-xs text-emerald-400 sm:col-span-4">{uploadState.success}</p>
        )}
      </form>

      {/* Side-by-side compare view */}
      {comparePhotos.length === 2 && (
        <div className="rounded-xl border border-cyan-500/30 bg-[#07111a]/80 p-4">
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="font-bold text-cyan-300">Side-by-Side Comparison</span>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-slate-400 hover:text-white"
            >
              Clear
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {comparePhotos.map((p) => (
              <div key={p.id} className="space-y-1.5">
                {p.signedUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.signedUrl}
                    alt={`${p.pose_tag} progress photo`}
                    className="h-64 w-full rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex h-64 items-center justify-center rounded-xl bg-[#0d1a26] text-xs text-slate-500">
                    Preview unavailable
                  </div>
                )}
                <p className="text-center text-[11px] font-semibold text-slate-300">
                  {p.local_date} · <span className="uppercase text-cyan-300">{p.pose_tag}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Gallery Grid */}
      {photos.length === 0 ? (
        <p className="py-4 text-center text-xs text-slate-500">
          No progress photos uploaded yet. Only you can ever see them.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((p) => {
            const selected = compareIds.includes(p.id);
            return (
              <div
                key={p.id}
                className={cn(
                  "overflow-hidden rounded-xl border bg-[#07111a]/70",
                  selected ? "border-cyan-400" : "border-[#1e3346]"
                )}
              >
                {p.signedUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.signedUrl}
                    alt={`${p.pose_tag} progress`}
                    className="h-44 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-44 items-center justify-center bg-[#0d1a26] text-xs text-slate-500">
                    Expired link
                  </div>
                )}
                <div className="space-y-1.5 p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-[#132433] px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                      {p.pose_tag}
                    </span>
                    <span className="text-[10px] text-slate-500">{p.local_date}</span>
                  </div>
                  {p.note && <p className="truncate text-[11px] text-slate-400">{p.note}</p>}
                  <div className="flex gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => toggleCompare(p.id)}
                      className={cn(
                        "flex-1 rounded-lg border py-1 text-[10px] font-semibold",
                        selected
                          ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-300"
                          : "border-[#1e3346] text-slate-300"
                      )}
                    >
                      {selected ? "Selected" : "Compare"}
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      aria-label="Delete photo"
                      onClick={() =>
                        startTransition(async () => {
                          const res = await deleteProgressPhotoAction(p.id);
                          setToast(
                            res.error
                              ? { type: "err", text: res.error }
                              : { type: "ok", text: res.success ?? "Deleted." }
                          );
                          setCompareIds((prev) => prev.filter((id) => id !== p.id));
                          router.refresh();
                        })
                      }
                      className="rounded-lg border border-[#1e3346] px-2 text-slate-500 hover:border-red-500/40 hover:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
