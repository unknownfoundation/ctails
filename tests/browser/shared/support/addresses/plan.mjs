// Plan the registered views, word observations and named actions through one case list.
import { pathToFileURL } from "node:url";
import { join, resolve } from "node:path";
import {
	knownAs,
	registry,
	ROOT,
	roots,
} from "../../../../../scripts/shared/testing/roots.mjs";

const ADDRESS_OBSERVATION = "address observation: ";

const ADDRESS_VIEW = "registered view";

const NARROW_VIEW = "Balloon narrow view";

const SUNSET_ADDRESS = "Sunset address check";

const SCRIPTS_OFF = "scripts off";

const observationAt = ({
	address: { product, address },
	view: { width, height },
	action,
	kind = "case",
}) => {
	return { product, address, width, height, action, kind };
};

const registeredObservations = (visits, pageKeyCases) => {
	return visits.flatMap(({ view, addresses, scriptsOff, balloonProbe }) => [
		...addresses.flatMap((address) => [
			observationAt({
				address,
				view,
				action: balloonProbe ? NARROW_VIEW : ADDRESS_VIEW,
				kind: "view",
			}),
			...(address.product === "cloudsunset"
				? [observationAt({ address, view, action: SUNSET_ADDRESS })]
				: []),
			...(!balloonProbe
				? pageKeyCases(address).map(({ name }) =>
						observationAt({ address, view, action: name, kind: "family key" }),
					)
				: []),
		]),
		...(scriptsOff
			? [observationAt({ address: scriptsOff, view, action: SCRIPTS_OFF })]
			: []),
	]);
};

const collectCases = ({
	addresses,
	soup,
	forest,
	views,
	cases,
	tab,
	page,
	root,
}) => {
	const groups = [];
	const balloon = addresses.find(
		({ product, address }) =>
			product === "cloudballoon" &&
			!address.includes("?") &&
			!address.includes("#"),
	);
	if (soup) {
		const origin = { product: "cloudsoup", address: "cloudsoup/index.html" };
		for (const view of views) {
			const actions = cases.soupCases({
				tab,
				page,
				built: soup.built,
				assembled: resolve(root, "dist/cloudsoup"),
				viewport: view.mobile ? "phone" : "desktop",
			});
			const selected = soup.selectCases(
				actions.map((test) => ({ ...test, page: test.name, state: "" })),
			);
			groups.push({ origin, view, cases: selected });
		}
	}
	if (balloon) {
		for (const view of views) {
			const { width } = view;
			const actions = [
				...cases.balloonActionCases({
					tab,
					page,
					url: balloon.url,
					reachedState: cases.reachedState,
					width,
				}),
				...cases.balloonWindowCases({ page, url: balloon.url, width }),
				[SCRIPTS_OFF, () => cases.checkBalloonReading(tab, page, balloon.url)],
			].map(([name, run]) => ({ name, run }));
			groups.push({ origin: balloon, view, cases: actions });
		}
	}
	if (forest) {
		const origin = {
			product: "cloudforest",
			address: "cloudforest/index.html",
		};
		const actions = cases
			.forestCases(page, forest)
			.map((test) => ({ ...test, page: test.name, state: "" }));
		groups.push({ origin, view: views[0], cases: forest.selectCases(actions) });
	}
	return groups.map(({ origin, view, cases: viewCases }) => ({
		origin,
		view,
		cases: viewCases.map((test) => ({
			...test,
			steps: (test.steps ?? [{ view, run: test.run }]).map((step) => ({
				...step,
				observation: observationAt({
					address: origin,
					view: step.view,
					action: test.name,
				}),
			})),
		})),
	}));
};

// The supervisor and the visitor each resolve the same registry and case declarations in their own process.
export const addressIdentity = ({
	product,
	address,
	width,
	height,
	action,
}) => {
	return JSON.stringify([product, address, width, height, action]);
};

