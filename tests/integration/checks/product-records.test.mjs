// Plant faults in a staged copy and invoke the same runner used for the installed products.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	cpSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { copySourceFolder, resolveSourcePath } from "../../lib/roots.mjs";

const site = fileURLToPath(new URL("../../../", import.meta.url));
const all = fileURLToPath(
	new URL("../../../scripts/check/all.mjs", import.meta.url),
);
const products = ["cloudballoon", "cloudforest", "cloudsoup", "cloudsunset"];
const soup = "data/cloudsoup/";
const balloon = "data/cloudballoon/";
const forest = "data/cloudforest/";
const sunset = "data/cloudsunset/";
const INSTALLED_FILE_COUNT = 88;
const INSTALLED_SCHEMA_COUNT = 43;
const BALLOON_INVENTORY = { files: 22, schemas: 7 };
const FOREST_INVENTORY = { files: 20, schemas: 20 };
const SOUP_INVENTORY = { files: 37, schemas: 7 };
const SUNSET_INVENTORY = { files: 9, schemas: 9 };
const MAX_OUTPUT = 16 * 1024 * 1024;
const NON_STRING_CHOICE_ID = 17;
const BELOW_MINIMUM_CHOICES = 2;
const ABOVE_MAXIMUM_CHOICES = 5;
const AFTER_LAST_GALLERY_CHOICE = 3;
const UNSUPPORTED_CHOICE_VERSION = 77;
const FULL_DECK_COUNT = 1250;
const COUNT_WITHOUT_FINDINGS =
	/product-records: 88 data files read, 43 schemas read, .*\b0 findings/;

function check(root, ...scope) {
	const result = spawnSync(
		process.execPath,
		[all, "--check=product-records", "--root=" + root, ...scope],
		{
			encoding: "utf8",
			maxBuffer: MAX_OUTPUT,
		},
	);
	assert.ifError(result.error);
	return result;
}

function clean(result) {
	assert.equal(result.status, 0, result.stdout + result.stderr);
	assert.match(result.stdout, COUNT_WITHOUT_FINDINGS);
	assert.match(result.stdout.trimEnd(), /all: 1 checks run, 0 failed$/);
}

