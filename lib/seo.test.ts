import assert from "node:assert/strict";
import test from "node:test";
import { breadcrumbJsonLd } from "./breadcrumb.ts";

test("builds a Home to Matches to match BreadcrumbList", () => {
  const breadcrumb = breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Matches", path: "/matches" },
    { name: "Alex Eala vs Claire Liu", path: "/matches/claire-liu" },
  ]);

  assert.equal(breadcrumb["@type"], "BreadcrumbList");
  assert.equal(breadcrumb.itemListElement.length, 3);
  assert.equal(breadcrumb.itemListElement[0]?.name, "Home");
  assert.equal(breadcrumb.itemListElement[1]?.item, "https://didalexwin.com/matches");
  assert.equal(breadcrumb.itemListElement[2]?.position, 3);
  assert.match(String(breadcrumb.itemListElement[2]?.item), /\/matches\/claire-liu$/);
});
