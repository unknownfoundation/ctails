import assert from "node:assert/strict";
import { it } from "node:test";
import {
	parseCssValue,
	parseLexemes,
	parseLiteralValue,
} from "../../../../shared/syntax/read-lexemes.mjs";
import { parseScript } from "../../../../shared/syntax/read-program.mjs";

const DECIMAL_DIGITS_PATTERN = /^\d+$/;

it("reads a lexer pattern with escaped delimiters and finds the raw number on the next line", () => {
	const pattern = String.raw`const pattern = /source\/[\/\\]\d{37}/;`;
	const source = `${pattern}\nconst wait = delay * 40;\n`;
	const tokens = parseLexemes(source);
	assert.deepEqual(
		tokens.filter(({ kind }) => kind === "regexp"),
		[
			{
				kind: "regexp",
				value: pattern.slice(pattern.indexOf("/"), -1),
				line: 1,
			},
		],
	);
	assert.deepEqual(
		tokens.filter(({ value }) => DECIMAL_DIGITS_PATTERN.test(value)),
		[{ kind: "code", value: "40", line: 2 }],
	);
	assert.equal(
		parseLexemes(pattern).some(({ value }) =>
			DECIMAL_DIGITS_PATTERN.test(value),
		),
		false,
	);
	assert.doesNotThrow(() => parseScript(source, "source.mjs"));
});

it("keeps a template slot's tokens and the line that follows it", () => {
	const tokens = [];
	assert.doesNotThrow(() => {
		tokens.push(
			...parseLexemes(`"before";\n\`head\${\n"slot"}tail\`\n"after"`),
		);
	});
	assert.deepEqual(
		tokens.filter(({ kind }) => kind === "text").map(({ line }) => line),
		[1, 2, 4],
	);
	assert.deepEqual(tokens[2]?.slots, [
		{
			mark: ["\0", "0", "\0"].join(""),
			tokens: [
				{
					kind: "text",
					value: "slot",
					slots: [],
					pieces: [{ start: 19, value: "slot" }],
					line: 3,
				},
			],
		},
	]);
});

it("names comment text and locations without treating division as a regexp", () => {
	const comments = [];
	const source =
		"// lead\nconst ratio = left / right / other; /* note */\n(a) / b / c;";
	const tokens = parseLexemes(source, (...fields) => comments.push(fields));
	assert.deepEqual(comments, [
		["// lead", 1, 0],
		["/* note */", 2, 44],
	]);
	assert.equal(tokens.filter(({ value }) => value === "/").length, 4);
	assert.deepEqual(
		tokens.filter(({ kind }) => kind === "regexp"),
		[],
	);
});

it("still recognizes a regexp statement after a control condition", () => {
	const tokens = parseLexemes("if (ready) /pattern/.test(input);");
	assert.deepEqual(
		tokens.filter(({ kind }) => kind === "regexp"),
		[{ kind: "regexp", value: "/pattern/", line: 1 }],
	);
});

it("decodes escaped source words and drops a continued line", () => {
	const text = `${String.raw`\u{1f331}\u0041\x42\103`}\\\n${String.raw`\t\X`}`;
	assert.equal(parseLiteralValue(text), "🌱ABC\tX");
});

it("decodes CSS escapes and replaces surrogate and zero code points", () => {
	assert.equal(parseCssValue(String.raw`\61 \62\D800 \0 \!`), "ab��!");
});
