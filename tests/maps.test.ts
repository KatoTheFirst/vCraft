import test from "node:test";
import assert from "node:assert/strict";
import {
  directionsUrl,
  distanceKm,
  filterArtisans,
  formatDistance,
  hasPosition,
  type MapArtisan,
} from "../src/components/maps/types";
const at = (latitude: unknown, longitude: unknown) =>
  ({
    id: "a",
    slug: "a",
    name: "A",
    village: { name: "V" },
    latitude,
    longitude,
  }) as MapArtisan;
test("only finite coordinates inside the globe get a pin", () => {
  assert.ok(hasPosition(at(20.978, 105.913)));
  assert.ok(hasPosition(at(-90, 180)));
  assert.ok(hasPosition(at(0, 0)));
  for (const bad of [
    [null, 105],
    [20, null],
    [NaN, 105],
    [20, Infinity],
    [-Infinity, 0],
    [90.0001, 0],
    [0, -180.5],
    [91, 181],
  ])
    assert.equal(hasPosition(at(bad[0], bad[1])), false, bad.join());
});
test("directions link is a fixed Google Maps URL with only api and destination", () => {
  const url = new URL(directionsUrl({ latitude: 20.978, longitude: 105.913 }));
  assert.equal(url.origin + url.pathname, "https://www.google.com/maps/dir/");
  assert.deepEqual([...url.searchParams.keys()].sort(), ["api", "destination"]);
  assert.equal(url.searchParams.get("api"), "1");
  assert.equal(url.searchParams.get("destination"), "20.978,105.913");
  assert.equal(
    directionsUrl({ latitude: -33.5, longitude: 0 }),
    "https://www.google.com/maps/dir/?api=1&destination=-33.5%2C0",
  );
  // Even a value that slipped past validation cannot add a parameter or a
  // scheme: the whole destination is one encoded query value.
  const odd = new URL(
    directionsUrl({
      latitude: "1&api=2#javascript:alert(1)" as never,
      longitude: 2,
    }),
  );
  assert.equal(odd.protocol, "https:");
  assert.equal(odd.hostname, "www.google.com");
  assert.deepEqual([...odd.searchParams.keys()].sort(), ["api", "destination"]);
  assert.equal(odd.searchParams.get("api"), "1");
  assert.equal(odd.hash, "");
});

test("distance is the great-circle distance", () => {
  const hanoi = { latitude: 21.0285, longitude: 105.8542 };
  const hcm = { latitude: 10.8231, longitude: 106.6297 };
  assert.ok(Math.abs(distanceKm(hanoi, hcm) - 1137) < 5);
  assert.equal(distanceKm(hanoi, hanoi), 0);
  assert.equal(formatDistance(0.45), "450 m");
  assert.equal(formatDistance(12.34), "12,3 km");
});
test("map filters combine, and a start point sorts nearest first", () => {
  const shop = (id: string, extra: Partial<MapArtisan>) => ({
    ...at(21, 105.9),
    id,
    slug: id,
    name: id,
    ...extra,
  });
  const all = [
    shop("xa", { latitude: 22, isOpen: true, categories: ["Trà cụ"] }),
    shop("khong-toa-do", { latitude: null, isOpen: true, categories: [] }),
    shop("gan", { isOpen: false, categories: ["Trà cụ", "Bình hoa"] }),
  ];
  const ids = (f: Parameters<typeof filterArtisans>[1]) =>
    filterArtisans(all, f).map((a) => a.id);
  assert.deepEqual(ids({}), ["xa", "khong-toa-do", "gan"]);
  assert.deepEqual(ids({ openOnly: true }), ["xa", "khong-toa-do"]);
  assert.deepEqual(ids({ category: "Trà cụ" }), ["xa", "gan"]);
  assert.deepEqual(ids({ category: "Trà cụ", openOnly: true }), ["xa"]);
  assert.deepEqual(ids({ origin: { latitude: 21, longitude: 105.9 } }), [
    "gan",
    "xa",
    "khong-toa-do",
  ]);
});
test("a picked start point is added to the directions link", () => {
  const url = new URL(
    directionsUrl(
      { latitude: 20.9, longitude: 105.9 },
      { latitude: 21, longitude: 105 },
    ),
  );
  assert.equal(url.searchParams.get("origin"), "21,105");
});
