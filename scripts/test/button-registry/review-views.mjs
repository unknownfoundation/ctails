// Visit the public page registries at the review sizes with fresh storage for each load.
import { PUBLIC_PRODUCTS } from "../../build/places.mjs";
import {
	registeredAddresses,
	reachedState,
} from "../../../tests/addresses/registered.mjs";
import { pageAndRest, knownAs, ROOT } from "../../../tests/lib/roots.mjs";
import { browser, viewsOf, sleep } from "../../../tests/lib/browser.mjs";

export const DEFAULT_ORIGIN = "http://127.0.0.1:8080/";
export const VIEWS = viewsOf("360,1440");
const [, PHONE_WIDTH] = VIEWS[0];
const BASE_WAIT = 120;
const STATE_ATTEMPTS = 80;
const STATE_WAIT = 50;
const PAGE_PORT = 9781;

export function reviewViews(root = ROOT) {
	return PUBLIC_PRODUCTS.flatMap((site) =>
		registeredAddresses(site, root).flatMap((state) =>
			VIEWS.map(([, width, height]) => ({ site, width, height, ...state })),
		),
	);
}

export function browserCall(fn, ...args) {
	return (
		"(" + fn + ")(" + args.map((value) => JSON.stringify(value)).join(",") + ")"
	);
}

export async function openReview(
	tab,
	{ site, page, state, width, height, wait },
	origin,
) {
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
			throw new Error("could not load " + url);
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
		address + " at " + width + "px did not reach its registered state",
	);
}

export async function withReviewBrowser(run) {
	const tab = await browser(
		Number(process.env.BUTTON_REVIEW_PORT ?? PAGE_PORT),
		{ steady: true },
	);
	try {
		return await run(tab);
	} finally {
		await tab.close();
	}
}
