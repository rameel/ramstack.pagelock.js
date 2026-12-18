import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { isLocked, open } from "./helpers.js";

for (const script of ["dist/pagelock.js", "dist/pagelock.min.js"]) {
    test(`should define the global functions in ${script}`, async ({ page }) => {
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));

        await open(page, { script });
        expect(errors).toEqual([]);
        expect(await page.evaluate(() => String(window))).toBe("[object Window]");

        await page.evaluate(() => { pagelock(); });
        expect(await isLocked(page)).toBe(true);

        await page.evaluate(() => pageunlock());
        expect(await isLocked(page)).toBe(false);
    });
}

for (const script of ["dist/pagelock.esm.js", "dist/pagelock.esm.min.js"]) {
    test(`should export the functions from ${script}`, async ({ page }) => {
        await open(page);
        // A module can't be loaded from a file, so its text is passed as a URL.
        const url = `data:text/javascript,${encodeURIComponent(await readFile(script, "utf8"))}`;

        await page.evaluate(async url => {
            window.module = await import(url);
            module.pagelock();
        }, url);
        expect(await isLocked(page)).toBe(true);

        await page.evaluate(() => module.pageunlock());
        expect(await isLocked(page)).toBe(false);
    });

    test(`should import ${script} without a document`, async () => {
        const module = await import(`../${script}`);
        expect(Object.keys(module).sort()).toEqual(["pagelock", "pageunlock"]);
    });
}
