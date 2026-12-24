import assert from "node:assert/strict";
import test from "node:test";
import { startRegisterPage } from "../../../../../../src/cloudsunset/features/register/register.mjs";
import {
	buildRetirementQuestionIndex,
	applyRetirementQuestions,
} from "../../../../../../src/cloudsunset/features/register/managers/web-search.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

const OLD_SERVICE_ENDS_JAN_PATTERN = /Old Service.*ends 4 Jan 2027/;

const OLD_SERVICE_ENDED_JAN_PATTERN = /Old Service.*ended 4 Jan 2027/;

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
	assert.match(ahead, OLD_SERVICE_ENDS_JAN_PATTERN);
	assert.match(ended, OLD_SERVICE_ENDED_JAN_PATTERN);
});
