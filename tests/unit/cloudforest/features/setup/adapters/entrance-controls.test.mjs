// The catalogue finds the entrance drawings and replays its unlinked logo.

import assert from "node:assert/strict";
import { it } from "node:test";
import {
	bindLogoPressListeners,
	isTwinkling,
	readGrowingGroups,
	readSetupLogo,
} from "../../../../../../src/cloudforest/features/setup/adapters/entrance-controls.mjs";
import { paintLogoTwinkle } from "../../../../../../src/cloudforest/features/setup/views/entrance-motion.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

const entrancePage = () =>
	builtDocument(`
		<section id="setup">
			<div id="band" class="forest-band"></div>
			<div id="row" class="forest-row"></div>
			<div id="side" class="forest-side"></div>
			<a href="index.html"><span id="linked" class="masthead-logo"></span></a>
			<div class="masthead-large"><span id="catalogue" class="masthead-logo star"></span></div>
		</section>
		<div id="outside" class="forest-row"></div>
	`);

it("finds the three growing groups and the large logo within the setup screen", () => {
	const page = entrancePage();
	const setup = page.getElementById("setup");
	const select = (selector, scope) => scope.querySelector(selector);
	const selectAll = (selector, scope) => scope.querySelectorAll(selector);

	assert.deepEqual(
		readGrowingGroups(setup, selectAll).map((group) => group.id),
		["band", "row", "side"],
	);
	assert.equal(readSetupLogo(setup, select).id, "catalogue");
});

it("binds replay to an unlinked logo and leaves a linked logo alone", async () => {
	const page = entrancePage();
	const replayed = [];
	const selectAll = (selector) =>
		selector === ".masthead-logo:not(a .masthead-logo)"
			? page
					.querySelectorAll(".masthead-logo")
					.filter((logo) => !logo.closest("a"))
			: page.querySelectorAll(selector);

	bindLogoPressListeners(selectAll, (logo) => replayed.push(logo.id));
	await page.getElementById("catalogue").click();
	assert.deepEqual(replayed, ["catalogue"]);
	await page.getElementById("linked").click();
	assert.deepEqual(replayed, ["catalogue"]);
});

it("toggles the twinkle class while retaining the other logo classes", () => {
	const logo = entrancePage().getElementById("catalogue");

	assert.equal(isTwinkling(logo), false);
	paintLogoTwinkle(logo, true);
	assert.equal(logo.classList.contains("motion-twinkle"), true);
	assert.equal(isTwinkling(logo), true);
	paintLogoTwinkle(logo, false);
	assert.equal(isTwinkling(logo), false);
	assert.deepEqual(logo.className.split(" "), ["masthead-logo", "star"]);
});
