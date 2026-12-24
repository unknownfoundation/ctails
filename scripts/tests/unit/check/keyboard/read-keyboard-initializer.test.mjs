import assert from "node:assert/strict";
import { it } from "node:test";
import { readKeyboardInitializer } from "../../../../check/keyboard/read-keyboard-initializer.mjs";

const ENTRY = "src/site/features/register/register.mjs";

const MANAGER = "src/site/features/register/managers/register-start.mjs";

const reexport = `
	import { startRegister } from "./managers/register-start.mjs";
	export { startRegister as initializeRegister };
`;

it("follows the register's public initializer to its actual declaration", () => {
	const initialization = readKeyboardInitializer(ENTRY, reexport, (path) =>
		path === MANAGER ? "export function startRegister() {}" : undefined,
	);
	assert.deepEqual(
		[
			initialization.name,
			initialization.declaration.id.name,
			initialization.module,
		],
		["initializeRegister", "startRegister", MANAGER],
	);
});

it("requires the initializer's defining module to belong to the startup selection", () => {
	assert.equal(
		readKeyboardInitializer(ENTRY, reexport, () => undefined),
		undefined,
	);
});

it("distinguishes the page initializer from a later lifecycle start", () => {
	const source =
		"export function startRegisterPage() {} export function startLiveCounts() {}";
	assert.equal(
		readKeyboardInitializer(ENTRY, source, () => undefined).name,
		"startRegisterPage",
	);
});

it("follows a public initializer defined as a const arrow", () => {
	const initialization = readKeyboardInitializer(ENTRY, reexport, (path) =>
		path === MANAGER ? "export const startRegister = () => true;" : undefined,
	);
	assert.deepEqual(
		[
			initialization?.name,
			initialization?.declaration.id.name,
			initialization?.module,
			initialization?.declaration.body.type,
		],
		["initializeRegister", "startRegister", MANAGER, "Literal"],
	);
});
