// Plan a frame once for every distinct address and profile, preserving every reason for its inclusion.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ALL_PRODUCTS } from "../../scripts/build/places.mjs";
import { REVIEW_CASES_FILE } from "../../scripts/build/review-addresses.mjs";
import { parse, walk } from "../../scripts/check/html.mjs";
import { registeredAddresses } from "../addresses/registered.mjs";
import { PHONE_BELOW } from "../lib/browser.mjs";
import { knownAs, registry } from "../lib/roots.mjs";
import { readMediaCensus } from "./media-boundaries.mjs";
import { referenceBuildRoot } from "../lib/build-reference.mjs";

const PHONE_WIDTH = 360,
	PHONE_HEIGHT = 740;
const DESKTOP_WIDTH = 1440,
	DEFAULT_HEIGHT = 900;
const TABLET_WIDTH = 768;
const DEFAULT_WAIT = 900;

export function reviewAddresses(markup, sites) {
	const addresses = new Set(["cloudforest/" + REVIEW_CASES_FILE]);
	let links = 0;
	for (const node of walk(parse(markup))) {
		if (node.name !== "a" || !["h3", "td"].includes(node.parent.name)) continue;
		const url = new URL(
			node.attributes.href,
			"https://frames.invalid/cloudforest/" + REVIEW_CASES_FILE,
		);
		const path = url.pathname.slice(1);
		if (
			url.origin !== "https://frames.invalid" ||
			!sites.includes(path.split("/")[0]) ||
			!path.endsWith(".html")
		)
			throw Error("invalid review address " + url.href);
		addresses.add(path + url.search + url.hash);
		links++;
	}
	if (!links) throw Error("empty review address catalogue");
	return [...addresses];
}

export function declareSample(
	root,
	census = readMediaCensus(root, ALL_PRODUCTS),
) {
	const sites = ALL_PRODUCTS;
	const review = reviewAddresses(
		readFileSync(
			join(
				referenceBuildRoot(root, "cloudforest"),
				"cloudforest",
				REVIEW_CASES_FILE,
			),
			"utf8",
		),
		sites,
	);
	const frames = new Map();
	function include(address, width, reason, changes = {}) {
		const frame = {
			address,
			mode: "review",
			width,
			height: width === PHONE_WIDTH ? PHONE_HEIGHT : DEFAULT_HEIGHT,
			theme: "light",
			pointer: width < PHONE_BELOW ? "touch" : "mouse",
			scrollbar: width === DESKTOP_WIDTH ? "classic" : "hidden",
			zone: "UTC",
			forced: false,
			reduced: false,
			wait: DEFAULT_WAIT,
			...changes,
		};
		const key = JSON.stringify(frame);
		if (!frames.has(key)) frames.set(key, { ...frame, reasons: [] });
		const reasons = frames.get(key).reasons;
		if (!reasons.includes(reason)) reasons.push(reason);
	}
	for (const site of sites) {
		const home = site + "/index.html";
		const states = registeredAddresses(site, root, true);
		const addresses = new Map(
			states.map((state) => [knownAs(state), state.wait ?? DEFAULT_WAIT]),
		);
		for (const address of review.filter((address) =>
			address.startsWith(site + "/"),
		)) {
			if (!addresses.has(address)) addresses.set(address, DEFAULT_WAIT);
		}
		for (const [address, wait] of addresses) {
			for (const width of [PHONE_WIDTH, DESKTOP_WIDTH])
				for (const theme of ["light", "dark"]) {
					include(address, width, "registered or review address", {
						wait,
						theme,
					});
				}
			if (site === "cloudsunset")
				include(address, DESKTOP_WIDTH, "local calendar date", {
					wait,
					zone: "America/Los_Angeles",
				});
		}
		const representative =
			site === "cloudsoup" ? "cloudsoup/compute/index.html" : home;
		for (const row of census.filter((row) => row.site === site)) {
			if (row.axis) {
				const heightState =
					site === "cloudforest"
						? [...addresses.keys()].find((address) =>
								address.includes("step=3&game=ladder"),
							)
						: representative;
				if (!heightState) throw Error("no Ladder setup state");
				for (const size of [row.below, row.above]) {
					include(
						row.axis === "width" ? representative : heightState,
						row.axis === "width" ? size : PHONE_WIDTH,
						row.file + " " + row.query,
						row.axis === "height" ? { height: size } : {},
					);
				}
			} else if (row.feature === "forced-colors")
				include(home, TABLET_WIDTH, "forced colors", { forced: true });
			else if (row.feature === "prefers-reduced-motion") {
				const setup = [...addresses.keys()].find((address) =>
					address.includes("step=3&game=ladder"),
				);
				include(setup ?? home, PHONE_WIDTH, "reduced motion", {
					reduced: true,
				});
			}
		}
		for (const width of [PHONE_WIDTH, TABLET_WIDTH])
			for (const pointer of ["touch", "mouse"])
				include(home, width, "input modality", { pointer });
		for (const scrollbar of ["classic", "hidden"])
			include(representative, DESKTOP_WIDTH, "scrollbar comparison", {
				scrollbar,
			});
		include(home, DESKTOP_WIDTH, "ordinary page", { mode: "ordinary" });
		const parameters = new Set(
			Object.values(registry(site, root, true).pages).flatMap((page) =>
				Object.keys(page.params ?? {}),
			),
		);
		for (const key of parameters) {
			const probe = [...addresses.keys()].find((address) =>
				new URL(address, "https://frames.invalid").searchParams.has(key),
			);
			if (!probe) throw Error(site + ": no address for " + key);
			include(probe, PHONE_WIDTH, "ordinary parameter " + key, {
				mode: "ordinary",
			});
		}
		if (site === "cloudballoon")
			include(
				home + "?state=noscript",
				PHONE_WIDTH,
				"ordinary script-off query",
				{ mode: "ordinary" },
			);
	}
	return [...frames.values()].map((frame, index) => ({
		id: index + 1,
		...frame,
	}));
}
