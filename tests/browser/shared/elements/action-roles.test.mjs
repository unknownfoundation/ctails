// An action wears the look of its role, one look a role in each product: the main action of a window or a screen, a
// committing action that cannot be undone (the danger role) and a quiet action. The three differ, and a quiet action
// does not look like a source link.
// Usage:
import assert from "node:assert/strict";
import { test } from "../support/register-case.mjs";
import { browser } from "../support/browser-session.mjs";
import { DESKTOP, PORT, builtAddress } from "../support/look/built-pages.mjs";

// the screens and windows that hold actions, a product's own addresses
const PAGES = {
	cloudballoon: [
		"index.html",
		"index.html?screen=setup",
		"index.html?screen=question&state=right",
		"index.html?screen=report",
		"index.html?screen=report&earlier-answers=all-right",
		"index.html?screen=question&dialog=leave",
		"index.html?dialog=about",
	],
	cloudforest: [
		"index.html?screen=setup&step=game&game=last-card",
		"index.html?screen=end&game=last-card",
		"index.html?dialog=about",
	],
	cloudsoup: ["index.html?dialog=about"],
	cloudsunset: ["index.html?dialog=about"],
};

// not actions of a role: the options of a set (a chip), the cells of Sunset's dial, the table's tools and wood plates, a field's
// clear mark, and the dial's own back button, which stands on the dial's plate and takes that plate's layer
const NOT_A_ROLE =
	".length-choice, .cell-press, .tool, .wood, .find-clear, .dial-back, .r-play, .step";

const ROLES = ["main", "danger", "quiet"];

const MAIN_ACTIONS_OF_BALLOON = 4;

// The end screen uses the Leave role for New game.
const FOREST_DANGER_ACTIONS = {
	"index.html?screen=end&game=last-card": ["New game", "rgb(201, 154, 53)"],
};

const readActions = (notARole) => {
	const ground = (style) => style.backgroundColor;
	// what a person sees behind a control: its own colour, or the nearest one behind it where its own is clear
	const seenGround = (element) => {
		for (let box = element; box; box = box.parentElement) {
			const colour = getComputedStyle(box).backgroundColor;
			if (!/rgba\(.*, 0\)$/.test(colour) && colour !== "transparent")
				return colour;
		}
		return "transparent";
	};
	const actions = [...document.querySelectorAll(".action-button")].filter(
		(button) =>
			button.getBoundingClientRect().height > 0 && !button.matches(notARole),
	);
	const sources = [...document.querySelectorAll(".source-link")].filter(
		(link) => link.getBoundingClientRect().height > 0,
	);
	const paint = (face, control) => ({
		seenFace: seenGround(face),
		height: face.getBoundingClientRect().height,
		radius: getComputedStyle(face).borderTopLeftRadius,
		outline: getComputedStyle(face).boxShadow,
		edge: ground(getComputedStyle(control, "::before")),
	});
	return {
		actions: actions.map((button) => {
			const face = button.querySelector(":scope > span") ?? button;
			const role = (() => {
				if (button.matches(".quiet-button")) {
					return "quiet";
				}
				if (
					button.matches(".leave-button") ||
					button.closest('[role="alertdialog"]')
				) {
					return "danger";
				}
				return "main";
			})();
			return {
				role,
				name: button.textContent.trim(),
				face: ground(getComputedStyle(face)),
				ink: getComputedStyle(face).color,
				...paint(face, button),
			};
		}),
		sources: sources.map((link) => paint(link, link)),
	};
};

let tab;

const seen = {};

test.beforeAll(async () => {
	tab = await browser(PORT, { settled: true, steady: true });
	for (const [product, addresses] of Object.entries(PAGES)) {
		seen[product] = { actions: [], sources: [] };
		for (const address of addresses) {
			assert.ok(
				await tab.load(builtAddress(product, address), DESKTOP),
				`${product} ${address} opens`,
			);
			const read = await tab.js(
				`(${readActions.toString()})(${JSON.stringify(NOT_A_ROLE)})`,
			);
			seen[product].actions.push(
				...read.actions.map((action) => ({ ...action, address })),
			);
			seen[product].sources.push(...read.sources);
		}
	}
});

