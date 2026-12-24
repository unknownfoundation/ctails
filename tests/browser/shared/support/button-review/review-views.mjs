// Visit the public page registries at the review sizes with fresh storage for each load.
import { listProductsInBarOrder } from "../../../../../src/shared/build/places.mjs";
import { reachedState } from "../addresses/registered.mjs";
import { registeredAddresses } from "../addresses/registered-addresses.mjs";
import {
	pageAndRest,
	knownAs,
	ROOT,
} from "../../../../../scripts/shared/testing/roots.mjs";
import { browser, viewsOf, sleep } from "../browser-session.mjs";

export const DEFAULT_ORIGIN = "http://127.0.0.1:8080/";

const VIEWS = viewsOf("360,1440");

const [, PHONE_WIDTH] = VIEWS[0];

const BASE_WAIT = 120;

const STATE_ATTEMPTS = 80;

const STATE_WAIT = 50;

const PAGE_PORT = 9781;

export const reviewViews = (root = ROOT) => {
	return listProductsInBarOrder().flatMap((site) =>
		registeredAddresses(site, root).flatMap((state) =>
			VIEWS.map(([, width, height]) => ({ site, width, height, ...state })),
		),
	);
};

export const browserCall = (fn, ...args) => {
	return `(${fn})(${args.map((value) => JSON.stringify(value)).join(",")})`;
};

export const openReview = async (
	tab,
	{ site, page, state, width, height, wait },
	origin,
) => {
	const addressParts = pageAndRest(page, state);
	const url = new URL(addressParts.page + addressParts.rest, origin);
	const noscript = url.searchParams.get("state") === "noscript";
	await tab.send("Emulation.setScriptExecutionDisabled", { value: noscript });
	try {
		if (
			!(await tab.load(url.href, {
				width,
				height,
				wait: wait || BASE_WAIT,
				origin: url.origin,
			}))
		)
			throw new Error(`could not load ${url}`);
	} finally {
		await tab.send("Emulation.setScriptExecutionDisabled", { value: false });
	}
	const address = knownAs({ page, state });
	const query = browserCall(reachedState, {
		product: site,
		address,
		phone: width === PHONE_WIDTH,
	});
	for (let attempt = 0; attempt < STATE_ATTEMPTS; attempt++) {
		if (await tab.js(query)) {
			await tab.settle({ holdLoops: true });
			return;
		}
		await sleep(STATE_WAIT);
	}
	throw new Error(
		`${address} at ${width}px did not reach its registered state`,
	);
};

export const withReviewBrowser = async (run) => {
	const tab = await browser(
		Number(process.env.BUTTON_REVIEW_PORT ?? PAGE_PORT),
		{ steady: true },
	);
	try {
		return await run(tab);
	} finally {
		await tab.close();
	}
};
