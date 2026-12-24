// The schema command observes real file identity before replacing its destination.
import assert from "node:assert/strict";
import {
	linkSync,
	readFileSync,
	renameSync,
	rmSync,
	symlinkSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { after, before, it } from "node:test";
import { runSchemaCommand } from "../../../../build/schema/schema.mjs";
import { buildTestScratch } from "../../../../shared/testing/test-scratch.mjs";

const SCHEMA_DESTINATION_ALIASES_THE_INPUT_PATTERN =
	/schema destination aliases the input/;

const CARDS = '[{"card":"table"}]\n';

let root;

let input;

let output;

before(() => {
	root = buildTestScratch("schema-destination-");
	input = join(root, "cards.json");
	output = join(root, "cards.schema.json");
	writeFileSync(input, CARDS);
});

after(() => {
	if (root) rmSync(root, { force: true, recursive: true });
});

const checkLinkedDestination = (link) => {
	link(input, output);
	try {
		const refused = runSchemaCommand([input]);
		assert.equal(refused.code, 1, refused.line);
		assert.match(refused.line, SCHEMA_DESTINATION_ALIASES_THE_INPUT_PATTERN);
		assert.equal(readFileSync(input, "utf8"), CARDS);
		assert.equal(readFileSync(output, "utf8"), CARDS);
	} finally {
		unlinkSync(output);
	}
	writeFileSync(output, "{}\n");
	try {
		const written = runSchemaCommand([input]);
		assert.equal(written.code, 0, written.line);
		assert.equal(readFileSync(input, "utf8"), CARDS);
		assert.equal(
			JSON.parse(readFileSync(output, "utf8")).items.properties.card.type,
			"string",
		);
	} finally {
		unlinkSync(output);
	}
};

for (const [name, link] of [
	["symbolic link", symlinkSync],
	["hard link", linkSync],
]) {
	it(
		`refuses a schema destination that is a ${name} to the input and accepts a regular destination`,
		checkLinkedDestination.bind(undefined, link),
	);
}

it("refuses when the input is a symbolic link to the schema destination", () => {
	renameSync(input, output);
	symlinkSync(output, input);
	try {
		const refused = runSchemaCommand([input]);
		assert.equal(readFileSync(input, "utf8"), CARDS);
		assert.equal(readFileSync(output, "utf8"), CARDS);
		assert.equal(refused.code, 1);
		assert.match(refused.line, SCHEMA_DESTINATION_ALIASES_THE_INPUT_PATTERN);
	} finally {
		unlinkSync(input);
		renameSync(output, input);
	}
});
