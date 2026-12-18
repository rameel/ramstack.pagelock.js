import { test, expect } from "@playwright/test";
import { compensation, edges, open, openFrame, scrollbar } from "./helpers.js";

const NONE = { paddingLeft: "", paddingRight: "", left: "", right: "" };

const lock = target => target.evaluate(() => { window.release = pagelock(); });
const release = target => target.evaluate(() => window.release());

test.describe("with a scrollbar", () => {
    test.skip(({ browserName }) => browserName !== "chromium", "The scrollbars are shown only in Chromium");

    for (const [name, css] of [
        ["the default scrollbar", ""],
        ["a thin scrollbar", "html { scrollbar-width: thin; }"],
        ["a padding", "html { padding: 0 20px; }"],
        ["a padding in percent", "html { padding-right: 5%; }"],
        ["a centered root element", "html { max-width: 600px; margin: 0 auto; }"],
        ["the overflow on the root element", "html { overflow-y: scroll; }"]
    ]) {
        test(`should keep the content in place with ${name}`, async ({ page }) => {
            await open(page, { css });
            const before = await edges(page, "#content");
            expect(await scrollbar(page)).toBeGreaterThan(0);

            await lock(page);
            expect(await scrollbar(page)).toBe(0);
            const locked = await edges(page, "#content");
            expect(locked.left).toBeCloseTo(before.left, 1);
            expect(locked.right).toBeCloseTo(before.right, 1);

            await release(page);
            expect(await edges(page, "#content")).toEqual(before);
            expect(await compensation(page)).toEqual(NONE);
        });
    }

    test("should add the width of the scrollbar to the right padding", async ({ page }) => {
        await open(page, { css: "html { padding-right: 20px; }" });
        const width = await scrollbar(page);

        await lock(page);

        expect(await compensation(page)).toEqual({
            ...NONE,
            paddingRight: `${width + 20}px`,
            right: `${width}px`
        });
    });

    test("should add the width of the scrollbar once for several locks", async ({ page }) => {
        await open(page);
        const width = await scrollbar(page);

        await lock(page);
        await lock(page);

        expect(await compensation(page)).toEqual({ ...NONE, paddingRight: `${width}px`, right: `${width}px` });
    });

    for (const [name, css] of [
        ["the default layout", ""],
        ["a centered root element", "html { max-width: 300px; margin: 0 auto; }"]
    ]) {
        test(`should add the width to the left padding when the scrollbar is on the left with ${name}`, async ({ page }) => {
            // Chromium puts the scrollbar on the left in a frame with a right-to-left page.
            const frame = await openFrame(page, { html: `dir="rtl"`, css });
            const width = await scrollbar(frame);
            const before = await edges(frame, "#content");
            expect(width).toBeGreaterThan(0);

            await lock(frame);
            expect(await compensation(frame)).toEqual({ ...NONE, paddingLeft: `${width}px`, left: `${width}px` });

            const locked = await edges(frame, "#content");
            expect(locked.left).toBeCloseTo(before.left, 1);
            expect(locked.right).toBeCloseTo(before.right, 1);
        });
    }

    for (const [edge, dir, x] of [["right", "ltr", 3000], ["left", "rtl", -3000]]) {
        test(`should tell the side of the scrollbar when the page is scrolled to the ${edge} edge`, async ({ page }) => {
            await open(page, { html: `dir="${dir}"`, body: `<div style="width: 3000px; height: 5000px"></div>` });
            const width = await scrollbar(page);

            // Without the scrollbar, the viewport is wider, so the page can't stay scrolled that far.
            const before = await page.evaluate(x => { scrollTo(x, 0); return scrollX; }, x);
            await lock(page);
            expect(Math.abs(await page.evaluate(() => scrollX))).toBeLessThan(Math.abs(before));

            expect(await compensation(page)).toEqual({ ...NONE, paddingRight: `${width}px`, right: `${width}px` });
        });
    }

    test("should keep a fixed element in place with the custom property", async ({ page }) => {
        await open(page, {
            css: "#button { position: fixed; right: calc(16px + var(--pagelock-scrollbar-right, 0px)); }",
            body: `<button id="button">Button</button><div style="height: 5000px"></div>`
        });
        const before = await edges(page, "#button");

        await lock(page);
        expect(await edges(page, "#button")).toEqual(before);
    });

    test("should restore the inline padding", async ({ page }) => {
        await open(page);

        const padding = await page.evaluate(() => {
            const style = document.documentElement.style;
            style.setProperty("padding-right", "5%", "important");
            pagelock()();
            return [style.getPropertyValue("padding-right"), style.getPropertyPriority("padding-right")];
        });

        expect(padding).toEqual(["5%", "important"]);
    });

    test("should add nothing when the page keeps the space of the scrollbar", async ({ page }) => {
        await open(page, { css: "html { scrollbar-gutter: stable; }" });
        const before = await edges(page, "#content");

        await lock(page);

        expect(await compensation(page)).toEqual(NONE);
        expect(await edges(page, "#content")).toEqual(before);
    });
});

test("should add nothing when the page has no scrollbar", async ({ page }) => {
    await open(page, { body: "Content" });
    expect(await scrollbar(page)).toBe(0);

    await lock(page);

    expect(await compensation(page)).toEqual(NONE);
});
