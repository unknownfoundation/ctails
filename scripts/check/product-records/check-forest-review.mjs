// Check the written gallery and the field order used when rendering it.
import { isDeepStrictEqual } from "node:util";
import { isRecord } from "../../../src/shared/build/is-record.mjs";
import { readRecordBranches } from "./check-record-relations.mjs";
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";

const ROW_PATH_SEPARATOR = /\]\.|\./;
const SVG_EXTENSION = /\.svg$/;

const REVIEW_ART = {
	"Arch_Amazon-Simple-Storage-Service_64.svg": "s3",
	"Arch_Amazon-Elastic-Block-Store_64.svg": "ebs",
	"Arch_Amazon-EFS_64.svg": "efs",
	"Arch_Amazon-FSx_64.svg": "fsx",
};
const ORDERED_REVIEW_FIELDS = {
	"review/seats": /^\$\[\d+\]\.(?:place|score(?:\.[\w-]+)?)$/,
	"review/game-states":
		/^\$\.(?:last-card\.states(?:\.[\w-]+)?|[\w-]+\.moveOf)$/,
};
const AUTHORED_FILES = [
	"cards",
	"game-states",
	"players",
	"questions",
	"seats",
	"services",
	"table",
];

const checkDisplayFields = (reader, authored) => {
	const file = reader.settings.files.displayFields;
	const order = reader.record(reader.settings.roles.deck, file);

	if (!order) return;

	const { equal, expect, index } = reader.judge(
		reader.settings.roles.deck,
		file,
	);
	const resolveRowIdentity = ({ file: identityFile, path }) =>
		JSON.stringify([identityFile, path]);
	const expectedRows = new Map();

	for (const [orderedFile, pattern] of Object.entries(ORDERED_REVIEW_FIELDS)) {
		readRecordBranches(
			authored.get(orderedFile.slice("review/".length)),
			(record, path) => {
				const fields = Object.keys(record);

				if (
					pattern.test(path) &&
					!isDeepStrictEqual(fields, [...fields].sort(calculateTextOrder))
				) {
					expectedRows.set(
						resolveRowIdentity({
							file: orderedFile,
							path: path.slice(2).split(ROW_PATH_SEPARATOR),
						}),
						fields,
					);
				}
			},
		);
	}

	const actual = index(order, resolveRowIdentity, { path: "$", field: "" });

	for (const [i, row] of order.entries()) {
		const path = "$[" + i + "]";
		const target = row.path.reduce(
			(record, key) =>
				record && Object.hasOwn(record, key) ? record[key] : undefined,
			reader.record(reader.settings.roles.deck, row.file + ".json"),
		);
		expect(
			target && typeof target === "object" && !Array.isArray(target),
			path + ".path",
			"field order must name an object in its file",
		);
		if (target)
			equal(
				[...row.fields].sort(calculateTextOrder),
				Object.keys(target).sort(calculateTextOrder),
				{
					path: path + ".fields",
					meaning: "fields must list every output key once",
				},
			);
		equal(row.fields, expectedRows.get(resolveRowIdentity(row)), {
			path: path + ".fields",
			meaning: "fields must agree with the authored field order",
		});
	}
	equal(
		[...actual.keys()].sort(calculateTextOrder),
		[...expectedRows.keys()].sort(calculateTextOrder),
		{
			path: "$",
			meaning:
				"must cover every authored field order that differs from sorted JSON",
		},
	);
};

const checkGalleryServices = (reader, soup, { authored, config }) => {
	const file = reader.settings.files.reviewServices;
	const rows = reader.rows(reader.settings.roles.deck, file);
	const { equal, expect, index, icon } = reader.judge(
		reader.settings.roles.deck,
		file,
	);
	const services = index(rows);

	if (authored)
		equal(
			rows.map(({ icon: _icon, iconFile, iconLetter, ...row }) => row),
			authored,
			{
				path: "$",
				meaning: "service identity and labels must match the authored gallery",
			},
		);
	for (const [i, row] of rows.entries()) {
		const path = "$[" + i + "]";
		const card = config && soup.readCard(config.soupArea, row.soupCard)?.card;
		if (soup.index && config && row.soupCard)
			expect(
				card,
				path + ".soupCard",
				"must link to a card of the gallery area for " + row.id,
			);
		if (card)
			equal(row.iconFile, card.icon, {
				path: path + ".iconFile",
				meaning: "artwork must match the gallery service " + row.id,
			});
		icon(row.iconFile, path + ".iconFile");
		const kind =
			row.iconFile === null
				? "letters/" + row.id
				: (REVIEW_ART[row.iconFile] ??
					"aws/" + row.iconFile.replace(SVG_EXTENSION, ""));
		equal(row.icon, kind, {
			path: path + ".icon",
			meaning: "must name the chosen artwork or letter for " + row.id,
		});
		equal(row.iconLetter, row.iconFile === null ? [...row.short][0] : null, {
			path: path + ".iconLetter",
			meaning: "only a service without artwork uses its own initial",
		});
	}

	return services;
};

