// A fault on one shared element is one kind of finding, however many addresses show it.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	groupFindingKinds,
	formatFindingKind,
} from "../../../../../browser/shared/addresses/visibility/kinds.mjs";

const PHONE = { width: 360, height: 740 };
const DESKTOP = { width: 1440, height: 900 };
const BAR_LINK = "html > body > nav > ul > li:nth-of-type(2) > a";
const OUTBOUND = {
	outbound: "file:///build/cloudballoon/index.html",
	target: "",
	rel: "",
};

function entry({
	product = "cloudsoup",
	address = "cloudsoup/index.html",
	view = PHONE,
	rule = "G6",
	selector = BAR_LINK,
	detail = OUTBOUND,
} = {}) {
	return {
		context: { product, address, ...view },
		finding: { rule, selector, detail },
	};
}

describe("Finding kinds", () => {
	it("counts one kind for the same element and rule at one width on three addresses", () => {
		const entries = [
			"cloudsoup/index.html",
			"cloudsoup/terms/index.html",
			"cloudsoup/storage/index.html",
		].map((address) => entry({ address }));
		const [kind, ...others] = groupFindingKinds(entries);
		assert.equal(others.length, 0);
		assert.equal(kind.addresses, 3);
		assert.equal(kind.findings, 3);
		assert.equal(kind.context.address, "cloudsoup/index.html");
	});

	it("keeps apart a different product, rule, width or element, each its own kind", () => {
		const entries = [
			entry(),
			entry({ product: "cloudforest" }),
			entry({ rule: "G1", detail: { phase: "initial" } }),
			entry({ view: DESKTOP }),
			entry({ selector: BAR_LINK + " > span" }),
		];
		assert.equal(groupFindingKinds(entries).length, 5);
	});

	it("counts an address once however many times one kind appears on it", () => {
		const [kind] = groupFindingKinds([
			entry(),
			entry(),
			entry({ address: "cloudsoup/terms/index.html" }),
		]);
		assert.equal(kind.addresses, 2);
		assert.equal(kind.findings, 3);
	});

	it("orders the kinds by their first finding, so a run reads the same twice", () => {
		const entries = [
			entry({ selector: "#b" }),
			entry({ selector: "#a" }),
			entry({ selector: "#b", address: "x" }),
		];
		assert.deepEqual(
			groupFindingKinds(entries).map((kind) => kind.finding.selector),
			["#b", "#a"],
		);
	});

	it("writes a kind seen on one address as the plain finding and one seen on more with its count of addresses", () => {
		const [single] = groupFindingKinds([entry()]);
		const [shared] = groupFindingKinds([
			entry(),
			entry({ address: "cloudsoup/terms/index.html" }),
		]);
		assert.ok(
			formatFindingKind(single).startsWith(
				"cloudsoup cloudsoup/index.html 360x740 G6 " + BAR_LINK,
			),
		);
		assert.ok(!formatFindingKind(single).includes("addresses"));
		assert.ok(formatFindingKind(shared).endsWith(" (on 2 addresses)"));
	});
});
