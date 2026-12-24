import assert from "node:assert/strict";
import test from "node:test";
import { startRegisterPage } from "../../../../../../src/cloudsunset/features/register/register.mjs";
import {
	buildRetirementQuestionIndex,
	applyRetirementQuestions,
} from "../../../../../../src/cloudsunset/features/register/managers/web-search.mjs";
import { registerFixture } from "../../../../../support/cloudsunset/register-fixture.mjs";

test("the ready link follows the newly painted day status", (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	buildRetirementQuestionIndex();
	const row = page.select("old-service");
	const link = row.querySelector("[data-web-search]");
	applyRetirementQuestions(2);
	const ahead = new URL(link.getAttribute("href")).searchParams.get("q");
	row.querySelector(".date-label").textContent = "ended";
	applyRetirementQuestions(3);
	const ended = new URL(link.getAttribute("href")).searchParams.get("q");
	assert.match(ahead, /Old Service.*ends 4 Jan 2027/);
	assert.match(ended, /Old Service.*ended 4 Jan 2027/);
});
