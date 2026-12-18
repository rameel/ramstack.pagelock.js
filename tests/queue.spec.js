import { test, expect } from "@playwright/test";
import { isLocked, open } from "./helpers.js";

test.beforeEach(async ({ page }) => {
    await open(page);
});

test("should prevent the page from scrolling until the lock is released", async ({ page }) => {
    const scroll = () => page.evaluate(() => scrollY);

    await page.mouse.move(100, 100);
    await page.evaluate(() => { window.release = pagelock(); });
    await page.mouse.wheel(0, 200);
    await page.waitForTimeout(200);
    expect(await scroll()).toBe(0);

    await page.evaluate(() => release());
    await page.mouse.wheel(0, 200);
    await expect.poll(scroll).toBeGreaterThan(0);
});

test("should keep the scroll position", async ({ page }) => {
    const positions = await page.evaluate(() => {
        scrollTo(0, 1000);
        const release = pagelock();
        const locked = scrollY;
        release();
        return [locked, scrollY];
    });

    expect(positions).toEqual([1000, 1000]);
});

for (const order of [[0, 1, 2], [2, 1, 0], [1, 2, 0]]) {
    test(`should stay locked until all locks are released in the order ${order}`, async ({ page }) => {
        await page.evaluate(() => { window.locks = [pagelock(), pagelock(), pagelock()]; });

        for (const index of order) {
            expect(await isLocked(page)).toBe(true);
            await page.evaluate(index => locks[index](), index);
        }

        expect(await isLocked(page)).toBe(false);
    });
}

test("should release only its own lock when the function is called again", async ({ page }) => {
    await page.evaluate(() => {
        window.first = pagelock();
        window.second = pagelock();
        first();
        first();
    });
    expect(await isLocked(page)).toBe(true);

    await page.evaluate(() => second());
    expect(await isLocked(page)).toBe(false);
});

test("should release the most recent lock with pageunlock", async ({ page }) => {
    await page.evaluate(() => {
        window.first = pagelock();
        window.second = pagelock();
        pageunlock();
        // Its lock is already released, so the first one must stay.
        second();
    });
    expect(await isLocked(page)).toBe(true);

    await page.evaluate(() => first());
    expect(await isLocked(page)).toBe(false);
});

test("should release all locks with pageunlock(true)", async ({ page }) => {
    await page.evaluate(() => {
        window.old = pagelock();
        pagelock();
        pagelock();
        pageunlock(true);
    });
    expect(await isLocked(page)).toBe(false);

    // A function of a dropped lock must not release a new one.
    await page.evaluate(() => {
        pagelock();
        old();
    });
    expect(await isLocked(page)).toBe(true);
});

test("should ignore pageunlock when there are no locks", async ({ page }) => {
    await page.evaluate(() => {
        pageunlock();
        pageunlock(true);
        window.release = pagelock();
    });
    expect(await isLocked(page)).toBe(true);

    await page.evaluate(() => release());
    expect(await isLocked(page)).toBe(false);
});

test("should share the queue between copies of the library", async ({ page }) => {
    await page.evaluate(() => { window.copy = { pagelock, pageunlock }; });
    await page.addScriptTag({ path: "dist/pagelock.min.js" });
    expect(await page.evaluate(() => copy.pagelock !== pagelock)).toBe(true);

    await page.evaluate(() => {
        window.first = copy.pagelock();
        window.second = pagelock();
        first();
    });
    expect(await isLocked(page)).toBe(true);

    // The page was locked by the other copy.
    await page.evaluate(() => second());
    expect(await isLocked(page)).toBe(false);

    await page.evaluate(() => {
        pagelock();
        copy.pageunlock(true);
    });
    expect(await isLocked(page)).toBe(false);
});