export const planAddresses = async (
	scope,
	{ root = ROOT, selection = [], tab = {}, page = {} } = {},
) => {
	const { listProductsInBarOrder } = await import(
		"../../../../../src/shared/build/places.mjs"
	);
	const { stateSelector } = await import("../selection.mjs");
	const { viewsOf } = await import("../browser-session.mjs");
	const { reachedState } = await import("./registered.mjs");
	const { registeredAddresses } = await import("./registered-addresses.mjs");
	const { registeredViewPlan } = await import("../family-rules/visit.mjs");
	const { pageKeyCases } = await import("./page-keys.mjs");
	const { planInterfaceWordVisits } = await import("./interface-words/run.mjs");
	const publicProducts = listProductsInBarOrder();
	if (scope !== "all" && !publicProducts.includes(scope)) {
		throw new Error(`choose all or one of ${publicProducts.join(", ")}`);
	}
	const products = scope === "all" ? publicProducts.sort() : [scope];
	const select = stateSelector(selection);
	const addresses = products.flatMap((product) => {
		const { b } = roots(product, [`--root=${root}`], { comparison: false });
		const productUrl = pathToFileURL(`${b.path(product)}/`).href;
		return select(registeredAddresses(product, root)).map((state) => ({
			product,
			address: knownAs(state),
			productUrl,
			url: b.url(state.page, state.state),
			file: b.path(state.page),
		}));
	});

	const cases = { reachedState };
	let soup, forest;
	if (products.includes("cloudsoup")) {
		Object.assign(
			cases,
			await import("../../../cloudsoup/support/reading-and-search.mjs"),
		);
		soup = { built: join(root, "dist/cloudsoup"), selectCases: select };
	}
	if (products.includes("cloudballoon")) {
		Object.assign(
			cases,
			await import("../../../cloudballoon/support/quiz-actions.mjs"),
			await import("../windows.mjs"),
		);
	}
	if (products.includes("cloudforest")) {
		Object.assign(
			cases,
			await import("../../../cloudforest/support/play-and-keep.mjs"),
		);
		forest = {
			root,
			browserTab: tab,
			registry: registry("cloudforest", root),
			selectCases: stateSelector(selection),
			built: process.env.FOREST_TEST_BUILD ?? join(root, "dist/cloudforest"),
			previousBuild: process.env.FOREST_TEST_PREVIOUS_BUILD,
		};
	}
	const views = viewsOf("360,1440").map(([, width, height], index) => ({
		width,
		height,
		mobile: index === 0,
	}));
	const groups = collectCases({
		addresses,
		soup,
		forest,
		views,
		cases,
		tab,
		page,
		root,
	});
	const wordProducts = products;
	const wordPlan = planInterfaceWordVisits(wordProducts, {
		root,
		select: stateSelector(selection),
	});
	const visits = [
		...registeredObservations(registeredViewPlan(addresses), pageKeyCases),
		...wordPlan.flatMap(({ views: targetViews }) =>
			targetViews.flatMap(({ visits: viewVisits }) =>
				viewVisits.map(({ observation }) => observation),
			),
		),
	];
	const actions = groups.flatMap(({ origin, cases: viewCases }) =>
		viewCases.map((test) => ({ ...test, product: origin.product })),
	);
	const observations = [
		...visits,
		...actions.flatMap(({ steps, skip }) =>
			steps.map(({ observation }) =>
				skip ? { ...observation, reason: skip } : observation,
			),
		),
	];
	const identities = new Set();
	for (const observation of observations) {
		const identity = addressIdentity(observation);
		if (identities.has(identity))
			throw new Error(`duplicate planned address observation ${identity}`);
		identities.add(identity);
	}
	return {
		scope,
		products,
		addresses,
		visits,
		wordPlan,
		groups,
		observations,
		selected: addresses.length,
		views: visits.filter(({ kind }) => kind === "view").length,
		forest: actions.filter(
			({ product, skip }) => product === "cloudforest" && !skip,
		).length,
		balloon: actions.filter(({ product }) => product === "cloudballoon").length,
		soup: soup
			? actions.filter(({ product }) => product === "cloudsoup").length
			: undefined,
		skips: actions
			.filter(({ skip }) => skip)
			.map(({ name, skip }) => `${name}: ${skip}`),
	};
};

export const formatAddressObservation = (status, observation, extra = {}) => {
	return (
		ADDRESS_OBSERVATION + JSON.stringify({ status, ...observation, ...extra })
	);
};
