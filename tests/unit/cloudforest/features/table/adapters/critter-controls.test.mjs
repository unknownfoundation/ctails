// A critter click identifies its table drawing, whose classes expose its state.

import assert from "node:assert/strict";
import { it } from "node:test";
import {
	bindCritterPressListeners,
	isCritterMoving,
	isOwlCritter,
} from "../../../../../../src/cloudforest/features/table/adapters/critter-controls.mjs";
import { buildOwlLineElements } from "../../../../../../src/cloudforest/features/table/adapters/table-elements.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

const critterPage = () =>
	builtDocument(`
		<button id="outside" class="critter">Outside the table</button>
		<section id="table">
			<button id="hedgehog" class="critter critter-hedgehog acting">Hedgehog</button>
			<button id="owl" class="critter critter-owl">Owl</button>
			<button id="pause">Pause</button>
		</section>
	`);

it("delivers each table critter click with the pressed critter", async () => {
	const page = critterPage();
	const table = page.getElementById("table");
	const pressed = [];

	bindCritterPressListeners(
		table,
		(selector, scope) => scope.querySelectorAll(selector),
		(critter) => pressed.push(critter.id),
	);
	await page.getElementById("outside").click();
	await page.getElementById("pause").click();
	assert.deepEqual(pressed, []);
	await page.getElementById("owl").click();
	await page.getElementById("hedgehog").click();

	assert.deepEqual(pressed, ["owl", "hedgehog"]);
});

it("reads the owl and active animation classes independently", () => {
	const page = critterPage();
	const owl = page.getElementById("owl");
	const hedgehog = page.getElementById("hedgehog");

	assert.equal(isOwlCritter(owl), true);
	assert.equal(isOwlCritter(hedgehog), false);
	assert.equal(isCritterMoving(owl), false);
	assert.equal(isCritterMoving(hedgehog), true);
});

it("draws the speaking portrait with its supplied accessible name", () => {
	const parts = buildOwlLineElements({
		buildTableElement: (tag, name, textContent) => ({ tag, name, textContent }),
		template: "{answerer} answers.",
		fields: { answerer: "Rowan" },
		animals: { answerer: () => "fox" },
	});
	assert.equal(parts[0].src, "../shared/animals/fox.svg");
	assert.equal(parts[0].alt, "Rowan");
	assert.equal(parts[1].textContent, " answers.");
});
