import test from "node:test";
import assert from "node:assert/strict";
import {
  directionsUrl,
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
