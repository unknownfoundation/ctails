import assert from "node:assert/strict";
import { test } from "node:test";
import { buildInstalledRecordValues } from "../../../../shared/testing/fixtures/installed-record-values.mjs";
import { join } from "node:path";
import { renderSourceRecord } from "../../../../../src/shared/build/source-record.mjs";

const RECORD_FINDING_SUMMARY_PATTERN =
	/^product-records: .* [1-9]\d* findings?, [1-9]\d* source files$/m;
const MISSING_STORAGE_ICON_PATTERN =
	/missing service icon Arch_Amazon-Simple-Storage-Service_64\.svg/;

const soup = "data/cloudsoup/";
const balloon = "data/cloudballoon/";
const forest = "data/cloudforest/";
const sunset = "data/cloudsunset/";
const AFTER_LAST_GALLERY_CHOICE = 3;
const UNSUPPORTED_CHOICE_VERSION = 77;
const FULL_DECK_COUNT = 1250;

for (const [file, bytes, path] of [
	["cloudforest/config/site.mjs", "{}", ".games: must list game IDs"],
	[
		"cloudforest/content/seats.json",
		"{}",
		": must be a list of authored seats",
	],
	["cloudsunset/config/entry-icons.mjs", "{}", ": must be a list of mappings"],
	[
		"cloudsunset/config/entry-icon-files.mjs",
		"[null]",
		"[0]: must name an id and file",
	],
	[
		"cloudsunset/config/rename-anchors.mjs",
		'[{"anchor":"old","id":null}]',
		"[0]: must name an anchor and id",
	],
	[
		"cloudsoup/page-registry.mjs",
		"{}",
		".pages: must be an object of registered pages",
	],
]) {
	test(`reports an invalid shape at ${file}`, () => {
		const values = buildInstalledRecordValues();

		const physical =
			(file.startsWith("cloudforest/content/") ? "data/" : "src/") + file;

		values.checkWithEditedBytes(
			physical,
			() =>
				file.endsWith(".mjs") ? renderSourceRecord(JSON.parse(bytes)) : bytes,
			(result) => {
				assert.equal(result.status, 1, result.stdout + result.stderr);

				const expected = `product-records: ${physical}: $${path}`;

				assert.ok(
					result.stdout.split("\n").includes(expected),
					result.stdout + result.stderr,
				);
				assert.match(result.stdout, RECORD_FINDING_SUMMARY_PATTERN);
			},
		);
	});
}

