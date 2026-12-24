import assert from "node:assert/strict";
import test from "node:test";
import { bindRegisterFocus } from "../../../../../../src/cloudsunset/features/register/managers/focus.mjs";
import { setupRegister } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("a pointer focus on search keeps the caret without a keyboard ring", (t) => {
	const page = setupRegister(t);
	bindRegisterFocus(() => false);
	const field = page.select("find-input");
	page.emit(field, "focus");
	assert.equal(field.hasAttribute("data-quiet-focus"), true);
	page.emit(field, "blur");
	assert.equal(field.hasAttribute("data-quiet-focus"), false);
});
