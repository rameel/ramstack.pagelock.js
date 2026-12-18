import { test, expect } from "@playwright/test";
import { open } from "./helpers.js";

// Returns the inline overflow of the root element and the body while the page is locked.
function overflow(page) {
    return page.evaluate(() => {
        const release = pagelock();
        const result = [document.documentElement.style.overflow, document.body.style.overflow];
        release();
        return result;
    });
}

test("should hide the overflow of the body", async ({ page }) => {
    await open(page);
    expect(await overflow(page)).toEqual(["", "hidden"]);
});

for (const css of ["overflow-y: scroll", "overflow-x: hidden", "overflow: auto"]) {
    test(`should hide the overflow of the root element when it has "${css}"`, async ({ page }) => {
        await open(page, { css: `html { ${css}; }` });
        expect(await overflow(page)).toEqual(["hidden", ""]);
    });
}

test("should keep the scroll position of a page whose body has its own overflow", async ({ page }) => {
    await open(page, { css: "html, body { height: 100%; } body { overflow-x: hidden; }" });

    const positions = await page.evaluate(() => {
        scrollTo(0, 1000);
        const release = pagelock();
        const locked = scrollY;
        release();
        return [locked, scrollY];
    });

    expect(positions).toEqual([1000, 1000]);
});

for (const style of [
    "overflow: auto",
    "overflow-y: scroll",
    "overflow-x: clip; overflow-y: visible !important",
    "color: red; overflow: hidden scroll !important"
]) {
    test(`should restore the inline style "${style}"`, async ({ page }) => {
        await open(page);

        const { before, locked, after } = await page.evaluate(style => {
            const body = document.body;
            const read = () => ["overflow-x", "overflow-y", "color"]
                .map(name => `${body.style.getPropertyValue(name)} ${body.style.getPropertyPriority(name)}`);

            body.style.cssText = style;
            const before = read();
            const release = pagelock();
            const locked = body.style.overflow;
            release();
            return { before, locked, after: read() };
        }, style);

        expect(locked).toBe("hidden");
        expect(after).toEqual(before);
    });
}

test("should leave no inline styles after the release", async ({ page }) => {
    await open(page);

    const styles = await page.evaluate(() => {
        pagelock()();
        return [document.documentElement.style.cssText, document.body.style.cssText];
    });

    expect(styles).toEqual(["", ""]);
});

test("should keep the styles that were set while the page was locked", async ({ page }) => {
    await open(page);

    const style = await page.evaluate(() => {
        const release = pagelock();
        document.body.style.color = "red";
        release();
        return document.body.style.cssText;
    });

    expect(style).toBe("color: red;");
});
