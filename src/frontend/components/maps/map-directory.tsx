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
} from "@/shared/lib/map-types";
import { categories } from "@/shared/lib/product-categories";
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
  const filters = useRef<HTMLDetailsElement>(null);
  const activeFilters = Number(openOnly) + Number(!!category);
  const filtered = useMemo(
    () => filterArtisans(artisans, { query, openOnly, category, origin }),
    [artisans, query, openOnly, category, origin],
  );
  function pickByHand(reason: string) {
    setPicking(true);
    // On a phone the open filters would push the map off the screen.
    if (filters.current) filters.current.open = false;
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
      rows.current
        .get(selected)
        ?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, [selected]);
  return (
    <div className="grid gap-4 bg-peach p-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <aside className="min-w-0 rounded-xl bg-white p-4">
        <h1 className="mt-0 text-2xl text-brand max-lg:mb-2">
          Khám phá xưởng gốm
        </h1>
        <label htmlFor="map-search" className="max-lg:my-1">
          Tìm xưởng hoặc làng nghề
        </label>
        <input
          id="map-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nhập tên xưởng hoặc làng nghề"
        />
        {/* On a phone the choices are behind one button, as on /products. */}
        <div className="flex flex-wrap items-center gap-2 max-lg:mt-3">
          <details ref={filters} className="peer lg:hidden">
            <summary className="rounded border border-line px-3 py-1.5 font-bold">
              Bộ lọc{activeFilters > 0 && ` (${activeFilters})`}
            </summary>
          </details>
          <div className="hidden w-full peer-open:block lg:-mb-2 lg:block">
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
          </div>
          <button type="button" onClick={locate}>
            Vị trí của tôi
          </button>
          <button
            type="button"
            className="secondary hidden peer-open:block lg:block"
            onClick={() => pickByHand("Chọn thủ công.")}
          >
            Chọn điểm trên bản đồ
          </button>
        </div>
        <p role="status" className="text-sm max-lg:mt-2 max-lg:mb-0">
          {locating}
        </p>
        <p role="status" className="max-lg:hidden">
          {filtered.length} xưởng
        </p>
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
      <div className="rounded-xl bg-white p-4 lg:hidden">
        <p role="status" className="mt-0">
          {filtered.length} xưởng
        </p>
        {list(true)}
      </div>
    </div>
  );
  function list(mobile = false) {
    return filtered.length ? (
      filtered.map((a) => (
        <div
          key={a.id}
          // Only the desktop list scrolls to the chosen row. On a phone that
          // would scroll the page away from the pin that was just tapped.
          ref={(node) => {
            if (mobile) return;
            if (node) rows.current.set(a.slug, node);
            else rows.current.delete(a.slug);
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
              {a.village.name} · {a.isOpen ? "Đang mở cửa" : "Chưa mở cửa"}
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
