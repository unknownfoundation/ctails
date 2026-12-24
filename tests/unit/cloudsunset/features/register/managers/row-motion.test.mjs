import { FLIP_ROW_COUNT } from "../../../../../../src/cloudsunset/features/register/config/register-layout.mjs";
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

test("only sixteen following rows contribute to a disclosure’s motion", (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	const row = page.select("old-service");
	const list = row.parentElement.parentElement;
	for (let index = 0; index < 17; index += 1)
		list.append(page.document.createElement("li"));
	assert.equal(measureFollowingRows(row, true).followingRows.length, 16);
});

test("row motion keeps its sixteen-row limit", () => {
	assert.equal(FLIP_ROW_COUNT, 16);
});