test.afterAll(async () => {
	await tab?.close();
});

const looksOf = (product, role) => {
	const actions = seen[product].actions.filter(
		(action) => action.role === role,
	);
	return [
		...new Set(
			actions.map(({ face, ink, edge }) =>
				(product === "cloudforest" && role === "danger"
					? [face, ink]
					: [face, ink, edge]
				).join(" | "),
			),
		),
	];
};

test.describe("The look of an action by its role on the four products", () => {
	for (const product of Object.keys(PAGES)) {
		const rule =
			product === "cloudforest"
				? "one face and ink for each role, with the approved edge on each danger action"
				: "one face, ink and edge for each role it shows, the three roles apart";
		test(`gives ${product} ${rule}`, () => {
			const shown = ROLES.filter((role) => looksOf(product, role).length > 0);
			assert.ok(shown.includes("quiet"), `${product} shows a quiet action`);
			for (const role of shown)
				assert.equal(
					looksOf(product, role).length,
					1,
					`${product} ${role}: ${looksOf(product, role).join(" / ")}`,
				);
			if (product === "cloudforest") {
				const danger = seen[product].actions.filter(
					(action) => action.role === "danger",
				);
				assert.deepEqual(
					danger.map(({ address, name, edge }) => [address, name, edge]),
					Object.entries(FOREST_DANGER_ACTIONS).map(
						([address, [name, edge]]) => [address, name, edge],
					),
				);
			}
			const grounds = new Map();
			for (const { role, seenFace, address, name } of seen[product].actions) {
				const owner = grounds.get(seenFace);
				if (owner)
					assert.equal(
						role,
						owner.role,
						`${product}: ${name} at ${address} shares ${owner.name}’s ground ${seenFace}`,
					);
				else grounds.set(seenFace, { role, name });
			}
		});
	}

	test("gives Cloud Balloon all three roles, and the same main look to its Start, Next question, retry and summit actions", () => {
		for (const role of ROLES)
			assert.equal(looksOf("cloudballoon", role).length, 1, role);
		const mains = seen.cloudballoon.actions.filter(
			(action) => action.role === "main",
		);
		assert.ok(
			mains.length >= MAIN_ACTIONS_OF_BALLOON,
			`main actions seen: ${mains.map((action) => action.name).join(", ")}`,
		);
		const danger = new Set(
			seen.cloudballoon.actions
				.filter((action) => action.role === "danger")
				.map((action) => action.name),
		);
		assert.deepEqual(
			[...danger].sort((first, second) => {
				const firstText = String(first);
				const secondText = String(second);
				return Number(firstText > secondText) - Number(firstText < secondText);
			}),
			["Leave quiz"],
		);
	});

	for (const product of Object.keys(PAGES)) {
		test(`keeps a quiet action of ${product} distinct from its source chips by the painted face and edge`, () => {
			assert.ok(
				seen[product].sources.length > 0,
				`${product} shows a source link`,
			);
			const quiet = seen[product].actions.filter(
				(action) => action.role === "quiet",
			);
			assert.ok(quiet.length > 0);
			for (const action of quiet)
				for (const link of seen[product].sources) {
					const label = `${action.name} at ${action.address}`;
					if (
						product !== "cloudsoup" ||
						action.name !== "Close" ||
						action.address !== "index.html?dialog=about"
					) {
						assert.notEqual(action.seenFace, link.seenFace, label);
						continue;
					}
					if (action.seenFace !== link.seenFace) continue;
					assert.ok(action.height > link.height, label);
					assert.notDeepEqual(
						[action.radius, action.outline, action.edge],
						[link.radius, link.outline, link.edge],
					);
				}
		});
	}
});
