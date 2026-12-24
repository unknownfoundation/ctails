import assert from "node:assert/strict";
import test from "node:test";
import {
	paintPassedGroup,
	paintEntryGroup,
	paintVersionsAhead,
} from "../../../../../../src/cloudsunset/features/register/views/group-state.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("moving a supplied row exposes an originally empty subgroup", (t) => {
	const page = registerFixture(t);
	const section = page.select("versions-ahead");
	const row = page.select("old-service").parentElement;
	section.setAttribute("data-no-time", "");
	paintEntryGroup(
		{ section, list: section.querySelector(".rows") },
		[row],
		false,
	);
	assert.equal(section.contains(row), true);
	assert.equal(section.hasAttribute("data-no-time"), false);
});

test("hiding Ended by closes its native disclosure", (t) => {
	const page = registerFixture(t);
	const gone = page.find(".gone-by");
	gone.hidden = false;
	gone.open = true;
	paintPassedGroup({
		target: gone,
		label: gone.querySelector("summary"),
		visible: false,
		isOpen: false,
		words: "0 ended by 4 Jan 2027",
	});
	assert.deepEqual(
		[gone.hidden, gone.open, gone.querySelector("summary").textContent],
		[true, false, "0 ended by 4 Jan 2027"],
	);
});

test("the version plate shows the supplied month range in its urgency", (t) => {
	const page = registerFixture(t);
	const target = page.select("versions-ahead");
	paintVersionsAhead(target, "March to April 2027", "mid");
	assert.deepEqual(
		[
			target.querySelector(".entry-group-when").textContent,
			target.dataset.soon,
		],
		["March to April 2027", "mid"],
	);
});
