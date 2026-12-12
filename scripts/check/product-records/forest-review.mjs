// Check the written gallery and the field order used when rendering it.
import { isDeepStrictEqual } from "node:util";
import { isObject, visitRecords } from "./relations.mjs";

const PRODUCT = "cloudforest";
const REVIEW_ART = {
	"Arch_Amazon-Simple-Storage-Service_64.svg": "s3",
	"Arch_Amazon-Elastic-Block-Store_64.svg": "ebs",
	"Arch_Amazon-EFS_64.svg": "efs",
	"Arch_Amazon-FSx_64.svg": "fsx",
};
// Only paths whose object key order is preserved by the authored review paths.
const ORDERED_REVIEW_FIELDS = {
	"review/seats": /^\$\[\d+\]\.(?:place|score(?:\.[\w-]+)?)$/,
	"review/game-states":
		/^\$\.(?:last-card\.states(?:\.[\w-]+)?|[\w-]+\.moveOf)$/,
};
const AUTHORED = [
	"cards",
	"game-states",
	"players",
	"questions",
	"seats",
	"services",
	"table",
];

function checkDisplayFields(reader, authored) {
	const file = "display/fields.json";
	const order = reader.record(PRODUCT, file);
	if (!order) return;
	const { equal, expect, index } = reader.judge(PRODUCT, file);
	const identity = ({ file, path }) => JSON.stringify([file, path]);
	const expected = new Map();
	for (const [file, pattern] of Object.entries(ORDERED_REVIEW_FIELDS)) {
		visitRecords(authored.get(file.slice("review/".length)), (record, path) => {
			const fields = Object.keys(record);
			if (
				pattern.test(path) &&
				!isDeepStrictEqual(fields, [...fields].sort())
			) {
				expected.set(
					identity({ file, path: path.slice(2).split(/\]\.|\./) }),
					fields,
				);
			}
		});
	}
	const actual = index(order, identity, "$", "");
	for (const [i, row] of order.entries()) {
		const path = "$[" + i + "]";
		const target = row.path.reduce(
			(record, key) =>
				record && Object.hasOwn(record, key) ? record[key] : undefined,
			reader.record(PRODUCT, row.file + ".json"),
		);
		expect(
			target && typeof target === "object" && !Array.isArray(target),
			path + ".path",
			"field order must name an object in its file",
		);
		if (target)
			equal(
				[...row.fields].sort(),
				Object.keys(target).sort(),
				path + ".fields",
				"fields must list every output key once",
			);
		equal(
			row.fields,
			expected.get(identity(row)),
			path + ".fields",
			"fields must agree with the authored field order",
		);
	}
	equal(
		[...actual.keys()].sort(),
		[...expected.keys()].sort(),
		"$",
		"must cover every authored field order that differs from sorted JSON",
	);
}

function checkGalleryServices(reader, soup, authored, config) {
	const file = "review/services.json";
	const rows = reader.rows(PRODUCT, file);
	const { equal, expect, index, icon } = reader.judge(PRODUCT, file);
	const services = index(rows);
	if (authored)
		equal(
			rows.map(({ icon, iconFile, iconLetter, ...row }) => row),
			authored,
			"$",
			"service identity and labels must match the authored gallery",
		);
	for (const [i, row] of rows.entries()) {
		const path = "$[" + i + "]";
		const card = config && soup.card(config.soupArea, row.soupCard)?.card;
		if (soup.index && config && row.soupCard)
			expect(
				card,
				path + ".soupCard",
				"must link to a card of the gallery area for " + row.id,
			);
		if (card)
			equal(
				row.iconFile,
				card.icon,
				path + ".iconFile",
				"artwork must match the gallery service " + row.id,
			);
		icon(row.iconFile, path + ".iconFile");
		const kind =
			row.iconFile === null
				? "letters/" + row.id
				: (REVIEW_ART[row.iconFile] ??
					"aws/" + row.iconFile.replace(/\.svg$/, ""));
		equal(
			row.icon,
			kind,
			path + ".icon",
			"must name the chosen artwork or letter for " + row.id,
		);
		equal(
			row.iconLetter,
			row.iconFile === null ? [...row.short][0] : null,
			path + ".iconLetter",
			"only a service without artwork uses its own initial",
		);
	}
	return services;
}

function checkGalleryCards(reader, services) {
	const file = "review/cards.json";
	const gallery = reader.record(PRODUCT, file);
	if (!gallery) return new Map();
	const { expect, index } = reader.judge(PRODUCT, file);
	for (const field of ["sheet", "table"])
		for (const [i, card] of gallery[field].entries()) {
			expect(
				services.has(card.service),
				"$." + field + "[" + i + "].service",
				"must name a gallery service for this card",
			);
		}
	return index(gallery.table, (row) => row.id, "$.table");
}

function checkGalleryQuestions(reader, cards, services) {
	const file = "review/questions.json";
	const { equal, expect, index } = reader.judge(PRODUCT, file);
	const questions = reader.rows(PRODUCT, file);
	index(questions);
	for (const [i, question] of questions.entries()) {
		const path = "$[" + i + "]";
		expect(
			services.has(question.service),
			path + ".service",
			"must name a gallery service",
		);
		equal(
			cards.get(question.card)?.service,
			question.service,
			path + ".card",
			"question must name a gallery face of its service",
		);
		expect(
			question.choices.some((choice) => choice.right === true),
			path + ".choices",
			"gallery question must have a right choice",
		);
		for (const [j, choice] of question.choices.entries()) {
			if (choice.service !== undefined) {
				expect(
					services.has(choice.service),
					path + ".choices[" + j + "].service",
					"choice must name a gallery service",
				);
			}
		}
		if (question.wrongPick === undefined) continue;
		const pick = question.choices[question.wrongPick];
		expect(
			pick !== undefined,
			path + ".wrongPick",
			"wrong pick is out of range",
		);
		if (pick)
			expect(
				pick.right !== true,
				path + ".wrongPick",
				"wrong pick points to a right choice",
			);
	}
}

