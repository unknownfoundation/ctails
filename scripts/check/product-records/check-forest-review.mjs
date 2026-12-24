// Check the identities, links and artwork of the written gallery.
const SVG_EXTENSION = /\.svg$/;

const REVIEW_ART = {
	"Arch_Amazon-Simple-Storage-Service_64.svg": "s3",
	"Arch_Amazon-Elastic-Block-Store_64.svg": "ebs",
	"Arch_Amazon-EFS_64.svg": "efs",
	"Arch_Amazon-FSx_64.svg": "fsx",
};

const checkGalleryServices = (reader, soup, config) => {
	const file = reader.settings.files.reviewServices;
	const rows = reader.rows(reader.settings.roles.deck, file);
	const { equal, expect, index, icon } = reader.judge(
		reader.settings.roles.deck,
		file,
	);
	const services = index(rows);

	for (const [i, row] of rows.entries()) {
		const path = `$[${i}]`;
		const card = config && soup.readCard(config.soupArea, row.soupCard)?.card;
		if (soup.index && config && row.soupCard)
			expect(
				card,
				`${path}.soupCard`,
				`must link to a card of the gallery area for ${row.id}`,
			);
		if (card)
			equal(row.iconFile, card.icon, {
				path: `${path}.iconFile`,
				meaning: `artwork must match the gallery service ${row.id}`,
			});
		icon(row.iconFile, `${path}.iconFile`);
		const kind =
			row.iconFile === null
				? `letters/${row.id}`
				: (REVIEW_ART[row.iconFile] ??
					`aws/${row.iconFile.replace(SVG_EXTENSION, "")}`);
		equal(row.icon, kind, {
			path: `${path}.icon`,
			meaning: `must name the chosen artwork or letter for ${row.id}`,
		});
		equal(row.iconLetter, row.iconFile === null ? [...row.short][0] : null, {
			path: `${path}.iconLetter`,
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
				`$.${field}[${i}].service`,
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
		const path = `$[${i}]`;
		expect(
			services.has(question.service),
			`${path}.service`,
			"must name a gallery service",
		);
		equal(cards.get(question.card)?.service, question.service, {
			path: `${path}.card`,
			meaning: "question must name a gallery face of its service",
		});
		expect(
			question.choices.some((choice) => choice.right === true),
			`${path}.choices`,
			"gallery question must have a right choice",
		);
		for (const [j, choice] of question.choices.entries()) {
			if (choice.service !== undefined) {
				expect(
					services.has(choice.service),
					`${path}.choices[${j}].service`,
					"choice must name a gallery service",
				);
			}
		}
		if (question.wrongPick === undefined) continue;
		const pick = question.choices[question.wrongPick];
		expect(
			pick !== undefined,
			`${path}.wrongPick`,
			"wrong pick is out of range",
		);
		if (pick)
			expect(
				pick.right !== true,
				`${path}.wrongPick`,
				"wrong pick points to a right choice",
			);
	}
};

const checkGallerySeats = (reader, cards) => {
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
				`$.players[${i}].animal`,
				"must name a gallery animal",
			);
	}

	const seatsFile = reader.settings.files.reviewSeats;
	const seats = reader.rows(reader.settings.roles.deck, seatsFile);
	const { expect, index } = reader.judge(reader.settings.roles.deck, seatsFile);

	index(seats, (row) => row.at, { path: "$", field: "at" });
	index(seats, (row) => row.player, { path: "$", field: "player" });

	const plays = new Map();

	for (const [i, seat] of seats.entries()) {
		const path = `$[${i}]`;
		expect(
			players.has(seat.player),
			`${path}.player`,
			"seat must belong to a gallery player",
		);
		for (const [j, hand] of seat.hand.entries()) {
			const at = `${path}.hand[${j}]`;
			expect(
				cards.has(hand.card),
				`${at}.card`,
				"hand must name a gallery face",
			);
			if (hand.play) {
				expect(
					!plays.has(hand.play),
					`${at}.play`,
					`duplicate played face token ${hand.play}`,
				);
				plays.set(hand.play, hand.card);
			}
		}
	}
};

export const checkForestReview = (reader, soup, config) => {
	const services = checkGalleryServices(reader, soup, config);
	const cards = checkGalleryCards(reader, services);
	checkGalleryQuestions(reader, cards, services);
	checkGallerySeats(reader, cards);
};
