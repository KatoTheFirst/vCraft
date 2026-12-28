"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { AREA_MESSAGE, inArea, readMapsLink } from "@/shared/lib/bat-trang";
import { OpenInMaps } from "@/frontend/components/open-in-maps";
import type { Point } from "@/shared/lib/map-types";
const LocationMap = dynamic(() => import("./location-map"), {
  ssr: false,
  loading: () => (
    <div className="grid h-72 place-items-center bg-peach md:h-88">
      Đang tải bản đồ…
    </div>
  ),
});
const SHORT_LINK =
  "Đây là link rút gọn. Hãy mở link đó trên trình duyệt, đợi Google Maps hiện ra rồi chép lại link đầy đủ trên thanh địa chỉ.";
const round = (n: number) => Math.round(n * 1e6) / 1e6;
export function LocationPicker({
  point,
  onChange,
}: {
  point?: Point;
  onChange: (point?: Point) => void;
}) {
  const [note, setNote] = useState("");
  const [error, setError] = useState(
    point && !inArea(point) ? AREA_MESSAGE : "",
  );
  const [link, setLink] = useState("");
  function choose(to: Point) {
    if (!inArea(to)) {
      setNote("");
      return setError(AREA_MESSAGE);
    }
    setError("");
    setNote("Đã đặt ghim. Bấm “Lưu hồ sơ” để lưu lại.");
    onChange({ latitude: round(to.latitude), longitude: round(to.longitude) });
  }
  function locate() {
    const refused = () => {
      setNote("");
      setError(
        "Không lấy được vị trí hiện tại. Hãy bấm lên bản đồ hoặc dán link.",
      );
    };
    if (!navigator.geolocation) return refused();
    setError("");
    setNote("Đang xác định vị trí…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => choose(coords),
      refused,
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }
  function paste(text: string) {
    setLink(text);
    if (!text.trim()) return setError("");
    const found = readMapsLink(text);
    if (found && found !== "short") return choose(found);
    setNote("");
    setError(
      found === "short"
        ? SHORT_LINK
        : "Không đọc được vị trí trong link này. Hãy chép link đầy đủ của Google Maps.",
    );
  }
  return (
    <div role="group" aria-labelledby="location-heading" className="space-y-3">
      <h3 id="location-heading" className="m-0">
        Vị trí xưởng trên bản đồ
      </h3>
      <p className="m-0 text-sm">
        Bấm lên bản đồ để đặt ghim, hoặc kéo ghim tới đúng xưởng.
      </p>
      <LocationMap point={point} onPick={choose} />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={locate}>
          Dùng vị trí hiện tại
        </button>
        {point && (
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setError("");
              setNote("Đã bỏ vị trí. Xưởng sẽ không hiện trên bản đồ.");
              onChange(undefined);
            }}
          >
            Bỏ vị trí
          </button>
        )}
        {point && <OpenInMaps {...point} />}
      </div>
      <label>
        Hoặc dán link Google Maps
        <input
          value={link}
          onChange={(e) => paste(e.target.value)}
          onKeyDown={(e) => {
            // Enter here means "read the link", not "save the profile".
            if (e.key === "Enter") e.preventDefault();
          }}
          maxLength={2000}
          autoComplete="off"
          placeholder="https://www.google.com/maps/place/…"
          aria-describedby="location-error"
        />
      </label>
      <p
        id="location-error"
        role="alert"
        className="m-0 text-sm font-semibold text-red-800"
      >
        {error}
      </p>
      <p role="status" className="m-0 text-sm">
        {note}
      </p>
    </div>
  );
}
