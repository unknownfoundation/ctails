// Measure each registered address at the suite's phone and desktop views.
import { wholeBalloonControl } from "../../../cloudballoon/support/quiz-actions.mjs";
import { balloonAddressFindings } from "../../../cloudballoon/support/balloon-address-findings.mjs";
import { checkBalloonQuestion } from "../../../cloudballoon/support/balloon-question-measurements.mjs";
import { viewsOf } from "../browser-session.mjs";
import { setAddressViewport } from "../addresses/page.mjs";
import { reachedState } from "../addresses/registered.mjs";
import { forestStateLabels } from "../addresses/forest-state-labels.mjs";
import { forestBoardObservations } from "../../../cloudforest/support/board-observations.mjs";
import { pageKeyCases } from "../addresses/page-keys.mjs";
import {
	checkSunsetAddress,
	checkSunsetWithoutScripts,
} from "../../../cloudsunset/support/register-reading.mjs";
import { measureVisibility } from "./measure.mjs";
import { formatFindingKind, groupFindingKinds } from "./kinds.mjs";
import { findVisibilityFindings, formatVisibilityFinding } from "./rules.mjs";

const checkPageOpenUrl = async ({
	page,
	url,
	product,
	address,
	view,
	labels,
	balloonProbe,
	tab,
}) => {
	await page.open(url);
	await page.until(
		reachedState,
		"The page did not reach its registered state",
		product,
		address.address,
		view.mobile,
		labels,
	);
	if (
		!(
			balloonProbe ||
			(product === "cloudforest" &&
				new URL(url).searchParams.get("state") === "deck-shuffled")
		)
	)
		await tab.settle();
};

const checkFindingPageReadBalloonAddressFindingsUrl = async ({
	page,
	url,
	outcomes,
	label,
}) => {
	for (const finding of await page.read(
		balloonAddressFindings,
		url,
		wholeBalloonControl,
		checkBalloonQuestion,
	)) {
		outcomes.push({
			failure: `${label} Balloon address check — ${finding}`,
		});
	}
};

const checkCheck = ({ balloonProbe, outcomes, label, error }) => {
	const check = balloonProbe
		? "Balloon address check"
		: "registered address check";
	outcomes.push({ failure: `${label} ${check} — ${error.message}` });
};

const checkSunsetWithoutScriptsScriptsOffPageTabView = async ({
	scriptsOff,
	page,
	tab,
	view,
	onObservation,
	outcomes,
}) => {
	await checkScriptsOffTryCheckSunsetWithoutScriptsPageTab({
		scriptsOff,
		page,
		tab,
		view,
		onObservation,
		outcomes,
	});
};

const prepareChecked = ({ address, view, stepState }) => {
	stepState.checked++;
	const { product, url } = address;
	const label = `${product} ${address.address} ${view.width}x${view.height}`;
	const where = {
		product,
		address: address.address,
		width: view.width,
		height: view.height,
	};
	return { product, url, label, where };
};

const checkContext = async ({
	observations,
	records,
	product,
	address,
	outcomes,
	where,
	onObservation,
	page,
	view,
	forestBoardCounts,
	label,
	listAll,
	stepState,
}) => {
	const context = {
		...visibilityContext(
			observations,
			records.get(product),
			address.productUrl,
		),
		product,
	};
	const findings = findVisibilityFindings(observations, context);
	stepState.measured++;
	for (const finding of findings)
		outcomes.push({ entry: { context: where, finding } });
	onObservation?.({ ...where, action: "registered view" });
	if (product === "cloudforest") {
		for (const { id, holds, measured: sample } of await forestBoardObservations(
			page,
			address.address,
			view.width,
		)) {
			forestBoardCounts.set(id, (forestBoardCounts.get(id) ?? 0) + 1);
			if (!holds)
				outcomes.push({
					failure: `${label} Forest board — ${id} — ${JSON.stringify(sample)}`,
				});
			else if (listAll)
				process.stdout.write(
					`${
						label +
						" Forest board passed " +
						id +
						" — " +
						JSON.stringify(sample)
					}\n`,
				);
		}
	}
};

const checkProductCloudsunsetCheckSunsetAddressPageTab = async ({
	product,
	page,
	tab,
	address,
	view,
	onObservation,
	where,
	url,
}) => {
	if (product === "cloudsunset") {
		await checkSunsetAddress({
			page,
			tab,
			address: address.address,
			view,
		});
		onObservation?.({ ...where, action: "Sunset address check" });
	}
	// Sunset's About check closes its window itself, so reopen before exercising the other key.
	if (
		product === "cloudsunset" &&
		new URL(url).searchParams.get("dialog") === "about"
	)
		await page.open(url);
	for (const { name, run } of pageKeyCases(address)) {
		await run(page, view);
		page.clean();
		onObservation?.({ ...where, action: name });
	}
};

const checkScriptsOffTryCheckSunsetWithoutScriptsPageTab = async ({
	scriptsOff,
	page,
	tab,
	view,
	onObservation,
	outcomes,
}) => {
	if (scriptsOff) {
		try {
			await checkSunsetWithoutScripts({
				page,
				tab,
				url: scriptsOff.url,
				view,
			});
			onObservation?.({
				product: scriptsOff.product,
				address: scriptsOff.address,
				width: view.width,
				height: view.height,
				action: "scripts off",
			});
		} catch (error) {
			outcomes.push({
				failure: `cloudsunset ${scriptsOff.address} ${view.width}x${view.height} address case scripts off — ${error.message}`,
			});
		}
	}
};

