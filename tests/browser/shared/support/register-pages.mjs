// The registrars of the pages kind: each key state at 360 and 1440 is one test that holds the state's address
// observations (family rules), its geometry, its frame against the prepared reference, and an accessibility scan;
// Cloud Soup's geometry also covers every registered state, in tests of a few states each. The named address cases,
// the interface words and the window observations register here for the pages and elements that own them.
import AxeBuilder from "@axe-core/playwright";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
	ROOT,
	knownAs,
	registry,
} from "../../../../scripts/shared/testing/roots.mjs";
import { ZOOM_VIEW } from "../../cloudsunset/support/zoom-geometry.mjs";
import { addressIdentity, planAddresses } from "./addresses/plan.mjs";
import { reachedState } from "./addresses/registered.mjs";
import { sampledStates } from "./frames/states.mjs";
import { forestStateLabels } from "./addresses/forest-state-labels.mjs";
import { runAddressCases } from "./addresses/run.mjs";
import { measureGeometry } from "./geometry/run.mjs";
import { test, usingBrowser, usingPlaywrightPage } from "./register-case.mjs";
import {
	compareKeyStateFrame,
	hasPreparedReference,
	requirePreparedReference,
} from "./register-comparisons.mjs";
import { MOBILE_DEVICE_BELOW, PHONE_TAG_BELOW, viewsOf } from "./viewports.mjs";

// A sweep test measures this many states; a longer one would come near the hang guard of the configuration.
const STATES_PER_GEOMETRY_TEST = 16;

const REACHED_STATE_WAIT_MS = 30_000;

const KEY_STATE_VIEWS = "360,1440";

const deviceTag = (width) => (width < PHONE_TAG_BELOW ? "@phone" : "@desktop");

const title = ({ product, address, width, height, action }) =>
	`${product} ${address} ${width}x${height} ${action}`;

const registerObservations = ({
	site,
	selected,
	tagline,
	name = selected.map(title).join(" | "),
}) => {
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

// The Balloon and Forest window rules are measured once, for both sites, with the family's window actions.
const windowObservations = {
	cloudballoon:
		/^(question and finish shadows match the solid window offset|the finish action pair retains the family widths and spacing|setup places the actions at the content edges|a notice keeps its single action against its inner right edge)/,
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
			registerObservations({
				site,
				selected: observations,
				tagline: deviceTag(observations[0].width),
			});
			continue;
		}
		for (const [device, visits] of groupByDevice(observations))
			registerObservations({ site, selected: visits, tagline: device });
	}
};

export const registerWindowObservations = async (site) => {
	const plan = await planAddresses(site, { root: ROOT });
	for (const group of plan.groups)
		registerAddressGroup(site, group, isWindowObservation);
};

// The address cases that are visitor journeys register with the journeys, by the name each carries.
export const registerJourneyCases = async (site, names) => {
	const wanted = new Set(names);
	const plan = await planAddresses(site, { root: ROOT });
	for (const group of plan.groups)
		registerAddressGroup(site, group, ({ observation }) =>
			wanted.has(observation.action),
		);
};

const keyStateFile = (site, name) =>
	join(ROOT, "tests/browser", site, "pages", name);

const readStateList = (file) =>
	existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];

// The registered states a site's matrix visits: its key-state list and, for Cloud Soup, the overlay states beside its page sample.
const keyStatesOf = (site) => {
	const wanted = [
		...readStateList(keyStateFile(site, "key-states.json")),
		...readStateList(keyStateFile(site, "key-state-overlays.json")),
	].map(({ page, state = "" }) => page + state);
	const states = registry(site, ROOT).states;
	return wanted.map((address) => {
		const found = states.find(
			(state) => state.page + (state.state || "") === address,
		);
		if (!found) throw new Error(`${site}: ${address} is no registered state`);
		return found;
	});
};

const scanAccessibility = async ({
	page,
	site,
	state,
	view,
	labels,
	attach,
}) => {
	const [, width, height] = view;
	const pageErrors = [];
	page.on("pageerror", (error) => pageErrors.push(error.message));
	await page.setViewportSize({ width, height });
	const response = await page.goto(`/${state.page}${state.state || ""}`, {
		waitUntil: "load",
	});
	assert.ok(response?.ok(), `HTTP status ${response?.status()}`);
	await page.waitForFunction(
		reachedState,
		{
			product: site,
			address: knownAs(state),
			phone: width < MOBILE_DEVICE_BELOW,
			forestLabels: labels,
		},
		{ timeout: REACHED_STATE_WAIT_MS },
	);
	const { violations } = await new AxeBuilder({ page }).analyze();
	await attach("accessibility scan", {
		body: JSON.stringify(violations, null, 2),
		contentType: "application/json",
	});
	assert.deepEqual(pageErrors, [], "the page raised script errors");
};

