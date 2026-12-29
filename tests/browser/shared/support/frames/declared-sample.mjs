// Plan a frame once for every distinct address and profile, preserving every reason for its inclusion.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { listProductsByName } from "../../../../../src/shared/build/places.mjs";
import { REVIEW_CASES_FILE } from "../../../../../src/shared/build/review-addresses.mjs";
import {
	parseHtml,
	listMarkupNodes,
} from "../../../../../src/shared/build/html.mjs";
import { registeredAddresses } from "../addresses/registered-addresses.mjs";
import { TOUCH_POINTER_BELOW } from "../viewports.mjs";
import {
	knownAs,
	registry,
} from "../../../../../scripts/shared/testing/roots.mjs";
import { referenceBuildRoot } from "../../../../../scripts/shared/build-comparison/build-reference.mjs";

const checkHeightState = ({
	site,
	addresses,
	representative,
	row,
	include,
}) => {
	const heightState =
		site === "cloudforest"
			? [...addresses.keys()].find((address) =>
					address.includes("screen=setup&step=game&game=ladder"),
				)
			: representative;
	if (!heightState) throw Error("no Ladder setup state");
	for (const size of [row.below, row.above]) {
		include({
			address: row.axis === "width" ? representative : heightState,
			width: row.axis === "width" ? size : PHONE_WIDTH,
			reason: `${row.file} ${row.query}`,
			changes: row.axis === "height" ? { height: size } : {},
		});
	}
};

const checkSetup = ({ addresses, include, homeAddress }) => {
	const setup = [...addresses.keys()].find((address) =>
		address.includes("screen=setup&step=game&game=ladder"),
	);
	include({
		address: setup ?? homeAddress,
		width: PHONE_WIDTH,
		reason: "reduced motion",
		changes: {
			reduced: true,
		},
	});
};

const prepareHomeAddress = ({ site, root, review, include }) => {
	const homeAddress = `${site}/index.html`;
	const states = registeredAddresses(site, root, true);
	const addresses = new Map(
		states.map((state) => [knownAs(state), state.wait ?? DEFAULT_WAIT]),
	);
	for (const address of review.filter((targetAddress) =>
		targetAddress.startsWith(`${site}/`),
	)) {
		if (!addresses.has(address)) addresses.set(address, DEFAULT_WAIT);
	}
	for (const [address, wait] of addresses) {
		for (const width of [PHONE_WIDTH, DESKTOP_WIDTH])
			include({
				address,
				width,
				reason: "registered or review address",
				changes: { wait },
			});
		if (site === "cloudsunset")
			include({
				address,
				width: DESKTOP_WIDTH,
				reason: "local calendar date",
				changes: {
					wait,
					zone: "America/Los_Angeles",
				},
			});
	}
	const representative =
		site === "cloudsoup" ? "cloudsoup/compute/index.html" : homeAddress;
	return { homeAddress, addresses, representative };
};

const checkRowCensusFilterTargetRowTargetRow = ({
	census,
	site,
	addresses,
	representative,
	include,
	homeAddress,
}) => {
	for (const row of census.filter((targetRow) => targetRow.site === site)) {
		if (row.axis) {
			checkHeightState({ site, addresses, representative, row, include });
		} else if (row.feature === "forced-colors")
			include({
				address: homeAddress,
				width: TABLET_WIDTH,
				reason: "forced colors",
				changes: { forced: true },
			});
		else if (row.feature === "prefers-reduced-motion") {
			checkSetup({ addresses, include, homeAddress });
		}
	}
};

const checkWidthPhoneWidthTabletWidth = ({
	include,
	homeAddress,
	representative,
	site,
	root,
	addresses,
}) => {
	for (const width of [PHONE_WIDTH, TABLET_WIDTH])
		for (const pointer of ["touch", "mouse"])
			include({
				address: homeAddress,
				width,
				reason: "input modality",
				changes: { pointer },
			});
	for (const scrollbar of ["classic", "hidden"])
		include({
			address: representative,
			width: DESKTOP_WIDTH,
			reason: "scrollbar comparison",
			changes: {
				scrollbar,
			},
		});
	include({
		address: homeAddress,
		width: DESKTOP_WIDTH,
		reason: "ordinary page",
		changes: { mode: "ordinary" },
	});
	const parameters = new Set(
		Object.values(registry(site, root, true).pages).flatMap((page) =>
			Object.keys(page.params ?? {}),
		),
	);
	for (const key of parameters) {
		const probe = [...addresses.keys()].find((address) =>
			new URL(address, "https://frames.invalid").searchParams.has(key),
		);
		if (!probe) throw Error(`${site}: no address for ${key}`);
		include({
			address: probe,
			width: PHONE_WIDTH,
			reason: `ordinary parameter ${key}`,
			changes: {
				mode: "ordinary",
			},
		});
	}
};

const PHONE_WIDTH = 360,
	PHONE_HEIGHT = 740;

const DESKTOP_WIDTH = 1440,
	DEFAULT_HEIGHT = 900;

const TABLET_WIDTH = 768;

const DEFAULT_WAIT = 900;

export const reviewAddresses = (markup, sites) => {
	const addresses = new Set([`cloudforest/${REVIEW_CASES_FILE}`]);
	let links = 0;
	for (const node of listMarkupNodes(parseHtml(markup))) {
		if (node.name !== "a" || !["h3", "td"].includes(node.parent.name)) continue;
		const url = new URL(
			node.attributes.href,
			`https://frames.invalid/cloudforest/${REVIEW_CASES_FILE}`,
		);
		const path = url.pathname.slice(1);
		if (
			url.origin !== "https://frames.invalid" ||
			!sites.includes(path.split("/")[0]) ||
			!path.endsWith(".html")
		)
			throw Error(`invalid review address ${url.href}`);
		addresses.add(path + url.search + url.hash);
		links++;
	}
	if (!links) throw Error("empty review address catalogue");
	return [...addresses];
};

export const declareSample = (root, census) => {
	const sites = listProductsByName();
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
	const include = ({ address, width, reason, changes = {} }) => {
		const frame = {
			address,
			mode: "review",
			width,
			height: width === PHONE_WIDTH ? PHONE_HEIGHT : DEFAULT_HEIGHT,
			pointer: width < TOUCH_POINTER_BELOW ? "touch" : "mouse",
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
	};
	for (const site of sites) {
		const { homeAddress, addresses, representative } = prepareHomeAddress({
			site,
			root,
			review,
			include,
		});
		checkRowCensusFilterTargetRowTargetRow({
			census,
			site,
			addresses,
			representative,
			include,
			homeAddress,
		});
		checkWidthPhoneWidthTabletWidth({
			include,
			homeAddress,
			representative,
			site,
			root,
			addresses,
		});
		if (site === "cloudballoon")
			include({
				address: `${homeAddress}?screen=home&script=off`,
				width: PHONE_WIDTH,
				reason: "ordinary script-off query",
				changes: { mode: "ordinary" },
			});
	}
	return [...frames.values()].map((frame, index) => ({
		id: index + 1,
		...frame,
	}));
};
