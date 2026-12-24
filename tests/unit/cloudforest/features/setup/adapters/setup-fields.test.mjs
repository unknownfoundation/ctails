// reads the chosen game, page and closed state independently.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../../src/cloudforest/board-page.mjs";
import {
	readCaptionChoice,
	readSetupPlayers,
	readStartFields,
} from "../../../../../../src/cloudforest/features/setup/adapters/setup-fields.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

it("reads the chosen game, page and closed state independently", () => {
	assert.deepEqual(
		readStartFields({ hidden: true, dataset: { game: "flash", page: "2" } }),
		{
			game: "flash",
			isOpen: false,
			page: "2",
		},
	);
});

const mountSetup = (test) => {
	const page = builtDocument(`
		<html><body><main id="main"><section id="table"></section>
			<dialog id="set" open>
				<ul class="players">
					<li><button class="draw-animal"><img data-animal="fox"></button>
						<textarea class="name-in"></textarea></li>
					<li><button class="draw-animal"><img data-animal="hare"></button>
						<textarea class="name-in"></textarea></li>
					<li><button class="draw-animal"><img data-animal="owl"></button>
						<textarea class="name-in"></textarea></li>
				</ul>
				<input type="radio" name="captions" value="on">
				<input type="radio" name="captions" value="off" checked>
			</dialog>
		</main></body></html>
	`);
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	globalThis.document = page;
	assert.equal(startBoardPage({ params: { seats: "seats" } }), true);
	const dialog = page.getElementById("set");
	for (const [index, field] of dialog.querySelectorAll(".name-in").entries())
		field.placeholder = ["Ash", "Birch", "Cedar"][index];
	return dialog;
};

it("reads the animal of each seated player, the name typed in every row and the name suggested for a seat", (test) => {
	const dialog = mountSetup(test);
	dialog.querySelectorAll(".name-in")[0].value = "Fern";

	const players = readSetupPlayers(dialog, 2);

	assert.deepEqual(players.animals, ["fox", "hare"]);
	assert.deepEqual(players.names, ["Fern", "", ""]);
	assert.equal(players.readDefaultName(1), "Birch");
	assert.equal(players.readDefaultName(2), "Cedar");
});

it("reads whether the captions are switched on", (test) => {
	const dialog = mountSetup(test);
	assert.equal(readCaptionChoice(dialog), false);

	const on = dialog.querySelector('input[name="captions"][value="on"]');
	on.checked = true;
	assert.equal(readCaptionChoice(dialog), true);
});
