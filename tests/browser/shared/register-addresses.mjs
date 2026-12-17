import assert from "node:assert/strict";
import {
	ROOT,
	knownAs,
	registry,
} from "../../../scripts/shared/testing/roots.mjs";
import { ZOOM_VIEW } from "../cloudsunset/geometry/sunset.mjs";
import { addressIdentity, planAddresses } from "./addresses/plan.mjs";
import { runAddressCases } from "./addresses/run.mjs";
import { measureGeometry } from "./geometry/run.mjs";
import { test, usingBrowser } from "./register-case.mjs";
import { PHONE_BELOW, viewsOf } from "./viewports.mjs";

const deviceTag = (width) => (width < PHONE_BELOW ? "@phone" : "@desktop");
const title = ({ product, address, width, height, action }) =>
	`${product} ${address} ${width}x${height} ${action}`;

const registerObservations = (
	site,
	selected,
	tagline,
	name = selected.map(title).join(" | "),
) => {
	const identities = selected.map(addressIdentity);
	test(
		`${name} ${tagline}`,
		usingBrowser(async () => {
			const result = await runAddressCases([site], identities);
			assert.equal(
				result,
				0,
				`address observations failed for ${identities.join(", ")}`,
			);
		}),
	);
};

const groupByVisit = (observations) => {
	const byVisit = new Map();
	for (const observation of observations) {
		const key = JSON.stringify([
			observation.address,
			observation.width,
			observation.height,
		]);
		if (!byVisit.has(key)) byVisit.set(key, []);
		byVisit.get(key).push(observation);
	}
	return byVisit.values();
};

const windowObservations = {
	cloudballoon: /^BM\.03 D1[2-5] /,
	cloudforest:
		/^(every Forest window keeps|Forest's setup, on both steps|no pressable of Forest is an oval|no Forest control has a dashed border)/,
};
const isWindowObservation = ({ observation }) =>
	windowObservations[observation.product]?.test(observation.action) ?? false;

const groupByDevice = (observations) =>
	Map.groupBy(observations, ({ width }) => deviceTag(width));

const registerAddressGroup = (site, { cases }, select) => {
	for (const entry of cases) {
		if (!select(entry.steps[0])) continue;
		const observations = entry.steps.map(({ observation }) => observation);
		if (entry.skip) {
			test(`${observations.map(title).join(" | ")} ${deviceTag(observations[0].width)}`, () => {
				// biome-ignore lint/suspicious/noSkippedTests: A due documented case stays visible in the report.
				test.skip(true, entry.skip);
			});
			continue;
		}
		if (entry.keepsStepsTogether) {
			registerObservations(
				site,
				observations,
				deviceTag(observations[0].width),
			);
			continue;
		}
		for (const [device, visits] of groupByDevice(observations))
			registerObservations(site, visits, device);
	}
};

export const registerWindowObservations = async (site) => {
	const plan = await planAddresses(site, { root: ROOT });
	for (const group of plan.groups)
		registerAddressGroup(site, group, isWindowObservation);
};

export const registerAddresses = async (site) => {
	const plan = await planAddresses(site, { root: ROOT });
	for (const visit of groupByVisit(
		plan.visits.filter(({ kind }) => kind !== "interface words"),
	))
		registerObservations(site, visit, deviceTag(visit[0].width));
	for (const { views } of plan.wordPlan) {
		for (const { view, visits } of views) {
			registerObservations(
				site,
				visits.map(({ observation }) => observation),
				deviceTag(view.width),
				`interface words at ${visits.length} registered addresses`,
			);
		}
	}
	for (const group of plan.groups)
		registerAddressGroup(site, group, (step) => !isWindowObservation(step));

	const views = viewsOf("360,768,1440");
	if (site === "cloudsunset") views.push(ZOOM_VIEW);
	for (const state of registry(site).states) {
		for (const view of views) {
			const [, width, height] = view;
			test(
				`geometry ${knownAs(state)} ${width}x${height} ${deviceTag(width)}`,
				usingBrowser(async () => {
					const result = await measureGeometry([site], [state], [view]);
					assert.equal(
						result,
						0,
						`geometry exited ${result} for ${knownAs(state)}`,
					);
				}),
			);
		}
	}
};
