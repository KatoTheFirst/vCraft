"use client";
import { errorText } from "@/lib/form-errors";
import { useState } from "react";
import Link from "next/link";
import { ImagePicker } from "@/components/image-picker";
import { FieldError, ValidForm } from "@/components/valid-form";
import { formatCoordinates } from "@/lib/format";
import { isPublic } from "@/lib/workshop-access";
import { statusLabel } from "./review-format";
import type { ownProfile } from "@/services/workshop";
type Profile = Awaited<ReturnType<typeof ownProfile>>;
export function WorkshopForm({ profile }: { profile: Profile }) {
  const [current, setCurrent] = useState(profile);
  const [lists, setLists] = useState({
    images: profile.images,
    certificates: profile.certificates,
  });
  const [saving, setSaving] = useState(false),
    [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const busy = saving || uploading;
  const [place, setPlace] = useState(
    profile.latitude !== null && profile.longitude !== null
      ? formatCoordinates(profile.latitude, profile.longitude)
      : "",
  );
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="mb-0">Hồ sơ xưởng</h1>
        <p className="m-0">
          {isPublic(profile.approval) ? (
            <Link
              className="inline-block rounded-lg border border-clay px-4 py-2 text-sm no-underline"
              href={"/artisan/" + profile.slug}
            >
              Xem trang trưng bày ↗
            </Link>
          ) : (
            "Xưởng đang chờ Ban quản lý phê duyệt."
          )}
        </p>
      </div>
      <p className="inline-block rounded-full bg-peach px-3 py-1 text-sm text-brand">
        {current.approval === "PENDING"
          ? "Đang chờ duyệt"
          : statusLabel[current.approval]}
      </p>
      <ValidForm
        check={(form) => {
          const f = new FormData(form);
          const [lat, lng] = [f.get("latitude"), f.get("longitude")];
          if (!lat === !lng) return {} as Record<string, string>;
          return {
            [lat ? "longitude" : "latitude"]: "Nhập đủ cả vĩ độ và kinh độ.",
          };
        }}
        onInput={(e) => {
          const f = new FormData(e.currentTarget);
          const [lat, lng] = [f.get("latitude"), f.get("longitude")];
          setPlace(
            lat && lng ? formatCoordinates(Number(lat), Number(lng)) : "",
          );
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const form = new FormData(e.currentTarget);
          setSaving(true);
          setMessage("");
          try {
            const data = {
              name: form.get("name"),
              familyHistory: form.get("familyHistory"),
              story: form.get("story"),
              isOpen: form.has("isOpen"),
              version: current.version,
              ...lists,
              latitude: form.get("latitude")
                ? Number(form.get("latitude"))
                : null,
              longitude: form.get("longitude")
                ? Number(form.get("longitude"))
                : null,
            };
            const r = await fetch("/api/v1/workshop", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
            });
            const result = await r.json();
            if (!r.ok) throw new Error(result.message);
            setCurrent(result.data);
            setMessage("Đã lưu hồ sơ xưởng.");
          } catch (err) {
            setMessage(errorText(err, "Không thể lưu."));
          } finally {
            setSaving(false);
          }
        }}
      >
        <fieldset disabled={busy} className="space-y-5">
          <legend>Thông tin xưởng</legend>
          <label>
            Tên xưởng
            <input
              name="name"
              required
              minLength={2}
              maxLength={120}
              defaultValue={current.name}
            />
            <FieldError name="name" />
          </label>
          <div className="rounded-xl bg-peach/30 p-4">
            <h2 className="mt-0">Câu chuyện xưởng</h2>
            <label>
              Lịch sử gia đình
              <textarea
                name="familyHistory"
                maxLength={5000}
                defaultValue={current.familyHistory ?? ""}
              />
              <FieldError name="familyHistory" />
            </label>
            <label>
              Câu chuyện làm nghề
              <textarea
                name="story"
                maxLength={5000}
                defaultValue={current.story ?? ""}
              />
              <FieldError name="story" />
            </label>
          </div>
          <div className="rounded-xl bg-peach/30 p-4">
            <h2 className="mt-0">Vị trí và đón khách</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                Vĩ độ
                <input
                  type="number"
                  min="-90"
                  max="90"
                  step="any"
                  name="latitude"
                  defaultValue={current.latitude ?? ""}
                />
                <FieldError name="latitude" />
              </label>
              <label>
                Kinh độ
                <input
                  type="number"
                  min="-180"
                  max="180"
                  step="any"
                  name="longitude"
                  defaultValue={current.longitude ?? ""}
                />
                <FieldError name="longitude" />
              </label>
            </div>
            {place && <p className="text-sm">{place}</p>}
            <label>
              <input
                type="checkbox"
                name="isOpen"
                defaultChecked={current.isOpen}
              />{" "}
              Mở cửa đón khách
            </label>
          </div>
          {(["images", "certificates"] as const).map((field) => (
            <section
              key={field}
              className="rounded-xl border border-clay/30 p-4"
            >
              <ImagePicker
                label={
                  field === "images" ? "Ảnh xưởng" : "Chứng nhận chất lượng"
                }
                purpose={field === "images" ? "workshop" : "certificate"}
                urls={lists[field]}
                max={24}
                disabled={busy}
                onBusyChange={setUploading}
                onChange={(urls) => {
                  setLists((prev) => ({ ...prev, [field]: urls }));
                  setMessage("");
                }}
              />
            </section>
          ))}
          <button>Lưu hồ sơ</button>
        </fieldset>
        <p role="status">{message}</p>
      </ValidForm>
    </section>
  );
}