function checkGallerySeats(reader, cards, authored) {
	const playersFile = "review/players.json";
	const profile = reader.record(PRODUCT, playersFile);
	const playerJudge = reader.judge(PRODUCT, playersFile);
	const players = playerJudge.index(
		profile?.players ?? [],
		(row) => row.id,
		"$.players",
	);
	if (profile)
		playerJudge.index(profile.animals, (name) => name, "$.animals", "");
	for (const [i, player] of (profile?.players ?? []).entries()) {
		if (player.animal !== undefined)
			playerJudge.expect(
				profile.animals.includes(player.animal),
				"$.players[" + i + "].animal",
				"must name a gallery animal",
			);
	}
	const seatsFile = "review/seats.json";
	const seats = reader.rows(PRODUCT, seatsFile);
	const { expect, index } = reader.judge(PRODUCT, seatsFile);
	index(seats, (row) => row.at, "$", "at");
	index(seats, (row) => row.player, "$", "player");
	const authoredSeats = new Map(
		(authored ?? []).map((seat) => [seat.at, seat]),
	);
	const plays = new Map();
	for (const [i, seat] of seats.entries()) {
		const path = "$[" + i + "]";
		expect(
			players.has(seat.player),
			path + ".player",
			"seat must belong to a gallery player",
		);
		for (const [j, hand] of seat.hand.entries()) {
			const at = path + ".hand[" + j + "]";
			expect(
				cards.has(hand.card),
				at + ".card",
				"hand must name a gallery face",
			);
			if (hand.play) {
				expect(
					!plays.has(hand.play),
					at + ".play",
					"duplicate played face token " + hand.play,
				);
				plays.set(hand.play, hand.card);
			}
			const written = authoredSeats
				.get(seat.at)
				?.hand.find((face) => face.card === hand.card);
			if (authored)
				expect(
					written,
					at + ".card",
					"hand card must occur in its authored seat",
				);
			if (written)
				expect(
					hand.question === written.question,
					at + ".question",
					"question token must match its authored gallery face",
				);
		}
	}
	return plays;
}

function checkGalleryStates(reader, cards, plays) {
	const tableFile = "review/table.json";
	const table = reader.record(PRODUCT, tableFile);
	if (table) {
		const { expect, index } = reader.judge(PRODUCT, tableFile);
		expect(
			cards.has(table.pile.top),
			"$.pile.top",
			"top card must name a gallery face",
		);
		index(table.pile.played, (id) => id, "$.pile.played", "");
		for (const [i, token] of table.pile.played.entries()) {
			expect(
				plays.has(token),
				"$.pile.played[" + i + "]",
				"played token must name a card in the gallery hands",
			);
		}
	}
	const file = "review/game-states.json";
	const states = reader.record(PRODUCT, file);
	if (!states) return;
	const { expect } = reader.judge(PRODUCT, file);
	for (const [name, state] of Object.entries(states["last-card"].states)) {
		if (state.played !== undefined)
			expect(
				plays.has(state.played),
				"$.last-card.states." + name + ".played",
				"played token must name a card in the gallery hands",
			);
	}
}

function checkAuthoredSeats(value, { expect }) {
	const isList = Array.isArray(value);
	expect(isList, "$", "must be a list of authored seats");
	if (!isList) return false;
	return value
		.map((seat, i) => {
			const valid =
				isObject(seat) &&
				typeof seat.at === "string" &&
				Array.isArray(seat.hand) &&
				seat.hand.every(
					(face) => isObject(face) && typeof face.card === "string",
				);
			expect(
				valid,
				"$[" + i + "]",
				"authored seat must name its position and hand cards",
			);
			return valid;
		})
		.every(Boolean);
}

export function checkForestReview(reader, soup, config) {
	const authored = new Map(
		AUTHORED.filter(
			(name) =>
				reader.record(PRODUCT, "review/" + name + ".json") !== undefined,
		).map((name) => [
			name,
			reader.config(
				PRODUCT,
				"content/" + name + ".json",
				name === "seats" ? checkAuthoredSeats : undefined,
			),
		]),
	);
	const services = checkGalleryServices(
		reader,
		soup,
		authored.get("services"),
		config,
	);
	const cards = checkGalleryCards(reader, services);
	checkGalleryQuestions(reader, cards, services);
	const plays = checkGallerySeats(reader, cards, authored.get("seats"));
	checkGalleryStates(reader, cards, plays);
	checkDisplayFields(reader, authored);
	for (const [name, expected] of authored) {
		if (name === "services" || expected === undefined) continue;
		const file = "review/" + name + ".json";
		reader
			.judge(PRODUCT, file)
			.expect(
				isDeepStrictEqual(reader.record(PRODUCT, file), expected),
				"$",
				"gallery records must match authored content/" + name + ".json",
			);
	}
}
