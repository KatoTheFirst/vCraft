// A29: the position is read from a pasted Google Maps link in the browser.
import test from "node:test";
import assert from "node:assert/strict";
import { inArea, placeUrl, readMapsLink } from "../src/shared/lib/bat-trang";
const at = (latitude: number, longitude: number) => ({ latitude, longitude });
test("full Google Maps links give the pin, not the centre of the view", () => {
  for (const [link, expected] of [
    [
      "https://www.google.com/maps/place/Bat+Trang/@20.97,105.91,17z/data=!4m6!3m5!1s0x3135:0x1!8m2!3d20.9756!4d105.9132!16s",
      at(20.9756, 105.9132),
    ],
    [
      "https://www.google.com/maps/@20.9756,105.9132,15z",
      at(20.9756, 105.9132),
    ],
    ["https://maps.google.com/?q=20.9756,105.9132", at(20.9756, 105.9132)],
    [
      "https://www.google.com/maps/search/?api=1&query=20.9756%2C105.9132",
      at(20.9756, 105.9132),
    ],
    [
      "https://www.google.com.vn/maps/search/20.9756,+105.9132?entry=tts",
      at(20.9756, 105.9132),
    ],
    ["www.google.com/maps/@20.9756,105.9132,15z", at(20.9756, 105.9132)],
    ["20.9756, 105.9132", at(20.9756, 105.9132)],
  ] as const)
    assert.deepEqual(readMapsLink(link), expected, link);
});
test("short links and anything else are not guessed", () => {
  assert.equal(readMapsLink("https://maps.app.goo.gl/AbC123"), "short");
  assert.equal(readMapsLink("goo.gl/maps/AbC123"), "short");
  for (const bad of [
    "",
    "Bát Tràng",
    "javascript:alert(1)",
    "https://evil.test/maps/@20.9756,105.9132,15z",
    "https://google.com.evil.test/maps/@20.9756,105.9132,15z",
    "https://www.google.com/maps/place/Bat+Trang",
    "https://www.google.com/maps/@95,205,15z",
    "https://www.google.com/maps/%E0%A4%A",
  ])
    assert.equal(readMapsLink(bad), null, bad);
});
test("only places around the village are accepted", () => {
  assert.ok(inArea(at(20.9765, 105.9135)));
  assert.ok(!inArea(at(105.9135, 20.9765)), "swapped");
  assert.ok(!inArea(at(21.0285, 105.8542)), "Hoàn Kiếm");
  assert.ok(!inArea(at(NaN, 105.9135)));
  assert.equal(
    placeUrl(at(20.9765, 105.9135)),
    "https://www.google.com/maps/search/?api=1&query=20.9765%2C105.9135",
  );
});