const VIEWS = viewsOf("360,1440").map(([, width, height], index) =>
	Object.freeze({ width, height, mobile: index === 0 }),
);

const SHORT_LANDSCAPE = { width: 430, height: 300, mobile: true };

const NARROW_PHONE = { width: 320, height: 568, mobile: true };

const BALLOON_PROBES = [
	{ view: SHORT_LANDSCAPE, states: ["longest-two-answers"] },
	{ view: NARROW_PHONE, states: ["right", "wrong"] },
];

export const registeredViewPlan = (addresses) => {
	if (!addresses.length) return [];
	const scriptsOff = addresses.find(
		({ product, address }) =>
			product === "cloudsunset" && address === "cloudsunset/index.html",
	);
	const regular = VIEWS.map((view) => ({ view, addresses, scriptsOff }));
	const narrow = BALLOON_PROBES.flatMap(({ view, states }) => {
		const selected = addresses.filter(
			({ product, url }) =>
				product === "cloudballoon" &&
				states.includes(
					new URL(url).searchParams.get("example") ??
						new URL(url).searchParams.get("state"),
				),
		);
		return selected.length
			? [{ view, addresses: selected, balloonProbe: true }]
			: [];
	});
	return [...regular, ...narrow];
};

const visibilityContext = (
	observations,
	{ fieldNames, readList },
	productUrl,
) => {
	const listValues = new Map();
	for (const { elements } of [
		observations,
		...(observations.scrollObservations ?? []),
	]) {
		for (const { listRef } of elements) {
			if (listRef && !listValues.has(listRef))
				listValues.set(listRef, readList(listRef));
		}
	}
	return { productUrl, fieldNames, listValues };
};

// Findings are reported as kinds, one line for a fault on a shared element however many addresses show it. The caller
// asks for every finding with listAll. A failed measurement is reported where it happens, among the kinds' first lines.
export const visitRegisteredViews = async ({
	tab,
	page,
	addresses,
	records,
	root,
	shadowColors,
	gestures,
	report,
	listAll = false,
	onObservation,
	visits = registeredViewPlan(addresses),
}) => {
	const labels = addresses.some(({ product }) => product === "cloudforest")
		? forestStateLabels(root)
		: undefined;
	let checked = 0;
	let measured = 0;
	const forestBoardCounts = new Map();
	const outcomes = [];
	const writeMeasured = (value) => {
		measured = value;
	};
	const readChecked = () => {
		return checked;
	};
	const writeChecked = (value) => {
		checked = value;
	};
	const readMeasured = () => {
		return measured;
	};
	for (const {
		view,
		addresses: selected,
		scriptsOff,
		balloonProbe,
	} of visits) {
		await setAddressViewport(tab, view);

		for (const address of selected) {
			const { product, url, label, where } = prepareChecked({
				address,
				view,
				stepState: Object.defineProperties(
					{},
					{
						checked: {
							get: readChecked,
							set: writeChecked,
							enumerable: true,
							configurable: true,
						},
					},
				),
			});
			try {
				await checkPageOpenUrl({
					page,
					url,
					product,
					address,
					view,
					labels,
					balloonProbe,
					tab,
				});
				if (product === "cloudballoon") {
					await checkFindingPageReadBalloonAddressFindingsUrl({
						page,
						url,
						outcomes,
						label,
					});
				}
				if (balloonProbe) {
					page.clean();
					measured++;
					onObservation?.({ ...where, action: "Balloon narrow view" });
					continue;
				}
				const observations = await measureVisibility({
					page,
					view,
					shadowToken: shadowColors?.get(product),
					tab,
					builtGestures: gestures?.get(product),
				});
				page.clean();
				await checkContext({
					observations,
					records,
					product,
					address,
					outcomes,
					where,
					onObservation,
					page,
					view,
					forestBoardCounts,
					label,
					listAll,
					stepState: Object.defineProperties(
						{},
						{
							measured: {
								get: readMeasured,
								set: writeMeasured,
								enumerable: true,
								configurable: true,
							},
						},
					),
				});
				await checkProductCloudsunsetCheckSunsetAddressPageTab({
					product,
					page,
					tab,
					address,
					view,
					onObservation,
					where,
					url,
				});
			} catch (error) {
				checkCheck({ balloonProbe, outcomes, label, error });
			}
		}
		await checkSunsetWithoutScriptsScriptsOffPageTabView({
			scriptsOff,
			page,
			tab,
			view,
			onObservation,
			outcomes,
		});
	}
	if (forestBoardCounts.size)
		process.stdout.write(
			`${
				"Forest board observations " +
				JSON.stringify(Object.fromEntries(forestBoardCounts))
			}\n`,
		);
	return { checked, measured, ...reportOutcomes(outcomes, report, listAll) };
};

const reportOutcomes = (outcomes, report, listAll) => {
	const entries = outcomes.flatMap(({ entry }) => entry ?? []);
	const kinds = groupFindingKinds(entries);
	const kindsByFinding = new Map(kinds.map((kind) => [kind.finding, kind]));
	for (const { entry, failure } of outcomes) {
		if (failure) report(failure);
		else if (listAll)
			report(formatVisibilityFinding(entry.context, entry.finding));
		else if (kindsByFinding.has(entry.finding))
			report(formatFindingKind(kindsByFinding.get(entry.finding)));
	}
	return { kinds: kinds.length, findings: entries.length };
};
