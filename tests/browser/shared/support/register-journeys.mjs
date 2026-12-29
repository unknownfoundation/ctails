// The registrar of the journeys kind: each entry of tests/browser/<kind>/<site>/<list>.json is a visitor's steps on a page
// and the outcome it declares, run at 360 and 1440. An entry that names an address case ("case") registers that case, whose
// own assertions are the outcome. A journey declares at least one outcome check; script errors on the page fail it.
import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "../../../../scripts/shared/testing/roots.mjs";
import { browser } from "./browser-session.mjs";
import { test, usingBrowser } from "./register-case.mjs";
import { registerJourneyCases } from "./register-pages.mjs";
import { readSceneList } from "./scene-list.mjs";
import { PHONE_TAG_BELOW, viewsOf } from "./viewports.mjs";

const SESSION_PORT = 9270;

const OPEN_WAIT_MS = 700;

const STEP_PAUSE_MS = 300;

const deviceTag = (width) => (width < PHONE_TAG_BELOW ? "@phone" : "@desktop");

// The names of the address cases a site's journeys list holds, so the pages kind leaves them to the journeys.
export const journeyCaseNames = (site, kind = "journeys") =>
	readSceneList(site, kind)
		.filter((entry) => entry.case)
		.map((entry) => entry.case);

const runLeg = async ({ tab, leg, view, options: { sound } }) => {
	const [, width, height] = view;
	const url = pathToFileURL(join(ROOT, "dist", leg.page)).href + leg.state;
	assert.ok(
		await tab.load(url, { width, height, wait: OPEN_WAIT_MS }),
		`${leg.page}${leg.state} did not load`,
	);
	for (const step of [...leg.steps, ...leg.outcome]) {
		if (Object.hasOwn(step, "heard")) {
			assert.ok(sound, "a heard step needs a journey that records sound");
			const lines = await tab.heard();
			assert.ok(
				step.heard === 0 ? lines.length === 0 : lines.length >= step.heard,
				`${step.instruction}: ${lines.length} line(s) of sound`,
			);
		} else if (step.tabThrough) {
			const elements = `document.querySelectorAll(${JSON.stringify(step.tabThrough)})`;
			const count = await tab.js(`${elements}.length`);
			assert.ok(count > 0, step.instruction);
			for (let index = 0; index < count; index += 1) {
				await tab.key("Tab");
				assert.ok(
					await tab.js(`document.activeElement === ${elements}[${index}]`),
					`${step.instruction}: focus missed element ${index + 1} of ${count}`,
				);
			}
		} else await tab.act(step, STEP_PAUSE_MS);
	}
};

const legsOf = (entry) =>
	[entry, ...(entry.also ?? [])].map((leg) => ({
		page: leg.page,
		state: leg.state,
		steps: leg.steps ?? entry.steps ?? [],
		outcome: leg.outcome ?? [],
	}));

const registerJourney = (site, entry, label) => {
	const legs = legsOf(entry);
	assert.ok(
		legs.every(
			(leg) =>
				leg.outcome.length > 0 ||
				leg.steps.some((step) => step.expect || step.call),
		),
		`${site} journey "${entry.name}" declares no outcome`,
	);
	for (const view of viewsOf("360,1440")) {
		const [, width] = view;
		test(
			`${label} ${entry.name} at ${width} ${deviceTag(width)}`,
			usingBrowser(async () => {
				const tab = await browser(SESSION_PORT, {
					steady: true,
					score: entry.sound === true,
				});
				const context = tab.page.context();
				const outgoing = [];
				await context.route("**/*", async (route) => {
					const request = route.request();
					const protocol = new URL(request.url()).protocol;
					if (["file:", "data:", "blob:", "about:"].includes(protocol)) {
						await route.continue();
						return;
					}
					outgoing.push(request.url());
					await route.abort();
				});
				try {
					for (const leg of legs)
						await runLeg({
							tab,
							leg,
							view,
							options: { sound: entry.sound === true },
						});
					assert.deepEqual(tab.errors(), [], "the page raised script errors");
					assert.deepEqual(
						outgoing,
						[],
						"the journey requested something outside its local documents",
					);
					assert.deepEqual(
						await context.cookies(),
						[],
						"the journey set a cookie",
					);
				} finally {
					await tab.close();
				}
			}),
		);
	}
};

// The list `journeys` (the visitor journeys) or `page-facts` (checks of one page that no journey holds), each with its outcome.
export const registerJourneys = async (site, kind = "journeys") => {
	for (const entry of readSceneList(site, kind)) {
		if (entry.case) await registerJourneyCases(site, [entry.case]);
		else
			registerJourney(
				site,
				entry,
				kind === "journeys" ? "journey" : "page fact",
			);
	}
};
