// The content is taller than the viewport, so the page has a scrollbar.
export const TALL = `<div id="content" style="height: 5000px">Content</div>`;

// Opens a page with the library in the page or in its frame.
export async function open(target, { css = "", body = TALL, html = "", script = "dist/pagelock.js" } = {}) {
    await target.setContent(`
        <!doctype html>
        <html ${html}>
        <head>
            <meta charset="UTF-8">
            <style>body { margin: 0; } ${css}</style>
        </head>
        <body>${body}</body>
        </html>`.trim());

    await target.addScriptTag({ path: script });
}

// Opens the page in a frame of the page.
export async function openFrame(page, options) {
    await page.setContent(`<!doctype html><iframe style="width: 600px; height: 400px"></iframe>`);

    const frame = page.frames()[1];
    await open(frame, options);
    return frame;
}

// Returns true if the overflow of the body is hidden, which locks a page without its own overflow.
export function isLocked(page) {
    return page.evaluate(() => getComputedStyle(document.body).overflowY === "hidden");
}

// Returns the horizontal edges of the element relative to the viewport.
export function edges(target, selector) {
    return target.evaluate(selector => {
        const { left, right } = document.querySelector(selector).getBoundingClientRect();
        return { left, right };
    }, selector);
}

// Returns the inline style of the root element that compensates for the scrollbar.
export function compensation(target) {
    return target.evaluate(() => {
        const style = document.documentElement.style;
        return {
            paddingLeft: style.paddingLeft,
            paddingRight: style.paddingRight,
            left: style.getPropertyValue("--pagelock-scrollbar-left"),
            right: style.getPropertyValue("--pagelock-scrollbar-right")
        };
    });
}

// Returns the width of the scrollbar of the viewport.
export function scrollbar(target) {
    return target.evaluate(() => innerWidth - document.documentElement.clientWidth);
}
