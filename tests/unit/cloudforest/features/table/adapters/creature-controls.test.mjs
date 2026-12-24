// A creature click identifies its table drawing, whose classes expose its state.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	isCreatureMoving,
	isOwlCreature,
	bindCreaturePressListeners,
} from "../../../../../../src/cloudforest/features/table/adapters/creature-controls.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

const creaturePage = () =>
	builtDocument(`
		<button id="outside" class="critter">Outside the table</button>
		<section id="table">
			<button id="hedgehog" class="critter creature-hedgehog acting">Hedgehog</button>
			<button id="owl" class="critter creature-owl">Owl</button>
			<button id="pause">Pause</button>
		</section>
	`);

it("delivers each table creature click with the pressed creature", async () => {
	const page = creaturePage();
	const table = page.getElementById("table");
	const pressed = [];

	bindCreaturePressListeners(
		table,
		(selector, scope) => scope.querySelectorAll(selector),
		(creature) => pressed.push(creature.id),
	);
	await page.getElementById("outside").click();
	await page.getElementById("pause").click();
	assert.deepEqual(pressed, []);
	await page.getElementById("owl").click();
	await page.getElementById("hedgehog").click();

	assert.deepEqual(pressed, ["owl", "hedgehog"]);
});

it("reads the owl and active animation classes independently", () => {
	const page = creaturePage();
	const owl = page.getElementById("owl");
	const hedgehog = page.getElementById("hedgehog");

	assert.equal(isOwlCreature(owl), true);
	assert.equal(isOwlCreature(hedgehog), false);
	assert.equal(isCreatureMoving(owl), false);
	assert.equal(isCreatureMoving(hedgehog), true);
});