// A state visit runs the applicable steps even if an earlier step finds a fault.
const registerState = ({
	site,
	state,
	view,
	observations,
	labels,
	keyState,
	compareFrame,
}) => {
	const address = knownAs(state);
	const [, width] = view;
	const work = async ({ page, test: step, attach }) => {
		const failures = [];
		const visit = async (name, action) => {
			try {
				await step(name, action);
			} catch (error) {
				failures.push(`${name}: ${error.message}`);
			}
		};
		if (observations.length)
			await visit("family rules and address observations", async () => {
				const result = await runAddressCases(
					[site],
					observations.map(addressIdentity),
				);
				assert.equal(result, 0, `address observations exited ${result}`);
			});
		await visit("geometry", async () => {
			const result = await measureGeometry([site], [state], [view]);
			assert.equal(result, 0, `geometry exited ${result}`);
		});
		if (compareFrame)
			await visit("frame against the reference", () =>
				compareKeyStateFrame(site, state, String(width)),
			);
		if (keyState)
			await visit("accessibility scan", () =>
				scanAccessibility({ page, site, state, view, labels, attach }),
			);
		assert.deepEqual(failures, [], failures.join("\n"));
	};
	test(
		`${keyState ? "key" : "registered"} state ${address} at ${width} ${deviceTag(width)}`,
		keyState ? usingPlaywrightPage(work) : usingBrowser(work),
	);
};

export const registerKeyStates = async (site) => {
	const plan = await planAddresses(site, { root: ROOT });
	const registryStates = registry(site, ROOT);
	const keys = new Set(keyStatesOf(site).map(knownAs));
	const frames = new Set(
		(site === "cloudsoup"
			? sampledStates(
					registryStates,
					readStateList(keyStateFile(site, "key-states.json")),
				)
			: registryStates.states
		).map(knownAs),
	);
	const labels = site === "cloudforest" ? forestStateLabels(ROOT) : undefined;
	const framesPrepared = hasPreparedReference();
	if (!framesPrepared) requirePreparedReference(test, `${site} key states`);
	const views = viewsOf(KEY_STATE_VIEWS);
	for (const state of registryStates.states) {
		const address = knownAs(state);
		const keyState = keys.has(address);
		for (const view of views) {
			const [, width, height] = view;
			const observations = plan.visits.filter(
				(visit) =>
					visit.kind !== "interface words" &&
					visit.address === address &&
					visit.width === width &&
					visit.height === height,
			);
			registerState({
				site,
				state,
				view,
				observations,
				labels,
				keyState,
				compareFrame: framesPrepared && (keyState || frames.has(address)),
			});
		}
	}
	registerOtherViews(site, plan, views);
	registerGeometrySweep(site, viewsOf("768"));
	if (site === "cloudsunset") registerGeometrySweep(site, [ZOOM_VIEW]);
};

// The narrow Balloon probe and other nonstandard views have their own address observations.
const registerOtherViews = (site, plan, views) => {
	const planned = new Set(
		registry(site, ROOT).states.flatMap((state) =>
			views.map(([, width, height]) =>
				JSON.stringify([knownAs(state), width, height]),
			),
		),
	);
	const remaining = plan.visits.filter(
		(visit) =>
			visit.kind !== "interface words" &&
			!planned.has(JSON.stringify([visit.address, visit.width, visit.height])),
	);
	for (const visits of Map.groupBy(remaining, ({ address, width, height }) =>
		JSON.stringify([address, width, height]),
	).values())
		registerObservations({
			site,
			selected: visits,
			tagline: deviceTag(visits[0].width),
		});
};

// Every registered state of the site at both widths, no frame: a card name that is data can clip on a state that is no key state.
const registerGeometrySweep = (site, views) => {
	const everyState = registry(site, ROOT).states;
	for (const view of views) {
		const [, width, height] = view;
		for (
			let first = 0;
			first < everyState.length;
			first += STATES_PER_GEOMETRY_TEST
		) {
			const chunk = everyState.slice(first, first + STATES_PER_GEOMETRY_TEST);
			test(
				`geometry of ${site} states ${first + 1} to ${first + chunk.length} at ${width}x${height} ${deviceTag(width)}`,
				usingBrowser(async () => {
					const result = await measureGeometry([site], chunk, [view]);
					assert.equal(result, 0, `geometry exited ${result}`);
				}),
			);
		}
	}
};

// The interface words of every registered state, once per width (the pseudo-locale reads every state's words).
export const registerInterfaceWords = async (site) => {
	const plan = await planAddresses(site, { root: ROOT });
	for (const { views } of plan.wordPlan) {
		for (const { view, visits } of views) {
			registerObservations({
				site,
				selected: visits.map(({ observation }) => observation),
				tagline: deviceTag(view.width),
				name: `interface words at ${visits.length} registered addresses`,
			});
		}
	}
};

// The named address cases that no journey, window or key state owns.
export const registerAddressCases = async (site, journeyCases = []) => {
	const owned = new Set(journeyCases);
	const plan = await planAddresses(site, { root: ROOT });
	for (const group of plan.groups)
		registerAddressGroup(
			site,
			group,
			(step) =>
				!(isWindowObservation(step) || owned.has(step.observation.action)),
		);
};
