import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ruleBook } from "../../../../src/cloudforest/build/content/page-data.mjs";
import { forestControl } from "../../shared/support/addresses/measure-forest-control.mjs";

const PAUSED_END = "#cover [data-paused-tool=end]";

const visibleWords = (selector, { step, phase } = {}) => {
	const read = (element) => {
		if (element.nodeType === Node.TEXT_NODE) return element.textContent;
		if (element.matches("[hidden], script, style, svg, .visually-hidden"))
			return "";
		if (step && element.dataset.pageOf && element.dataset.pageOf !== step)
			return "";
		if (
			phase &&
			element.dataset.in &&
			!element.dataset.in.split(" ").includes(phase)
		)
			return "";
		return [...element.childNodes].map(read).join(" ");
	};
	return read(document.querySelector(selector));
};

const forestPage = (page, built) => {
	const { read, until, clean } = page;
	const waitForStartup = async (setupPage) => {
		await until(
			(setupScreen) =>
				!document.documentElement.hasAttribute("data-opening-table") &&
				(!setupScreen ||
					document.querySelector("#set:not([hidden])")?.dataset.page ===
						setupScreen),
			"Forest startup did not settle",
			setupPage,
		);
		assert.equal(
			await read(
				() =>
					!document.querySelector(".page-notice[data-kind=error]:popover-open"),
			),
			true,
			"Forest showed a part error",
		);
	};
	const open = async (query = "", { file = "index.html", storage } = {}) => {
		await page.open(pathToFileURL(join(built, file)).href + query, storage);
		if (file !== "index.html") return;
		const params = new URLSearchParams(query);
		const step = Number(params.get("step"));
		const game = params.get("game");
		const unknownGame = game && !Object.hasOwn(ruleBook.games, game);
		const setupPage =
			step > 1 && !unknownGame ? String(Math.min(2, step - 1)) : null;
		await waitForStartup(setupPage);
	};
	const reload = async () => {
		await page.reload();
		await waitForStartup(null);
	};
	const active = async (selector) => {
		const element = await read(forestControl, selector, "read");
		assert.ok(element, `Expected an active ${selector}`);
		return element;
	};
	const click = async (selector) => {
		await until(
			forestControl,
			`Expected an enabled ${selector}`,
			selector,
			"click",
		);
	};
	const focus = async (selector) => {
		await until(
			forestControl,
			`Expected to focus ${selector}`,
			selector,
			"focus",
		);
	};
	const press = async (selector, ready, ...args) => {
		await focus(selector);
		await click(selector);
		await until(ready, `No successor for ${selector}`, ...args);
	};
	const endWith = async (selector) => {
		await focus(selector);
		await click(selector);
		await page.untilNavigation(
			"document.activeElement?.id==='setup-heading'",
			"End game did not focus Choose a game",
		);
	};
	const endFromPause = () => endWith(PAUSED_END);
	const leaveFromConfirmation = () => endWith("#leave .leave-button");
	return {
		open,
		reload,
		read,
		until,
		clean,
		endFromPause,
		leaveFromConfirmation,
		expectConsoleError: page.expectConsoleError,
		setScripts: page.setScripts,
		pointer: page.pointer,
		key: page.key,
		active,
		click,
		focus,
		press,
		words: (selector, options = {}) => read(visibleWords, selector, options),
	};
};

export { forestPage, PAUSED_END };
