import assert from "node:assert/strict";
import { it } from "node:test";
import { bindReference } from "../../../../../src/cloudsoup/features/reference/reference.mjs";
import { mountReference } from "../../../../fixtures/cloudsoup/mount-reference.mjs";

it("routes a target followed from the results through Reference's feature entry", (context) => {
	const { document, page, services } = mountReference(context);
	const link = document.createElement("a");
	link.setAttribute("href", "#section");
	document.getElementById("results").appendChild(link);
	const intents = [];
	bindReference({
		page,
		keyboard: services.keyboard,
		onAddressChange: () => undefined,
		onLocalTarget: (isFromResults) => intents.push(isFromResults()),
	});
	document.click(link);
	assert.deepEqual(intents, [true]);
});

it("binds scroll, resize and fragment changes from the feature entry", (context) => {
	const { page, events, services } = mountReference(context);
	bindReference({
		page,
		keyboard: services.keyboard,
		onLocalTarget: () => undefined,
		onAddressChange: () => undefined,
	});
	assert.deepEqual(
		["scroll", "resize", "hashchange"].map((type) => events.get(type)?.length),
		[1, 1, 1],
	);
});

it("binds disclosure clicks from the feature entry", (context) => {
	const { document, page, services } = mountReference(context, {
		html: '<html><body><main id="main"><div class="overview"><div id="entry" class="row"><div class="row-head"><button class="row-button" aria-expanded="false"></button></div></div></div></main><footer id="foot"></footer></body></html>',
	});
	bindReference({
		page,
		keyboard: services.keyboard,
		onLocalTarget: () => undefined,
		onAddressChange: () => undefined,
	});
	const button = document.querySelector(".row-button");
	document.click(button);
	assert.equal(button.getAttribute("aria-expanded"), "true");
});
