"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArtisanMap } from "./artisan-map";
import { hasPosition, type MapArtisan } from "./types";
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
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
  const filtered = artisans.filter((a) =>
    normalize(a.name + " " + a.village.name).includes(normalize(query.trim())),
  );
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
        <p role="status">{filtered.length} xưởng</p>
        {slug && !artisans.some((a) => a.slug === slug) && (
          <p role="status">Không tìm thấy xưởng được chọn.</p>
        )}
        <div className="hidden max-h-[26rem] overflow-y-auto lg:block">
          {list()}
        </div>
      </aside>
      <ArtisanMap
        artisans={filtered}
        selected={selected}
        onSelect={setSelected}
        directory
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
            <span className="block text-sm">{a.village.name}</span>
            {!hasPosition(a) && (
              <span className="block text-sm">Chưa cập nhật vị trí</span>
            )}
          </button>
          {
            selected === a.slug ? 
            <Link
              href={`/artisan/${a.slug}`}
              className="mt-2 inline-block text-sm text-brand"
            >
              {">> Xem trang xưởng gốm"}
            </Link> : null
          }
        </div>
      ))
    ) : (
      <p>Không tìm thấy xưởng phù hợp.</p>
    );
  }
}
