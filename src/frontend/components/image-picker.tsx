"use client";
import { errorText } from "@/frontend/lib/form-errors";
import { useState } from "react";
import Image from "next/image";
import {
  ORIGINAL_LIMIT,
  SERVER_LIMIT,
  shrinkImage,
  uploadError,
} from "@/frontend/lib/image-upload";
// Uploads through the shared 4.2 endpoint and keeps the returned URLs.
const UPLOADED = "Đã tải ảnh. Nhấn Lưu để cập nhật.";
export function ImagePicker({
  label,
  purpose,
  urls,
  max,
  onChange,
  disabled = false,
  onBusyChange,
}: {
  label: string;
  purpose: "product" | "production-log" | "workshop" | "certificate" | "news";
  urls: string[];
  max: number;
  onChange: (urls: string[]) => void;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <fieldset disabled={disabled || busy}>
      <legend>{label}</legend>
      {/* The native file input is English and clips on 375px: show a label-button. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <label className="inline-block cursor-pointer rounded-lg border border-clay bg-white px-3 py-2 text-sm font-bold text-brand has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#b5651d]">
          Chọn ảnh
          <input
            className="sr-only"
            type="file"
            multiple={max > 1}
            aria-label={"Tải " + label.toLowerCase()}
            accept="image/jpeg,image/png,image/webp"
            onChange={async (e) => {
              if (disabled || busy) return;
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (!files.length) return;
              if (files.length > 6 || urls.length + files.length > max)
                return setStatus(`Tối đa 6 ảnh/lượt và ${max} ảnh.`);
              setBusy(true);
              onBusyChange?.(true);
              // News pictures have their own admin-only route.
              const target =
                purpose === "news"
                  ? "/api/v1/admin/news/images"
                  : "/api/v1/uploads";
              // One request per picture: hosts limit the size of a request,
              // and a failure then costs only that picture.
              let done = urls;
              const failed: string[] = [];
              for (const [i, file] of files.entries()) {
                setStatus(
                  files.length > 1
                    ? `Đang xử lý ảnh ${i + 1}/${files.length}…`
                    : "Đang xử lý ảnh…",
                );
                try {
                  if (file.size > ORIGINAL_LIMIT)
                    throw new Error("Ảnh gốc quá 30 MB.");
                  const small = await shrinkImage(file);
                  if (small.size > SERVER_LIMIT)
                    throw new Error("Ảnh quá 5 MiB.");
                  const form = new FormData();
                  form.set("purpose", purpose);
                  form.append("files", small);
                  const r = await fetch(target, { method: "POST", body: form });
                  const result = await r.json().catch(() => null);
                  if (!r.ok || !result)
                    throw new Error(uploadError(r.status, result?.message));
                  done = [...done, result.data[0].url];
                  onChange(done);
                } catch (err) {
                  const reason = errorText(err, "Tải ảnh thất bại.");
                  failed.push(
                    files.length > 1 ? `${file.name}: ${reason}` : reason,
                  );
                }
              }
              const sent = done.length - urls.length;
              setStatus(
                !failed.length
                  ? UPLOADED
                  : (sent ? `Đã tải ${sent}/${files.length} ảnh. ` : "") +
                      failed.join(" "),
              );
              setBusy(false);
              onBusyChange?.(false);
            }}
          />
        </label>
        <span className="text-sm whitespace-nowrap" aria-live="polite">
          {urls.length ? `Đã chọn ${urls.length} ảnh` : "Chưa chọn ảnh"}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 [&_figure]:m-0 [&_img]:block [&_img]:max-w-full [&_img]:object-contain">
        {urls.map((url, i) => (
          <figure key={url} className="relative inline-block">
            <Image
              unoptimized
              width={128}
              height={96}
              alt={label + " " + (i + 1)}
              src={url.replace(/\/web$/, "/thumb")}
            />
            <button
              type="button"
              aria-label={`Gỡ ảnh ${i + 1}`}
              onClick={() => onChange(urls.filter((u) => u !== url))}
              // `!`: the dashboard's 44px button height would squash it.
              className="absolute right-1 top-1 flex size-9 min-h-0! items-center justify-center rounded-full! bg-white p-0! text-black"
            >
              ×
            </button>
          </figure>
        ))}
      </div>
      {/* The form clears the pictures once saved; drop the "press save" hint. */}
      <p role="status">{status === UPLOADED && !urls.length ? "" : status}</p>
    </fieldset>
  );
}
