import assert from "node:assert/strict";
import test from "node:test";
import {
	startFollowingRowsMotion,
	measureFollowingRows,
} from "../../../../../../src/cloudsunset/features/register/managers/row-motion.mjs";
import { startRegisterPage } from "../../../../../../src/cloudsunset/features/register/register.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("a disclosure measures only following rows and cleans up on the next frame", (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	const row = page.select("old-service");
	const following = page.select("new-service").parentElement;
	let top = 31;
	following.getBoundingClientRect = () => ({ top });
	const css = new Map();
	following.style.setProperty = (name, value) => css.set(name, value);
	const motion = measureFollowingRows(row, true);
	top = 46;
	startFollowingRowsMotion(motion);
	assert.deepEqual([...css], [["--flip", "-15px"]]);
	assert.equal(following.classList.contains("is-flip"), true);
	page.frames.shift()();
	assert.equal(following.classList.contains("is-flip"), false);
});

test("an unanimated disclosure sees no following rows", (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	assert.deepEqual(measureFollowingRows(page.select("old-service"), false), {
		followingRows: [],
		before: [],
	});
});

test("a reduced-motion disclosure keeps following rows in their arrived position", (t) => {
	const page = registerFixture(t, { reducedMotion: true });
	startRegisterPage(page.settings, undefined, page.browser);
	const motion = measureFollowingRows(page.select("old-service"), true);
	assert.deepEqual(motion, { followingRows: [], before: [] });
	startFollowingRowsMotion(motion);
	assert.equal(page.frames.length, 0);
});

test("a single frame schedules the cleanup only after the layout has been flushed", (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	const checks = [];
	Object.defineProperty(page.document.body, "offsetWidth", {
		get() {
			checks.push("layout");
			return 0;
		},
	});
	const target = page.select("new-service").parentElement;
	startFollowingRowsMotion({ followingRows: [target], before: [0] });
	assert.deepEqual(checks, ["layout"]);
	assert.equal(page.frames.length, 1);
});

test("all visible following rows move on a tall page and rows outside it stay still", (t) => {
	const page = registerFixture(t);
	page.browser.innerHeight = 1200;
	startRegisterPage(page.settings, undefined, page.browser);
	const row = page.select("old-service");
	const list = row.parentElement.parentElement;
	for (let index = 0; index < 17; index += 1)
		list.append(page.document.createElement("li"));
	const following = [...list.children].slice(1);
	let shift = 0;
	following.forEach((element, index) => {
		element.getBoundingClientRect = () => ({ top: 100 + 60 * index + shift });
	});
	const motion = measureFollowingRows(row, true);
	shift = 100;
	startFollowingRowsMotion(motion);
	assert.equal(following[16].classList.contains("is-flip"), true);
	assert.equal(following[17].classList.contains("is-flip"), true);
	page.frames.shift()();
	shift = 1200;
	const offscreen = measureFollowingRows(row, true);
	shift = 1300;
	startFollowingRowsMotion(offscreen);
	assert.equal(
		following.some((element) => element.classList.contains("is-flip")),
		false,
	);
});