for (const [rule, file, edit, diagnostic, findingFile] of [
	[
		"a service key names that service page",
		`${balloon}cards/services.json`,
		(rows) => {
			rows.find((row) => row.key === "storage/amazon-s3").href = rows.find(
				(row) => row.key === "storage/amazon-ebs",
			).href;
		},
		/\.href:.*amazon-s3/,
	],
	[
		"a question stays in the area of its file",
		`${balloon}areas/storage.json`,
		(row) => {
			row.questions[0].area = "compute";
		},
		/\.area:.*storage/,
	],
	[
		"a thread card agrees with its pointer",
		`${balloon}areas/storage.json`,
		(row) => {
			const line = row.questions
				.flatMap((question) => question.thread)
				.find((serviceRow) => serviceRow.card.service === "amazon-s3");

			line.card.service = "amazon-ebs";
		},
		/\.thread\[\d+\]\.card:.*amazon-s3/,
	],
	[
		"a choice pointer belongs to a question thread",
		`${balloon}areas/storage.json`,
		(row) => {
			row.questions.find(
				(question) => question.choices[0].statement,
			).choices[0].statement.pointer = "amazon-s3/not-a-statement";
		},
		/\.statement\.pointer:.*thread/,
	],
	[
		"a cited statement must exist even when both the pointer and thread agree",
		`${forest}deck/pages.json`,
		(rows) => {
			rows[0].rests_on[0] = "amazon-api-gateway/missing-statement";
			rows[0].thread[0].pointer = rows[0].rests_on[0];
		},
		/\.thread\[0\]\.pointer:.*missing-statement/,
	],
	[
		"a cited fact must be the fact of its comparison row and column",
		`${balloon}areas/storage.json`,
		(part) => {
			const pointer = "amazon-s3/s3-glacier-deep-archive:retrieval-time";
			const question = part.questions.find((candidate) =>
				candidate.thread.some((line) => line.pointer === pointer),
			);

			question.thread.find((line) => line.pointer === pointer).pages[0] =
				"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html";
		},
		/\.pages\[0\]:.*s3-glacier-deep-archive:retrieval-time/,
	],
	[
		"a Soup claim names its own statement",
		`${soup}cards/storage.json`,
		(rows) => {
			rows[0].definitions[0].claim.ref = rows[1].definitions[0].claim.ref;
		},
		/\.definitions\[0\]\.claim\.ref:.*definition-1/,
	],
	[
		"a retirement points at its own Sunset entry",
		`${soup}cards/business-applications.json`,
		(rows) => {
			const note = rows
				.flatMap((card) => [...card.notes, ...card.partNotes])
				.find((shutdownEntry) =>
					shutdownEntry.entry?.includes("workspaces-pool"),
				);

			note.entry = note.entry.replace("workspaces-pool", "aws-cli-v1");
		},
		/\.entry:.*workspaces-pool/,
	],
	[
		"a retirement link is required when its Sunset destination is registered",
		`${soup}cards/business-applications.json`,
		(rows) => {
			const note = rows
				.flatMap((card) => [...card.notes, ...card.partNotes])
				.find((renameEntry) => renameEntry.entry?.includes("workspaces-pool"));

			note.entry = null;
		},
		/\.entry:.*workspaces-pool/,
	],
	[
		"a Sunset alias points at a rename",
		`${sunset}register/index.json`,
		(row) => {
			row.anchors[0].id = "workspaces-pool";
		},
		/\.anchors\[0\]\.id:.*rename/,
	],
	[
		"an alias points at its configured rename even when the substitute is also a rename",
		`${sunset}register/index.json`,
		(row) => {
			row.anchors[0].id = "chatbot-rename";
		},
		/\.anchors\[0\]\.id:.*sagemaker-rename/,
	],
	[
		"a gallery wrong pick cannot name a right choice",
		`${forest}review/questions.json`,
		(rows) => {
			rows[0].wrongPick = 1;
		},
		/\$\[0\]\.wrongPick:.*right choice/,
	],
	[
		"a gallery wrong pick is below the number of choices",
		`${forest}review/questions.json`,
		(rows) => {
			rows[0].wrongPick = AFTER_LAST_GALLERY_CHOICE;
		},
		/\$\[0\]\.wrongPick:.*out of range/,
	],
	[
		"a gallery wrong pick cannot be negative",
		`${forest}review/questions.json`,
		(rows) => {
			rows[0].wrongPick = -1;
		},
		/\$\[0\]\.wrongPick:.*out of range/,
	],
	[
		"only supported versions can label a Forest choice",
		`${forest}deck/cards.json`,
		(rows) => {
			rows[0].choiceVersion = UNSUPPORTED_CHOICE_VERSION;
		},
		/\$\[0\]\.choiceVersion:.*1 or 2/,
	],
	[
		"a display-order permutation must keep the authored order",
		`${forest}display/fields.json`,
		(rows) => {
			rows[0].fields.reverse();
		},
		/authored field order/,
	],
	[
		"display order requires every authored file and path",
		`${forest}display/fields.json`,
		(rows) => {
			rows.shift();
		},
		/authored field order/,
	],
	[
		"a deck place counts its own faces after a face is removed",
		`${forest}deck/cards.json`,
		(rows) => {
			rows.shift();
		},
		/\.count: deck place what\/J.*\(expected 17\)$/,
		`${forest}deck/places.json`,
	],
	[
		"a deck area can list only its own IDs even at the same count",
		`${forest}deck/areas.json`,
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
		"the intake fingerprint agrees with its sibling product",
		`${forest}source.json`,
		(row) => {
			row.fingerprint = `0${row.fingerprint.slice(1)}`;
		},
		/\.fingerprint: intake fingerprint/,
	],
	[
		"a credit address belongs to the same family asset",
		`${forest}about/credits.json`,
		(row) => {
			row.assets[1].source_address = row.assets[2].source_address;
		},
		/\.source_address:.*family asset/,
	],
	[
		"a quiz row uses its configured artwork even when another card exists in the same area",
		`${balloon}catalogue.json`,
		(row) => {
			row.quizzes.find((quiz) => quiz.id === "storage").icons[0] =
				"storage/amazon-ebs";
		},
		/\.icons:.*configured services/,
	],
	[
		"following a choice pointer also checks the statement text",
		`${balloon}areas/storage.json`,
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
		"a dealt page keeps the service of its face",
		`${forest}deck/pages.json`,
		(rows) => {
			rows[0].service.id = "amazon-s3";
		},
		/\.service\.id:.*dealt card/,
	],
	[
		"the review area cannot use the full deck count",
		`${forest}deck/review.json`,
		(row) => {
			row.count = FULL_DECK_COUNT;
		},
		/\$.count: review count must be the number of dealt cards/,
	],
	[
		"Soup page counts use distinct evidence addresses",
		`${soup}cards/storage.json`,
		(rows) => {
			rows[0].pageCount.count++;
		},
		/\.pageCount\.count: page count differs/,
	],
	[
		"Soup quote counts use the service quote identities",
		`${soup}cards/storage.json`,
		(rows) => {
			rows[0].quoteCount.count++;
		},
		/\.quoteCount\.count: quote count differs/,
	],
	[
		"an uncovered alias keeps its own Sunset summary",
		`${soup}search/uncovered.json`,
		(rows) => {
			rows[0].refs.summary = rows[1].refs.summary;
		},
		/\.refs\.summary:.*own Sunset entry/,
	],
	[
		"a version projected into a register entry keeps its source scope",
		`${sunset}register/versions.json`,
		(rows) => {
			rows[0].record.scope = "service";
		},
		/\.record\.scope: "service" is not one of/,
	],
	[
		"a card link belongs to the retirement even if the substituted card exists",
		`${sunset}register/entries.json`,
		(rows) => {
			rows[0].card = "../cloudsoup/storage/amazon-s3/index.html";
		},
		/\.card:.*workspaces-pool/,
	],
	[
		"a canonical ID cannot occur in two Sunset partitions",
		`${sunset}register/renames.json`,
		(rows) => {
			rows[0].id = rows[0].record.id = "workspaces-pool";
		},
		/\.id: duplicate register identity/,
	],
	[
		"a user-visible alias cannot shadow a canonical register ID",
		`${sunset}register/index.json`,
		(row) => {
			row.anchors[0].anchor = "workspaces-pool";
		},
		/\.anchor: duplicate or shadowed anchor/,
	],
	[
		"a gallery question token stays with its authored face",
		`${forest}review/seats.json`,
		(rows) => {
			rows[0].hand[2].question = "q-when8";
		},
		/\.question:.*authored gallery face/,
	],
	[
		"a gallery question owner must match its displayed face",
		`${forest}review/questions.json`,
		(rows) => {
			rows[0].card = "ebs-when-4";
		},
		/\.card:.*face of its service/,
	],
	[
		"a played token must come from the gallery hands",
		`${forest}review/game-states.json`,
		(row) => {
			row["last-card"].states.played.played = "unplayed";
		},
		/\.played: played token/,
	],
	[
		"a name suggestion’s source index is strictly increasing",
		`${forest}setup/names.json`,
		(rows) => {
			rows[1].sourceIndex = rows[0].sourceIndex;
		},
		/\.sourceIndex:.*strictly increasing/,
	],
	[
		"a second closed set cannot overwrite the first",
		`${forest}closed-sets.json`,
		(rows) => {
			rows[1] = rows[0];
		},
		/\$\[1\]: duplicate identity/,
	],
	[
		"a group name must come from its own indexed area",
		`${balloon}catalogue.json`,
		(row) => {
			row.groups[0].name = row.groups[1].name;
		},
		/\.groups\[0\]\.name:.*Soup group/,
	],
	[
		"a question’s field position identifies that question in its group",
		`${balloon}areas/storage.json`,
		(row) => {
			const [first, second] = row.questions;
			const field = first.field;

			first.field = second.field;
			second.field = field;
		},
		/\.questions\[0\]\.field:.*group position/,
	],
	[
		"an about record points to the index of its own site",
		`${sunset}about/site.json`,
		(row) => {
			row.ref = "cloudballoon/index.json#site";
		},
		/\$.ref:.*own product index/,
	],
	[
		"a former name must point to the related service",
		`${sunset}register/renames.json`,
		(rows) => {
			const row = rows.find((matchingRow) => matchingRow.oldNameNowNames);

			row.oldNameNowNames = {
				name: "Amazon Elastic File System",
				field: "cloudsoup/areas/storage.json#services[id=amazon-efs].name",
			};
		},
		/\.oldNameNowNames:.*amazon-sagemaker/,
	],
	[
		"schedule IDs cannot overwrite an earlier schedule",
		`${sunset}register/schedules.json`,
		(rows) => {
			rows[1].id = rows[0].id;
		},
		/\$\[1\]\.id: duplicate/,
	],
	[
		"a player’s animal occurs in the gallery animal list",
		`${forest}review/players.json`,
		(row) => {
			row.players.find((player) => player.animal).animal = "penguin";
		},
		/\.animal:.*gallery animal/,
	],
	[
		"a gallery card refers to a service from its own gallery",
		`${forest}review/cards.json`,
		(row) => {
			row.table[0].service = "no-gallery-service";
		},
		/\.table\[0\]\.service:.*gallery service/,
	],
	[
		"a gallery service retains its own checked artwork",
		`${forest}review/services.json`,
		(rows) => {
			rows[0].iconFile = rows[1].iconFile;
		},
		/\.iconFile:.*gallery service amazon-s3/,
	],
	[
		"a gallery pile top must resolve to a table face",
		`${forest}review/table.json`,
		(row) => {
			row.pile.top = "missing-face";
		},
		/\.pile\.top:.*gallery face/,
	],
	[
		"6.09 the converted rule book refuses retired game count fields",
		`${forest}rules/book.json`,
		(row) => {
			row.games[0].games_without_repeat = 1;
		},
		/holds "games_without_repeat", which the schema does not name/,
	],
	[
		"a hole in the review deck cannot name an existing first card",
		`${forest}deck/review.json`,
		({ places }) => {
			places.find((row) => row.count === 0).first = places.find(
				(row) => row.count > 0,
			).first;
		},
		/\.first: deck place .*expected null/,
	],
	[
		"a setup ask kind may appear only once",
		`${forest}setup/asks.json`,
		(rows) => {
			rows[1].kind = rows[0].kind;
		},
		/\$\[1\]\.kind: duplicate identity/,
	],
	[
		"a deck page ID cannot overwrite another page",
		`${forest}deck/pages.json`,
		(rows) => {
			rows[1].id = rows[0].id;
		},
		/\$\[1\]\.id: duplicate/,
	],
]) {
	test(rule, () => {
		const values = buildInstalledRecordValues();
		values.checkRecordPlant(file, edit, { diagnostic, findingFile });
	});
}

test("packaged artwork must exist on disk", () => {
	const values = buildInstalledRecordValues();
	const staged = values.root;

	const file = join(
		staged,
		"src/shared/assets/icons/aws/Arch_Amazon-Simple-Storage-Service_64.svg",
	);
	const original = values.readBytes(file);

	try {
		values.removeFile(file);
		const result = values.check();
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(result.stdout, MISSING_STORAGE_ICON_PATTERN);
	} finally {
		values.writeBytes(file, original);
	}
});
