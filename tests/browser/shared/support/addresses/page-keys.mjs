// Drive the same mapped keys using each product's registered addresses.
import assert from "node:assert/strict";
import { reachedState } from "./registered.mjs";

const prepareCases = ({ url, product, address }) => {
	const cases = [];
	const check = (name, run) => {
		cases.push({ name, run });
	};
	const query = new URL(url).searchParams;
	const about = ABOUT.get(product);
	if (query.get("dialog") === "about" && about) {
		check("Space closes About", async (page) => {
			await page.key(" ");
			await page.until(
				(selector) => !document.querySelector(selector).open,
				"Space did not close the reading window",
				about,
			);
		});
		check("Escape closes About", async (page, view) => {
			await page.open(url);
			await page.until(
				reachedState,
				"the reading window did not reopen",
				product,
				address,
				view.mobile,
			);
			await page.key("Escape");
			await page.until(
				(selector) => !document.querySelector(selector).open,
				"Escape did not close the reading window",
				about,
			);
		});
	}
	if (product === "cloudballoon" && query.get("pause") === "tab-hidden") {
		check("Escape closes the return window", async (page) => {
			await page.key("Escape");
			await page.until(
				() => !document.querySelector("#dialog-away").open,
				"Escape did not close the return window",
			);
		});
	}
	if (
		product === "cloudballoon" &&
		query.get("screen") === "setup" &&
		!query.has("loading") &&
		!query.has("dialog") &&
		!query.has("pause")
	) {
		check("Space selects the focused quiz time", async (page) => {
			const selector =
				'#dialog-set input[name="time"]:not(:checked):not(:disabled)';
			const choice = await page.read((targetSelector) => {
				const radio = document.querySelector(targetSelector);
				radio?.focus();
				return radio?.value;
			}, selector);
			assert.ok(choice, "the quiz setup has an unchecked native time control");
			await page.key(" ");
			await page.until(
				(value) =>
					document.querySelector("#dialog-set").open &&
					document.querySelector('#dialog-set input[name="time"]:checked')
						?.value === value,
				"Space did not select the native quiz time control",
				choice,
			);
		});
	}
	if (
		product === "cloudballoon" &&
		["right", "wrong", "time-up"].includes(query.get("state")) &&
		!query.has("dialog")
	) {
		check("Space advances the answered question", async (page) => {
			const asked = Number(query.get("question-number"));
			const perfect =
				query.get("earlier-answers") === "all-right" &&
				query.get("state") === "right";
			await page.key(" ");
			await page.until(
				(position, allRight) => {
					const world = document.querySelector(".world");
					const length = Number(world.style.getPropertyValue("--steps"));
					if (!Number.isInteger(length) || length < 1) return false;
					if (position === length)
						return world.dataset.state === (allRight ? "summit" : "end");
					return world.dataset.state === "question";
				},
				"Space did not advance the answered quiz question",
				asked,
				perfect,
			);
		});
	}
	if (
		product === "cloudballoon" &&
		query.get("screen") === "report" &&
		query.get("earlier-answers") === "all-right"
	) {
		check("Space starts a new quiz from the summit", async (page) => {
			await page.key(" ");
			await page.until(
				() => document.querySelector(".world").dataset.state === "question",
				"Space did not start a new quiz",
			);
		});
	}
	return { cases, check, query };
};

const checkProductCloudballoonQueryGetState = ({
	product,
	query,
	check,
	address,
	url,
}) => {
	if (
		product === "cloudballoon" &&
		query.get("screen") === "report" &&
		query.get("earlier-answers") !== "all-right"
	) {
		check("Space starts a new quiz from the report", async (page) => {
			await page.key(" ");
			await page.until(
				() => document.querySelector(".world").dataset.state === "question",
				"Space did not start a new quiz",
			);
		});
	}
	if (address === "cloudforest/index.html") {
		check("Enter on a game opens the first setting", async (page) => {
			await openForestSetupByKey(
				page,
				"last-card",
				"the first setting did not open",
			);
		});
		check("Space takes Next on the first Set the table page", async (page) => {
			await page.key(" ");
			await waitForForestSetupStep(
				page,
				"2",
				"Space did not take Next on the first Set the table page",
			);
		});
	}
	if (
		product === "cloudforest" &&
		address ===
			"cloudforest/index.html?screen=table&game=last-card&state=question&pause=pressed"
	) {
		check("Escape resumes play and pauses it again", async (page, view) => {
			await page.key("Escape");
			await page.until(
				() => document.querySelector("#table").dataset.cover === "",
				"Escape did not resume play",
			);
			await page.key("Escape");
			await page.until(
				() => document.querySelector("#table").dataset.cover === "paused",
				"Escape did not pause play",
			);
			await page.open(url);
			await page.until(
				reachedState,
				"the pause fixture did not reopen",
				product,
				address,
				view.mobile,
			);
		});
		check("Enter wakes the paused owl", async (page) => {
			await page.key("Enter");
			assert.ok(
				await page.read(() =>
					Boolean(document.querySelector('#cover [data-owl-mood="wake"]')),
				),
				"Enter did not wake the paused owl",
			);
		});
		check("Space resumes the paused table", async (page) => {
			await page.key(" ");
			await page.until(
				() => !document.querySelector("#table").dataset.cover,
				"Space did not resume play",
			);
		});
	}
	if (
		address ===
		"cloudforest/index.html?screen=table&game=last-card&state=suit-choice"
	) {
		check("Escape leaves the suit choice open", async (page) => {
			await page.key("Escape");
			assert.equal(
				await page.read(
					() => document.querySelector("#table").dataset.gameState,
				),
				"suit",
				"Escape dismissed the suit choice",
			);
		});
	}
};

const ABOUT = new Map([
	["cloudsoup", "#about"],
	["cloudballoon", "#dialog-about"],
	["cloudforest", "#about"],
	["cloudsunset", "#about"],
]);

export const waitForForestSetupStep = (page, step, failure) =>
	page.until(
		(expected) =>
			document.querySelector("#set:modal")?.dataset.page === expected,
		failure,
		step,
	);

export const openForestSetupByKey = async (page, game, failure) => {
	await page.read(
		(kind) => document.querySelector(`.game-open[data-game="${kind}"]`).focus(),
		game,
	);
	await page.key("Enter");
	await waitForForestSetupStep(page, "1", failure);
};

export const pageKeyCases = ({ product, address, url }) => {
	const { cases, check, query } = prepareCases({ url, product, address });
	checkProductCloudballoonQueryGetState({
		product,
		query,
		check,
		address,
		url,
	});
	if (product === "cloudsoup" && address === "cloudsoup/storage/index.html") {
		check("Space keeps native reading-page scrolling", async (page) => {
			const spaceAvailable = await page.read(() => {
				window.__pageSpace = null;
				document.addEventListener(
					"keydown",
					(event) => {
						window.__pageSpace = !event.defaultPrevented;
					},
					{ once: true },
				);
				return document.scrollingElement.scrollHeight > innerHeight;
			});
			await page.key(" ");
			assert.equal(
				await page.read(() => window.__pageSpace),
				true,
				"the reading page consumed Space",
			);
			if (spaceAvailable)
				await page.until(
					() => scrollY > 0,
					"Space did not scroll the reading page",
				);
		});
	}
	return cases;
};