const checkGalleryCards = (reader, services) => {
	const file = reader.settings.files.reviewCards;
	const gallery = reader.record(reader.settings.roles.deck, file);

	if (!gallery) return new Map();

	const { expect, index } = reader.judge(reader.settings.roles.deck, file);

	for (const field of ["sheet", "table"])
		for (const [i, card] of gallery[field].entries()) {
			expect(
				services.has(card.service),
				"$." + field + "[" + i + "].service",
				"must name a gallery service for this card",
			);
		}

	return index(gallery.table, (row) => row.id, { path: "$.table" });
};

const checkGalleryQuestions = (reader, cards, services) => {
	const file = reader.settings.files.reviewQuestions;
	const { equal, expect, index } = reader.judge(
		reader.settings.roles.deck,
		file,
	);
	const questions = reader.rows(reader.settings.roles.deck, file);

	index(questions);
	for (const [i, question] of questions.entries()) {
		const path = "$[" + i + "]";
		expect(
			services.has(question.service),
			path + ".service",
			"must name a gallery service",
		);
		equal(cards.get(question.card)?.service, question.service, {
			path: path + ".card",
			meaning: "question must name a gallery face of its service",
		});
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
};

const checkGallerySeats = (reader, cards, authored) => {
	const playersFile = reader.settings.files.reviewPlayers;
	const profile = reader.record(reader.settings.roles.deck, playersFile);
	const playerJudge = reader.judge(reader.settings.roles.deck, playersFile);
	const players = playerJudge.index(profile?.players ?? [], (row) => row.id, {
		path: "$.players",
	});

	if (profile)
		playerJudge.index(profile.animals, (name) => name, {
			path: "$.animals",
			field: "",
		});
	for (const [i, player] of (profile?.players ?? []).entries()) {
		if (player.animal !== undefined)
			playerJudge.expect(
				profile.animals.includes(player.animal),
				"$.players[" + i + "].animal",
				"must name a gallery animal",
			);
	}

	const seatsFile = reader.settings.files.reviewSeats;
	const seats = reader.rows(reader.settings.roles.deck, seatsFile);
	const { expect, index } = reader.judge(reader.settings.roles.deck, seatsFile);

	index(seats, (row) => row.at, { path: "$", field: "at" });
	index(seats, (row) => row.player, { path: "$", field: "player" });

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
};

const checkGalleryStates = (reader, cards, plays) => {
	const tableFile = reader.settings.files.reviewTable;
	const table = reader.record(reader.settings.roles.deck, tableFile);

	if (table) {
		const { expect, index } = reader.judge(
			reader.settings.roles.deck,
			tableFile,
		);
		expect(
			cards.has(table.pile.top),
			"$.pile.top",
			"top card must name a gallery face",
		);
		index(table.pile.played, (id) => id, { path: "$.pile.played", field: "" });
		for (const [i, token] of table.pile.played.entries()) {
			expect(
				plays.has(token),
				"$.pile.played[" + i + "]",
				"played token must name a card in the gallery hands",
			);
		}
	}

	const file = reader.settings.files.reviewGameStates;
	const states = reader.record(reader.settings.roles.deck, file);

	if (!states) return;

	const { expect } = reader.judge(reader.settings.roles.deck, file);

	for (const [name, state] of Object.entries(states["last-card"].states)) {
		if (state.played !== undefined)
			expect(
				plays.has(state.played),
				"$.last-card.states." + name + ".played",
				"played token must name a card in the gallery hands",
			);
	}
};

const checkAuthoredSeats = (value, { expect }) => {
	const isList = Array.isArray(value);

	expect(isList, "$", "must be a list of authored seats");
	if (!isList) return false;

	return value
		.map((seat, i) => {
			const valid =
				isRecord(seat) &&
				typeof seat.at === "string" &&
				Array.isArray(seat.hand) &&
				seat.hand.every(
					(face) => isRecord(face) && typeof face.card === "string",
				);

			expect(
				valid,
				"$[" + i + "]",
				"authored seat must name its position and hand cards",
			);

			return valid;
		})
		.every(Boolean);
};

export const checkForestReview = (reader, soup, config) => {
	const authoredRows = new Map(
		AUTHORED_FILES.filter(
			(name) =>
				reader.record(
					reader.settings.roles.deck,
					"review/" + name + ".json",
				) !== undefined,
		).map((name) => [
			name,
			reader.config(
				reader.settings.roles.deck,
				"content/" + name + ".json",
				name === "seats" ? checkAuthoredSeats : undefined,
			),
		]),
	);
	const services = checkGalleryServices(reader, soup, {
		authored: authoredRows.get("services"),
		config,
	});
	const cards = checkGalleryCards(reader, services);

	checkGalleryQuestions(reader, cards, services);

	const plays = checkGallerySeats(reader, cards, authoredRows.get("seats"));

	checkGalleryStates(reader, cards, plays);
	checkDisplayFields(reader, authoredRows);
	for (const [name, expected] of authoredRows) {
		if (name === "services" || expected === undefined) continue;
		const file = "review/" + name + ".json";
		reader
			.judge(reader.settings.roles.deck, file)
			.expect(
				isDeepStrictEqual(
					reader.record(reader.settings.roles.deck, file),
					expected,
				),
				"$",
				"gallery records must match authored content/" + name + ".json",
			);
	}
};
