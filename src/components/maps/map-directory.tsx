"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArtisanMap } from "./artisan-map";
import {
  directionsUrl,
  filterArtisans,
  formatDistance,
  hasPosition,
  type MapArtisan,
  type Point,
} from "./types";
import { categories } from "@/lib/product-categories";
export function MapDirectory({
  artisans,
  slug,
}: {
  artisans: MapArtisan[];
  slug?: string;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(slug);
  const rows = useRef(new Map<string, HTMLDivElement>());
  const [openOnly, setOpenOnly] = useState(false);
  const [category, setCategory] = useState("");
  const [origin, setOrigin] = useState<Point>();
  // Set by hand: then the map is clickable and Google gets this start point.
  const [picking, setPicking] = useState(false);
  const [locating, setLocating] = useState("");
  const filtered = useMemo(
    () => filterArtisans(artisans, { query, openOnly, category, origin }),
    [artisans, query, openOnly, category, origin],
  );
  function pickByHand(reason: string) {
    setPicking(true);
    setLocating(reason + " Bấm lên bản đồ để chọn điểm xuất phát.");
  }
  function locate() {
    if (!navigator.geolocation)
      return pickByHand("Trình duyệt không hỗ trợ định vị.");
    setLocating("Đang xác định vị trí…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPicking(false);
        setOrigin({
          latitude: coords.latitude,
          longitude: coords.longitude,
        });
        setLocating("Đã sắp xếp xưởng theo khoảng cách từ vị trí của bạn.");
      },
      () => pickByHand("Không lấy được vị trí (bị từ chối hoặc không sẵn có)."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }
  useEffect(() => {
    if (selected)
      Array.from(rows.current.values())
        .find(
          (row) =>
            row.dataset.slug === selected && row.getClientRects().length > 0,
        )
        ?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, [selected]);
  return (
    <div className="grid gap-4 bg-peach p-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <aside className="min-w-0 rounded-xl bg-white p-4">
        <h1 className="mt-0 font-sans text-2xl text-brand">
          Khám phá xưởng gốm
        </h1>
        <label htmlFor="map-search">Tìm xưởng hoặc làng nghề</label>
        <input
          id="map-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nhập tên xưởng hoặc làng nghề"
        />
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="w-auto!"
            checked={openOnly}
            onChange={(e) => setOpenOnly(e.target.checked)}
          />
          Chỉ xưởng đang mở cửa
        </label>
        <label>
          Dòng sản phẩm
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">Tất cả</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={locate}>
            Vị trí của tôi
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => pickByHand("Chọn thủ công.")}
          >
            Chọn điểm trên bản đồ
          </button>
        </div>
        <p role="status" className="text-sm">
          {locating}
        </p>
        <p role="status">{filtered.length} xưởng</p>
        {slug && !artisans.some((a) => a.slug === slug) && (
          <p role="status">Không tìm thấy xưởng được chọn.</p>
        )}
        <div className="hidden max-h-104 overflow-y-auto lg:block">
          {list()}
        </div>
      </aside>
      <ArtisanMap
        artisans={filtered}
        selected={selected}
        onSelect={setSelected}
        directory
        origin={origin}
        onPick={
          picking
            ? (point) => {
                setOrigin(point);
                setLocating(
                  "Đã sắp xếp xưởng theo khoảng cách từ điểm đã chọn.",
                );
              }
            : undefined
        }
      />
      <div className="rounded-xl bg-white p-4 lg:hidden">{list(true)}</div>
    </div>
  );
  function list(mobile = false) {
    return filtered.length ? (
      filtered.map((a) => (
        <div
          key={a.id}
          ref={(node) => {
            const key = `${mobile ? "mobile" : "desktop"}-${a.slug}`;
            if (node) rows.current.set(key, node);
            else rows.current.delete(key);
          }}
          data-slug={a.slug}
          className={`block border-b border-clay/30 p-4 text-brand ${selected === a.slug ? "bg-peach ring-2 ring-inset ring-brand" : ""}`}
        >
          <button
            type="button"
            aria-pressed={selected === a.slug}
            onClick={() => setSelected(a.slug)}
            className="block w-full bg-transparent! p-0! text-left text-brand!"
          >
            <strong>{a.name}</strong>
            <span className="block text-sm">
              {a.village.name} · {a.isOpen ? "Đang mở cửa" : "Đang đóng cửa"}
              {a.acceptingOrders === false && " · Hiện không nhận đơn"}
            </span>
            {a.distance !== undefined && (
              <span className="block text-sm">
                {formatDistance(a.distance)} (đường chim bay)
              </span>
            )}
            {!hasPosition(a) && (
              <span className="block text-sm">Chưa cập nhật vị trí</span>
            )}
          </button>
          {selected === a.slug && (
            <div className="mt-2 flex flex-wrap gap-3 text-sm">
              <Link href={`/artisan/${a.slug}`} className="text-brand">
                Xem trang xưởng gốm
              </Link>
              {hasPosition(a) && (
                <a
                  href={directionsUrl(a, origin)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand"
                >
                  Chỉ đường (Google Maps, tab mới)
                </a>
              )}
            </div>
          )}
        </div>
      ))
    ) : (
      <p>Không tìm thấy xưởng phù hợp.</p>
    );
  }
}