describe("product records on installed and staged products", () => {
	let staged;
	before(() => {
		staged = mkdtempSync(join(tmpdir(), "product-records-stage-"));
		for (const product of products) {
			const app = "src/" + product;
			copySourceFolder("data/" + product, join(staged, "data", product));
			for (const name of ["config", "pages.json"]) {
				if (name === "pages.json") {
					cpSync(resolveSourcePath(join(app, name)), join(staged, app, name));
				} else copySourceFolder(join(app, name), join(staged, app, name));
			}
		}
		copySourceFolder("src/shared/assets", join(staged, "src/shared/assets"));
	});
	after(() => {
		if (staged) rmSync(staged, { recursive: true, force: true });
	});

	function withRecordEdit(file, edit, verify) {
		withFileEdit(
			file,
			(original) => {
				const value = JSON.parse(original);
				edit(value);
				return JSON.stringify(value);
			},
			verify,
		);
	}

	function withFileEdit(file, edit, verify) {
		const path = join(staged, file);
		const original = readFileSync(path, "utf8");
		try {
			writeFileSync(path, edit(original));
			verify(check(staged));
		} finally {
			writeFileSync(path, original);
		}
	}

	function plant(file, edit, diagnostic, findingFile = file) {
		withRecordEdit(file, edit, (result) => {
			assert.equal(result.status, 1, result.stdout + result.stderr);
			const lines = result.stdout
				.split("\n")
				.filter((line) =>
					line.startsWith("product-records: " + findingFile + ":"),
				);
			for (const pattern of [diagnostic].flat()) {
				assert.ok(
					lines.some((line) => pattern.test(line)),
					"missing " + pattern + "\n" + result.stdout + result.stderr,
				);
			}
			assert.match(result.stdout.trimEnd(), /all: 1 checks run, 1 failed$/);
		});
	}

	test("DC.06 and DC.08 the ordinary check runner reads all installed and staged records", () => {
		clean(check(site));
		clean(check(staged));
	});

	for (const [rule, edit, diagnostic] of [
		[
			"a nested string cannot be a number",
			(value) => {
				value.questions[0].choices[0].id = NON_STRING_CHOICE_ID;
			},
			/\.choices\[0\]\.id: is integer, the schema says string/,
		],
		[
			"a present statement must have its pointer",
			(value) => {
				delete value.questions.find((q) => q.choices[0].statement).choices[0]
					.statement.pointer;
			},
			/\.choices\[0\]\.statement: lacks "pointer"/,
		],
		[
			"a nested choice accepts only declared keys",
			(value) => {
				value.questions[0].choices[0].extra = true;
			},
			/\.choices\[0\]: holds "extra"/,
		],
		[
			"a question kind must be in the schema enum",
			(value) => {
				value.questions[0].kind = "where";
			},
			/\.kind: "where" is not one of/,
		],
		[
			"choices require at least three items",
			(value) => {
				value.questions[0].choices.length = BELOW_MINIMUM_CHOICES;
			},
			/\.choices: holds 2 items, the schema asks for at least 3/,
		],
		[
			"choices allow at most four items",
			(value) => {
				const choices = value.questions[0].choices;
				while (choices.length < ABOVE_MAXIMUM_CHOICES) choices.push(choices[0]);
			},
			/\.choices: holds 5 items, the schema allows at most 4/,
		],
		[
			"a thread card has exactly one scope",
			(value) => {
				value.questions[0].thread[0].card.term = "ami";
			},
			/\.thread\[0\]\.card: matches none of the 2 alternatives/,
		],
	]) {
		test("DC.02 " + rule, () =>
			plant(balloon + "areas/storage.json", edit, diagnostic),
		);
	}

	test("DC.01 and DC.02 every installed payload is validated by its paired schema", () => {
		const files = products.flatMap((product) => {
			const prefix = "data/" + product + "/";
			return readdirSync(join(staged, prefix), { recursive: true })
				.filter(
					(name) =>
						name.endsWith(".json") &&
						!name.startsWith("schemas/") &&
						!(product === "cloudforest" && name.startsWith("content/")),
				)
				.map((name) => prefix + name);
		});
		assert.equal(files.length, INSTALLED_FILE_COUNT);
		const originals = new Map(
			files.map((file) => [file, readFileSync(join(staged, file))]),
		);
		try {
			for (const file of files) writeFileSync(join(staged, file), "null");
			const result = check(staged);
			assert.equal(result.status, 1, result.stdout + result.stderr);
			const findings = result.stdout.split("\n");
			for (const file of files)
				assert.ok(
					findings.some((line) =>
						line.startsWith("product-records: " + file + ": $: is null,"),
					),
					file,
				);
			assert.ok(
				findings.some((line) =>
					line.startsWith(
						"product-records: " +
							INSTALLED_FILE_COUNT +
							" data files read, " +
							INSTALLED_SCHEMA_COUNT +
							" schemas read,",
					),
				),
			);
		} finally {
			for (const [file, original] of originals)
				writeFileSync(join(staged, file), original);
		}
	});

	test("DC.03 the staged deck accepts version 2 with two named right choices", () => {
		const file = join(staged, forest, "deck/cards.json");
		const original = readFileSync(file);
		try {
			const cards = JSON.parse(original);
			const card = cards[0];
			const [first, second] = card.wrong;
			const labels = card.choiceLabels;
			Object.assign(card, {
				choiceVersion: 2,
				right: ["api-gateway", "gateway-service"],
				wrong: ["load-balancer", "appsync"],
				choiceLabels: {
					"api-gateway": labels.answer,
					"gateway-service": "API Gateway",
					"load-balancer": labels[first],
					appsync: labels[second],
				},
			});
			writeFileSync(file, JSON.stringify(cards));
			clean(check(staged));
		} finally {
			writeFileSync(file, original);
		}
	});

	test("DC.03 version 1 allows an explicitly named single answer", () => {
		const file = join(staged, forest, "deck/cards.json");
		const original = readFileSync(file);
		try {
			const cards = JSON.parse(original);
			const first = cards[0];
			first.right = ["api-gateway"];
			first.choiceLabels["api-gateway"] = first.choiceLabels.answer;
			delete first.choiceLabels.answer;
			writeFileSync(file, JSON.stringify(cards));
			clean(check(staged));
		} finally {
			writeFileSync(file, original);
		}
	});

	test("DC.03 a thread may cite a card from a different area", () => {
		const parts = readdirSync(join(staged, balloon, "areas")).map((file) =>
			JSON.parse(readFileSync(join(staged, balloon, "areas", file))),
		);
		assert.ok(
			parts.some((part) =>
				part.questions.some((question) =>
					question.thread.some((line) => line.card.area !== part.id),
				),
			),
		);
		clean(check(staged));
	});

	for (const [position, label, subject, pointer] of [
		[
			1,
			"a wrong choice cannot name another service",
			"amazon-efs",
			"amazon-s3/definition-11",
		],
		[
			1,
			"a wrong choice cannot name another part of the same service",
			"amazon-s3/s3-intelligent-tiering",
			"amazon-s3/definition-11",
		],
		[
			0,
			"a right choice cannot name another part of the same service",
			"amazon-s3/s3-standard",
			"amazon-s3/definition-12",
		],
	]) {
		test("DC.03 F01 " + label, () => {
			plant(
				balloon + "areas/storage.json",
				(area) => {
					area.questions[1].choices[position].subject = subject;
				},
				new RegExp(
					`\\$\\.questions\\[1\\]\\.choices\\[${position}\\]\\.subject: subject must own statement ${pointer} \\(expected`,
				),
			);
		});
	}

	function addTermQuestion(area) {
		const source = JSON.parse(
			readFileSync(
				join(staged, soup, "areas/application-integration.json"),
				"utf8",
			),
		);
		const question = structuredClone(area.questions.at(-1));
		const checkedOn = question.thread[0].checked_on;
		const terms = ["amqp", "fifo", "stomp"].map((id) =>
			source.terms.find((term) => term.id === id),
		);
		const address = (id) => "terms/application-integration/" + id;
		Object.assign(question, {
			id: "broker-messaging-term",
			group: "terms/application-integration.json",
			field: "cloudballoon/terms/application-integration.json#questions[0]",
			family: "term",
			services: [],
			rests_on: [address("amqp")],
			choices: terms.map(({ id, name, definition }, position) => ({
				id: "broker-messaging-term-" + id,
				is_right: position === 0,
				text: name.text,
				subject: id,
				statement: { pointer: address(id), text: definition.text },
				difference: null,
				facts: [],
			})),
			thread: terms.map(({ id, quotes }) => ({
				card: { area: "application-integration", term: id },
				pointer: address(id),
				pages: [quotes[0].href],
				checked_on: checkedOn,
			})),
		});
		area.questions.push(question);
		return question;
	}

	test("DC.03 F01 a term choice may cite its own definition", () => {
		withRecordEdit(
			balloon + "areas/application-integration.json",
			addTermQuestion,
			clean,
		);
	});

	test("DC.03 F01 a term choice cannot take the subject of another existing term", () => {
		plant(
			balloon + "areas/application-integration.json",
			(area) => {
				addTermQuestion(area).choices[0].subject = "fifo";
			},
			/\$\.questions\[56\]\.choices\[0\]\.subject: subject must own statement terms\/application-integration\/amqp \(expected "amqp"\)$/,
		);
	});

	test("DC.03 F02 a Balloon answer may cite another thread line when its own has no pages", () => {
		withRecordEdit(
			balloon + "areas/storage.json",
			(area) => {
				area.questions[0].thread[0].pages = [];
			},
			clean,
		);
	});

	test("DC.03 F02 a Balloon answer needs at least one page in its thread", () => {
		plant(
			balloon + "areas/storage.json",
			(area) => {
				for (const line of area.questions[0].thread) line.pages = [];
			},
			/\$\.questions\[0\]\.thread: must supply an AWS page for the answer$/,
		);
	});

	test("DC.03 F02 a Forest face may cite thread pages when there is no selected quote", () => {
		withRecordEdit(
			forest + "deck/pages.json",
			(pages) => {
				pages[0].quote = null;
			},
			clean,
		);
	});

	test("DC.03 F02 a Forest face may cite its selected quote alone", () => {
		withRecordEdit(
			forest + "deck/pages.json",
			(pages) => {
				for (const line of pages[0].thread) line.pages = [];
			},
			clean,
		);
	});

	test("DC.03 F02 a Forest face with no selected quote needs thread pages", () => {
		plant(
			forest + "deck/pages.json",
			(pages) => {
				pages[0].quote = null;
				for (const line of pages[0].thread) line.pages = [];
			},
			/\$\[0\]\.thread: must supply an AWS page when there is no selected quote$/,
		);
	});

	for (const [group, position] of [
		[0, 1],
		[1, 0],
	]) {
		test(
			"DC.05 F03 a Soup part ID is unique across its card at group " + group,
			() => {
				plant(
					soup + "cards/storage.json",
					(cards) => {
						const groups = cards[0].panels.parts;
						groups[group].items[position].id = groups[0].items[0].id;
					},
					new RegExp(
						`\\$\\[0\\]\\.panels\\.parts\\[${group}\\]\\.items\\[${position}\\]\\.id: duplicate part "amazon-s3/access-point"$`,
					),
				);
			},
		);
	}

	test("DC.03 F04 a non-null historical version service must resolve in Soup", () => {
		plant(
			sunset + "register/versions.json",
			(rows) => {
				rows[1].record.version_service = "nonexistent-review-service";
			},
			/\$\[1\]\.record\.version_service: no Soup service for nonexistent-review-service$/,
		);
	});

	test("DC.03 F04 another existing service cannot keep Lambda artwork", () => {
		plant(
			sunset + "register/versions.json",
			(rows) => {
				rows[1].record.version_service = "amazon-efs";
			},
			/\$\[1\]\.icon: artwork must belong to the service of lambda-java11/,
		);
	});

	test("DC.03 F04 a service without package artwork cannot keep Lambda artwork", () => {
		plant(
			sunset + "register/versions.json",
			(rows) => {
				rows[1].record.version_service = "amazon-swf";
			},
			/\$\[1\]\.icon: artwork must belong to the service of lambda-java11 \(expected null\)$/,
		);
	});

	test("DC.03 F04 the resolved historical icon must also be on disk", () => {
		const path = join(
			staged,
			"src/shared/assets/icons/aws/Arch_AWS-Lambda_64.svg",
		);
		const original = readFileSync(path);
		try {
			rmSync(path);
			const result = check(staged);
			assert.equal(result.status, 1, result.stdout + result.stderr);
			assert.match(
				result.stdout,
				/register\/versions\.json: \$\[1\]\.icon\.file: .*Arch_AWS-Lambda_64\.svg/,
			);
		} finally {
			writeFileSync(path, original);
		}
	});

	for (const [label, edit] of [
		[
			"deleted",
			(rows) => {
				rows.shift();
			},
		],
		[
			"renamed",
			(rows) => {
				rows[0].field = "questions[].spurious";
			},
		],
	]) {
		test("DC.03 F05 a locally declared projection cannot be " + label, () => {
			plant(
				balloon + "closed-sets.json",
				edit,
				/\$: missing closed set projection groups\/questions\[\]\.band$/,
			);
		});
	}

	test("DC.03 F05 a closed set keeps the nullability of its local authority", () => {
		plant(
			balloon + "closed-sets.json",
			(rows) => {
				rows[0].nullable = true;
			},
			/\$\[0\]\.nullable: nullability must match the declared vocabulary/,
		);
	});

	test("DC.03 F06 a consistently renamed face still needs an evidence identity in its Soup card", () => {
		const originalId = "amazon-api-gateway/constraint-2#component-to-job";
		const missingId = "amazon-api-gateway/missing-statement#component-to-job";
		const originals = new Map();
		try {
			for (const name of ["cards", "pages", "places", "areas", "review"]) {
				const file = join(staged, forest, "deck", name + ".json");
				const bytes = readFileSync(file, "utf8");
				originals.set(file, bytes);
				writeFileSync(
					file,
					bytes.replaceAll(
						JSON.stringify(originalId),
						JSON.stringify(missingId),
					),
				);
			}
			const result = check(staged);
			assert.equal(result.status, 1, result.stdout + result.stderr);
			assert.match(
				result.stdout,
				/deck\/cards\.json: \$\[0\]\.id: no identity evidence in the Soup card for amazon-api-gateway\/missing-statement$/m,
			);
		} finally {
			for (const [file, bytes] of originals) writeFileSync(file, bytes);
		}
	});

	for (const [product, peer, { files, schemas }] of [
		["cloudballoon", "cloudsoup", BALLOON_INVENTORY],
		["cloudforest", "cloudsoup", FOREST_INVENTORY],
		["cloudsoup", "cloudsunset", SOUP_INVENTORY],
		["cloudsunset", "cloudsoup", SUNSET_INVENTORY],
	]) {
		test(
			"DC.03 F07 the " + product + " scope checks its records with " + peer,
			() => {
				const result = check(staged, product);
				assert.equal(result.status, 0, result.stdout + result.stderr);
				assert.match(
					result.stdout,
					new RegExp(
						`^product-records: ${files} data files read, ${schemas} schemas read, .*0 findings in ${product}, [1-9][0-9]* source files$`,
						"m",
					),
				);
				assert.match(result.stdout.trimEnd(), /all: 1 checks run, 0 failed$/);
			},
		);

		test(
			"DC.03 F07 the " + product + " scope requires " + peer + " data",
			() => {
				const path = join(staged, "data", peer);
				const moved = path + "-moved";
				renameSync(path, moved);
				try {
					const result = check(staged, product);
					assert.equal(result.status, 1, result.stdout + result.stderr);
					assert.ok(
						result.stdout.includes(
							"data/" + peer + "/: missing regular product data directory",
						),
						result.stdout,
					);
					assert.match(result.stdout.trimEnd(), /all: 1 checks run, 1 failed$/);
				} finally {
					renameSync(moved, path);
				}
			},
		);
	}

	const quizConfig = "src/cloudballoon/config/site.json";
	for (const [label, bytes, diagnostic] of [
		["malformed JSON", "{", /config\/site\.json: invalid JSON:/],
		[
			"missing mapping",
			"{}",
			/config\/site\.json: \$\.quizIcons: must be an object$/m,
		],
		[
			"array mapping",
			'{"quizIcons":[]}',
			/config\/site\.json: \$\.quizIcons: must be an object$/m,
		],
		[
			"non-list row",
			'{"quizIcons":{"storage":null}}',
			/config\/site\.json: \$\.quizIcons\.storage: must list service IDs$/m,
		],
		[
			"unknown row",
			'{"quizIcons":{"unknown":[]}}',
			/config\/site\.json: \$\.quizIcons\.unknown: must name an active quiz row$/m,
		],
	]) {
		test("DC.03 F09 quiz icon configuration reports " + label, () => {
			withFileEdit(
				quizConfig,
				() => bytes,
				(result) => {
					assert.equal(result.status, 1, result.stdout + result.stderr);
					assert.match(result.stdout, diagnostic);
					assert.match(
						result.stdout,
						/^product-records: .* [1-9]\d* findings?, [1-9]\d* source files$/m,
					);
					assert.match(result.stdout.trimEnd(), /all: 1 checks run, 1 failed$/);
				},
			);
		});
	}

	test("DC.03 F09 an empty mapping uses computed quiz artwork", () => {
		withFileEdit(
			quizConfig,
			() => '{"quizIcons":{}}',
			(result) => {
				assert.equal(result.status, 1, result.stdout + result.stderr);
				assert.match(
					result.stdout,
					/quiz artwork must match the configured services or the question count of storage .*"storage\/amazon-efs"/,
				);
				assert.doesNotMatch(
					result.stdout,
					/product-records: src\/cloudballoon\/config\/site\.json:/,
				);
			},
		);
	});

	test("DC.03 a gallery hand face must occur in the same authored seat", () => {
		plant(
			forest + "review/seats.json",
			(rows) => {
				rows[0].hand[0].card = rows[1].hand[0].card;
			},
			/\$\[0\]\.hand\[0\]\.card: hand card must occur in its authored seat$/,
		);
	});

	for (const [file, bytes, path] of [
		["cloudforest/config/site.json", "{}", ".games: must list game IDs"],
		[
			"cloudforest/content/seats.json",
			"{}",
			": must be a list of authored seats",
		],
		[
			"cloudsunset/config/entry-icons.json",
			"{}",
			": must be a list of mappings",
		],
		[
			"cloudsunset/config/entry-icon-files.json",
			"[null]",
			"[0]: must name an id and file",
		],
		[
			"cloudsunset/config/rename-anchors.json",
			'[{"anchor":"old","id":null}]',
			"[0]: must name an anchor and id",
		],
		[
			"cloudsoup/pages.json",
			"{}",
			".pages: must be an object of registered pages",
		],
	]) {
		test("DC.03 F09 reports an invalid shape at " + file, () => {
			const physical =
				(file.startsWith("cloudforest/content/") ? "data/" : "src/") + file;
			withFileEdit(
				physical,
				() => bytes,
				(result) => {
					assert.equal(result.status, 1, result.stdout + result.stderr);
					const expected = "product-records: " + physical + ": $" + path;
					assert.ok(
						result.stdout.split("\n").includes(expected),
						result.stdout + result.stderr,
					);
					assert.match(
						result.stdout,
						/^product-records: .* [1-9]\d* findings?, [1-9]\d* source files$/m,
					);
				},
			);
		});
	}

	test("DC.01 an indexed area file is required even while its card file remains", () => {
		const file = soup + "areas/storage.json";
		const path = join(staged, file);
		const original = readFileSync(path);
		try {
			rmSync(path);
			const result = check(staged);
			assert.equal(result.status, 1, result.stdout + result.stderr);
			assert.match(
				result.stdout,
				/data\/cloudsoup\/areas\/storage\.json: missing indexed data file/,
			);
		} finally {
			writeFileSync(path, original);
		}
	});

	test("DC.03 the exported icon address does not decide the named card artwork", () => {
		const file = balloon + "cards/services.json";
		const key = "storage/amazon-s3";
		const selectCard = (rows) => rows.find((row) => row.key === key);
		for (const folder of ["family", "shared"]) {
			const setAddress = (rows) => {
				const card = selectCard(rows);
				card.iconSrc = "../" + folder + "/icons/aws/" + card.icon;
			};
			withRecordEdit(file, setAddress, clean);
			plant(
				file,
				(rows) => {
					setAddress(rows);
					selectCard(rows).icon = rows.find(
						(row) => row.key === "storage/amazon-ebs",
					).icon;
				},
				/\.icon:.*amazon-s3/,
			);
		}
	});

	for (const [rule, file, edit, diagnostic, findingFile] of [
		[
			"DC.03 a service key names that service page",
			balloon + "cards/services.json",
			(rows) => {
				rows.find((row) => row.key === "storage/amazon-s3").href = rows.find(
					(row) => row.key === "storage/amazon-ebs",
				).href;
			},
			/\.href:.*amazon-s3/,
		],
		[
			"DC.03 a question stays in the area of its file",
			balloon + "areas/storage.json",
			(row) => {
				row.questions[0].area = "compute";
			},
			/\.area:.*storage/,
		],
		[
			"DC.03 a thread card agrees with its pointer",
			balloon + "areas/storage.json",
			(row) => {
				const line = row.questions
					.flatMap((q) => q.thread)
					.find((line) => line.card.service === "amazon-s3");
				line.card.service = "amazon-ebs";
			},
			/\.thread\[\d+\]\.card:.*amazon-s3/,
		],
		[
			"DC.03 a choice pointer belongs to a question thread",
			balloon + "areas/storage.json",
			(row) => {
				row.questions.find(
					(q) => q.choices[0].statement,
				).choices[0].statement.pointer = "amazon-s3/not-a-statement";
			},
			/\.statement\.pointer:.*thread/,
		],
		[
			"DC.03 a cited statement must exist even when both the pointer and thread agree",
			forest + "deck/pages.json",
			(rows) => {
				rows[0].rests_on[0] = "amazon-api-gateway/missing-statement";
				rows[0].thread[0].pointer = rows[0].rests_on[0];
			},
			/\.thread\[0\]\.pointer:.*missing-statement/,
		],
		[
			"DC.03 a cited fact must be the fact of its comparison row and column",
			balloon + "areas/storage.json",
			(part) => {
				const pointer = "amazon-s3/s3-glacier-deep-archive:retrieval-time";
				const question = part.questions.find((q) =>
					q.thread.some((line) => line.pointer === pointer),
				);
				question.thread.find((line) => line.pointer === pointer).pages[0] =
					"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html";
			},
			/\.pages\[0\]:.*s3-glacier-deep-archive:retrieval-time/,
		],
		[
			"DC.03 a Soup claim names its own statement",
			soup + "cards/storage.json",
			(rows) => {
				rows[0].definitions[0].claim.ref = rows[1].definitions[0].claim.ref;
			},
			/\.definitions\[0\]\.claim\.ref:.*definition-1/,
		],
		[
			"DC.03 a retirement points at its own Sunset entry",
			soup + "cards/business-applications.json",
			(rows) => {
				const note = rows
					.flatMap((card) => [...card.notes, ...card.partNotes])
					.find((note) => note.entry?.includes("workspaces-pool"));
				note.entry = note.entry.replace("workspaces-pool", "aws-cli-v1");
			},
			/\.entry:.*workspaces-pool/,
		],
		[
			"DC.03 a retirement link is required when its Sunset destination is registered",
			soup + "cards/business-applications.json",
			(rows) => {
				const note = rows
					.flatMap((card) => [...card.notes, ...card.partNotes])
					.find((note) => note.entry?.includes("workspaces-pool"));
				note.entry = null;
			},
			/\.entry:.*workspaces-pool/,
		],
		[
			"DC.03 a Sunset alias points at a rename",
			sunset + "register/index.json",
			(row) => {
				row.anchors[0].id = "workspaces-pool";
			},
			/\.anchors\[0\]\.id:.*rename/,
		],
		[
			"DC.03 an alias points at its configured rename even when the substitute is also a rename",
			sunset + "register/index.json",
			(row) => {
				row.anchors[0].id = "chatbot-rename";
			},
			/\.anchors\[0\]\.id:.*sagemaker-rename/,
		],
		[
			"DC.03 and DC.07 a gallery wrong pick cannot name a right choice",
			forest + "review/questions.json",
			(rows) => {
				rows[0].wrongPick = 1;
			},
			/\$\[0\]\.wrongPick:.*right choice/,
		],
		[
			"DC.03 a gallery wrong pick is below the number of choices",
			forest + "review/questions.json",
			(rows) => {
				rows[0].wrongPick = AFTER_LAST_GALLERY_CHOICE;
			},
			/\$\[0\]\.wrongPick:.*out of range/,
		],
		[
			"DC.03 a gallery wrong pick cannot be negative",
			forest + "review/questions.json",
			(rows) => {
				rows[0].wrongPick = -1;
			},
			/\$\[0\]\.wrongPick:.*out of range/,
		],
		[
			"DC.03 only supported versions can label a Forest choice",
			forest + "deck/cards.json",
			(rows) => {
				rows[0].choiceVersion = UNSUPPORTED_CHOICE_VERSION;
			},
			/\$\[0\]\.choiceVersion:.*1 or 2/,
		],
		[
			"DC.03 a display-order permutation must keep the authored order",
			forest + "display/fields.json",
			(rows) => {
				rows[0].fields.reverse();
			},
			/authored field order/,
		],
		[
			"DC.03 display order requires every authored file and path",
			forest + "display/fields.json",
			(rows) => {
				rows.shift();
			},
			/authored field order/,
		],
		[
			"DC.04 and DC.07 a deck place counts its own faces after a face is removed",
			forest + "deck/cards.json",
			(rows) => {
				rows.shift();
			},
			/\.count: deck place what\/J.*\(expected 17\)$/,
			forest + "deck/places.json",
		],
		[
			"DC.04 a deck area can list only its own IDs even at the same count",
			forest + "deck/areas.json",
			(rows) => {
				[rows[0].cards[0], rows[1].cards[0]] = [
					rows[1].cards[0],
					rows[0].cards[0],
				];
			},
			[
				/\$\[0\]\.cards: must list the dealt card IDs/,
				/\$\[1\]\.cards: must list the dealt card IDs/,
			],
		],
		[
			"DC.03 the intake fingerprint agrees with its sibling product",
			forest + "source.json",
			(row) => {
				row.fingerprint = "0" + row.fingerprint.slice(1);
			},
			/\.fingerprint: intake fingerprint/,
		],
		[
			"DC.03 a credit address belongs to the same family asset",
			forest + "about/credits.json",
			(row) => {
				row.assets[1].source_address = row.assets[2].source_address;
			},
			/\.source_address:.*family asset/,
		],
		[
			"DC.03 a quiz row uses its configured artwork even when another card exists in the same area",
			balloon + "catalogue.json",
			(row) => {
				row.quizzes.find((quiz) => quiz.id === "storage").icons[0] =
					"storage/amazon-ebs";
			},
			/\.icons:.*configured services/,
		],
		[
			"DC.03 following a choice pointer also checks the statement text",
			balloon + "areas/storage.json",
			(row) => {
				const [first, second] = row.questions[0].choices;
				const pointer = first.statement.pointer;
				first.statement.pointer = second.statement.pointer;
				second.statement.pointer = pointer;
			},
			[
				/\$\.questions\[0\]\.choices\[0\]\.statement\.text: choice text must match amazon-s3\/definition-6/,
				/\$\.questions\[0\]\.choices\[1\]\.statement\.text: choice text must match amazon-s3\/definition-5/,
			],
		],
		[
			"DC.03 a dealt page keeps the service of its face",
			forest + "deck/pages.json",
			(rows) => {
				rows[0].service.id = "amazon-s3";
			},
			/\.service\.id:.*dealt card/,
		],
		[
			"DC.04 the review area cannot use the full deck count",
			forest + "deck/review.json",
			(row) => {
				row.count = FULL_DECK_COUNT;
			},
			/\$.count: review count must be the number of dealt cards/,
		],
		[
			"DC.04 Soup page counts use distinct evidence addresses",
			soup + "cards/storage.json",
			(rows) => {
				rows[0].pageCount.count++;
			},
			/\.pageCount\.count: page count differs/,
		],
		[
			"DC.04 Soup quote counts use the service quote identities",
			soup + "cards/storage.json",
			(rows) => {
				rows[0].quoteCount.count++;
			},
			/\.quoteCount\.count: quote count differs/,
		],
		[
			"DC.03 an uncovered alias keeps its own Sunset summary",
			soup + "search/uncovered.json",
			(rows) => {
				rows[0].refs.summary = rows[1].refs.summary;
			},
			/\.refs\.summary:.*own Sunset entry/,
		],
		[
			"DC.03 a version projected into a register entry keeps its source scope",
			sunset + "register/versions.json",
			(rows) => {
				rows[0].record.scope = "service";
			},
			/\.record\.scope: "service" is not one of/,
		],
		[
			"DC.03 a card link belongs to the retirement even if the substituted card exists",
			sunset + "register/entries.json",
			(rows) => {
				rows[0].card = "../cloudsoup/storage/amazon-s3/index.html";
			},
			/\.card:.*workspaces-pool/,
		],
		[
			"DC.05 a canonical ID cannot occur in two Sunset partitions",
			sunset + "register/renames.json",
			(rows) => {
				rows[0].id = rows[0].record.id = "workspaces-pool";
			},
			/\.id: duplicate register identity/,
		],
		[
			"DC.05 a user-visible alias cannot shadow a canonical register ID",
			sunset + "register/index.json",
			(row) => {
				row.anchors[0].anchor = "workspaces-pool";
			},
			/\.anchor: duplicate or shadowed anchor/,
		],
		[
			"DC.03 a gallery question token stays with its authored face",
			forest + "review/seats.json",
			(rows) => {
				rows[0].hand[2].question = "q-when8";
			},
			/\.question:.*authored gallery face/,
		],
		[
			"DC.03 a gallery question owner must match its displayed face",
			forest + "review/questions.json",
			(rows) => {
				rows[0].card = "ebs-when-4";
			},
			/\.card:.*face of its service/,
		],
		[
			"DC.03 a played token must come from the gallery hands",
			forest + "review/game-states.json",
			(row) => {
				row["last-card"].states.played.played = "unplayed";
			},
			/\.played: played token/,
		],
		[
			"DC.03 a name suggestion’s source index is strictly increasing",
			forest + "setup/names.json",
			(rows) => {
				rows[1].sourceIndex = rows[0].sourceIndex;
			},
			/\.sourceIndex:.*strictly increasing/,
		],
		[
			"DC.05 a second closed set cannot overwrite the first",
			forest + "closed-sets.json",
			(rows) => {
				rows[1] = rows[0];
			},
			/\$\[1\]: duplicate identity/,
		],
		[
			"DC.03 a group name must come from its own indexed area",
			balloon + "catalogue.json",
			(row) => {
				row.groups[0].name = row.groups[1].name;
			},
			/\.groups\[0\]\.name:.*Soup group/,
		],
		[
			"DC.03 a question’s field position identifies that question in its group",
			balloon + "areas/storage.json",
			(row) => {
				const [first, second] = row.questions;
				const field = first.field;
				first.field = second.field;
				second.field = field;
			},
			/\.questions\[0\]\.field:.*group position/,
		],
		[
			"DC.03 an about record points to the index of its own site",
			sunset + "about/site.json",
			(row) => {
				row.ref = "cloudballoon/index.json#site";
			},
			/\$.ref:.*own product index/,
		],
		[
			"DC.03 a former name must point to the related service",
			sunset + "register/renames.json",
			(rows) => {
				const row = rows.find((row) => row.oldNameNowNames);
				row.oldNameNowNames = {
					name: "Amazon Elastic File System",
					field: "cloudsoup/areas/storage.json#services[id=amazon-efs].name",
				};
			},
			/\.oldNameNowNames:.*amazon-sagemaker/,
		],
		[
			"DC.05 schedule IDs cannot overwrite an earlier schedule",
			sunset + "register/schedules.json",
			(rows) => {
				rows[1].id = rows[0].id;
			},
			/\$\[1\]\.id: duplicate/,
		],
		[
			"DC.03 a player’s animal occurs in the gallery animal list",
			forest + "review/players.json",
			(row) => {
				row.players.find((player) => player.animal).animal = "penguin";
			},
			/\.animal:.*gallery animal/,
		],
		[
			"DC.03 a gallery card refers to a service from its own gallery",
			forest + "review/cards.json",
			(row) => {
				row.table[0].service = "no-gallery-service";
			},
			/\.table\[0\]\.service:.*gallery service/,
		],
		[
			"DC.03 a gallery service retains its own checked artwork",
			forest + "review/services.json",
			(rows) => {
				rows[0].iconFile = rows[1].iconFile;
			},
			/\.iconFile:.*gallery service amazon-s3/,
		],
		[
			"DC.03 a gallery pile top must resolve to a table face",
			forest + "review/table.json",
			(row) => {
				row.pile.top = "missing-face";
			},
			/\.pile\.top:.*gallery face/,
		],
		[
			"6.09 the converted rule book refuses retired game count fields",
			forest + "rules/book.json",
			(row) => {
				row.games[0].games_without_repeat = 1;
			},
			/holds "games_without_repeat", which the schema does not name/,
		],
		[
			"DC.04 a hole in the review deck cannot name an existing first card",
			forest + "deck/review.json",
			({ places }) => {
				places.find((row) => row.count === 0).first = places.find(
					(row) => row.count > 0,
				).first;
			},
			/\.first: deck place .*expected null/,
		],
		[
			"DC.05 a setup ask kind may appear only once",
			forest + "setup/asks.json",
			(rows) => {
				rows[1].kind = rows[0].kind;
			},
			/\$\[1\]\.kind: duplicate identity/,
		],
		[
			"DC.05 a deck page ID cannot overwrite another page",
			forest + "deck/pages.json",
			(rows) => {
				rows[1].id = rows[0].id;
			},
			/\$\[1\]\.id: duplicate/,
		],
	]) {
		test(rule, () => plant(file, edit, diagnostic, findingFile));
	}

	for (const [directory, kind] of [
		[balloon, "question band"],
		[forest, "ask kind"],
		[soup, "comparison column kind"],
		[sunset, "asset licence"],
	]) {
		test(
			"DC.03 a closed set keeps the projected " + kind + " vocabulary",
			() => {
				plant(
					directory + "closed-sets.json",
					(rows) => {
						rows[0].values.push("made-up-value");
					},
					/\$\[0\]\.values:.*declared vocabulary/,
				);
			},
		);
	}

	test("DC.03 packaged artwork must exist on disk", () => {
		const file = join(
			staged,
			"src/shared/assets/icons/aws/Arch_Amazon-Simple-Storage-Service_64.svg",
		);
		const original = readFileSync(file);
		try {
			rmSync(file);
			const result = check(staged);
			assert.equal(result.status, 1, result.stdout + result.stderr);
			assert.match(
				result.stdout,
				/missing service icon Arch_Amazon-Simple-Storage-Service_64\.svg/,
			);
		} finally {
			writeFileSync(file, original);
		}
	});
});
