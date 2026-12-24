import { expect, test } from "@playwright/test";
import { judgeMeasure } from "../support/geometry/judge.mjs";
import { measurePage } from "../support/geometry/measure.mjs";
import { viewsOf } from "../support/viewports.mjs";

const views = viewsOf("360,768,1440").map(([, width, height]) => ({
	width,
	height,
}));

const wider = /^data-field "[^"]+" \([^)]+\): wider than its box/;

const plants = {
	sideways: /^sideways scroll: the page is 908 px wide/,
	"cut-away": /^data-field "[^"]+" \([^)]+\): cut by div\.card/,
	collapsed:
		/^data-field "[^"]+" \([^)]+\): taller than its box: its content is \d+ px in a box of 0 px/,
	"cut-by-child":
		/^data-field "[^"]+" \(span\.clip "[^"]*" inside p "[^"]*"\): wider than its box: its content is \d+ px in a box of 50 px/,
	"cut-width": wider,
	"cut-height": /^data-field "[^"]+" \([^)]+\): taller than its box/,
	spill: wider,
	"cut-by-ancestor": /^data-field "[^"]+" \([^)]+\): cut by div\.frame/,
	clean: null,
	lookalikes: null,
};

for (const viewport of views) {
	const { width } = viewport;
	const device = width === views[0].width ? "@phone" : "@desktop";
	for (const [fixture, finding] of Object.entries(plants)) {
		test(`geometry plant ${fixture} at ${width} ${device}`, async ({
			page,
		}) => {
			const url = new URL(
				`../../../fixtures/shared/${fixture}.html`,
				import.meta.url,
			);
			await page.setViewportSize(viewport);
			await page.goto(url.href);
			const measure = await page.evaluate(measurePage);
			const { findings } = judgeMeasure({ width, measure });
			if (finding && (fixture !== "sideways" || width !== views.at(-1).width)) {
				expect(findings).toHaveLength(1);
				expect(findings[0]).toMatch(finding);
			} else expect(findings).toEqual([]);
		});
	}
}
