import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { asbClassic2027Metadata } from "./asb-classic-2027.ts";
import { breadcrumbJsonLd } from "./breadcrumb.ts";
import { ASB_CLASSIC_2027_SHARE_IMAGE, SHARE_IMAGE } from "./site.ts";

function jpegSize(buffer: Buffer) {
  assert.equal(buffer[0], 0xff);
  assert.equal(buffer[1], 0xd8);
  let offset = 2;
  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buffer[offset + 1];
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return {
        height: buffer.readUInt16BE(offset + 5),
        width: buffer.readUInt16BE(offset + 7),
      };
    }
    if (marker === 0xd8 || marker === 0xd9) {
      offset += 2;
      continue;
    }
    offset += 2 + buffer.readUInt16BE(offset + 2);
  }
  throw new Error("JPEG dimensions not found");
}

function collectPageFiles(dir: string, files: string[] = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) collectPageFiles(path, files);
    else if (entry.name === "page.tsx" || entry.name === "layout.tsx") files.push(path);
  }
  return files;
}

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

test("keeps the site-wide share card as the default Open Graph image", () => {
  assert.equal(SHARE_IMAGE.url, "/og-share.jpg");
  assert.equal(SHARE_IMAGE.width, 1200);
  assert.equal(SHARE_IMAGE.height, 630);
  assert.match(SHARE_IMAGE.alt, /Did Alex Win/);

  const seoSource = readFileSync(join(process.cwd(), "lib/seo.ts"), "utf8");
  assert.match(seoSource, /shareImage = SHARE_IMAGE/);
  assert.match(seoSource, /images: \[shareImage\]/);
  assert.match(seoSource, /card: "summary_large_image"/);
  assert.match(seoSource, /images: \[shareImage\.url\]/);
});

test("ships the 1200x630 ASB Classic share image without replacing the default card", () => {
  const asbPath = join(process.cwd(), "public/og-asb-classic-2027.jpg");
  const defaultPath = join(process.cwd(), "public/og-share.jpg");

  assert.equal(existsSync(asbPath), true);
  assert.equal(existsSync(defaultPath), true);
  assert.deepEqual(jpegSize(readFileSync(asbPath)), { width: 1200, height: 630 });
  assert.deepEqual(jpegSize(readFileSync(defaultPath)), { width: 1200, height: 630 });
  assert.equal(readFileSync(asbPath).equals(readFileSync(defaultPath)), false);
});

test("defines 1200x630 Open Graph and Twitter metadata for the ASB Classic share image", () => {
  const meta = asbClassic2027Metadata();

  assert.equal(meta.path, "/tournaments/asb-classic-2027");
  assert.equal(ASB_CLASSIC_2027_SHARE_IMAGE.url, "/og-asb-classic-2027.jpg");
  assert.equal(ASB_CLASSIC_2027_SHARE_IMAGE.width, 1200);
  assert.equal(ASB_CLASSIC_2027_SHARE_IMAGE.height, 630);
  assert.match(ASB_CLASSIC_2027_SHARE_IMAGE.alt, /ASB Classic/);
  assert.notEqual(ASB_CLASSIC_2027_SHARE_IMAGE.url, SHARE_IMAGE.url);
});

test("wires /tournaments/asb-classic-2027 metadata to the tournament share image", () => {
  const pageSource = readFileSync(
    join(process.cwd(), "app/tournaments/asb-classic-2027/page.tsx"),
    "utf8"
  );

  assert.match(pageSource, /shareImage:\s*ASB_CLASSIC_2027_SHARE_IMAGE/);
  assert.match(pageSource, /pageMetadata\(/);
});

test("leaves every other page on the site-wide default share card", () => {
  const appDir = join(process.cwd(), "app");
  const asbPage = join(appDir, "tournaments/asb-classic-2027/page.tsx");

  for (const file of collectPageFiles(appDir)) {
    const source = readFileSync(file, "utf8");
    if (file === asbPage) {
      assert.match(source, /ASB_CLASSIC_2027_SHARE_IMAGE/);
      continue;
    }
    assert.equal(source.includes("og-asb-classic-2027"), false, file);
    assert.equal(source.includes("ASB_CLASSIC_2027_SHARE_IMAGE"), false, file);
  }

  const layoutSource = readFileSync(join(appDir, "layout.tsx"), "utf8");
  const homeSource = readFileSync(join(appDir, "page.tsx"), "utf8");
  assert.match(layoutSource, /images: \[SHARE_IMAGE\]/);
  assert.match(layoutSource, /images: \[SHARE_IMAGE\.url\]/);
  assert.match(homeSource, /images: \[SHARE_IMAGE\]/);
  assert.match(homeSource, /images: \[SHARE_IMAGE\.url\]/);
});
