// The generated payload retains the field order used for the published part checksums.
import { CROSS_PRODUCT_ROOT } from "../../../scripts/build/places.mjs";
import { openSourceFiles } from "../../../scripts/repository/source-files.mjs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { cardKey } from "../managers/session/evidence.mjs";
import {
	AREA_NAMES_BY_ID,
	SERVICE_GROUPS_BY_ID,
	SERVICES_BY_CARD_KEY,
} from "./read-catalogue.mjs";
import { SOURCE_ROOT } from "./paths.mjs";

// The field order is part of the published gzip bytes and their loader checksums.
function projectQuestionForAreaPart({
	id,
	family,
	choice_kind,
	difficulty,
	band,
	situation,
	ask,
	rests_on,
	services,
	choices,
	thread,
	field,
	area,
	group,
	groupPosition,
	kind,
}) {
	return {
		id,
		family,
		choice_kind,
		difficulty,
		band,
		situation,
		ask,
		rests_on,
		services,
		choices: choices.map(
			({ id, subject, is_right, text, statement, difference, facts }) => ({
				id,
				subject,
				is_right,
				text,
				statement,
				difference,
				facts,
			}),
		),
		thread: thread.map(({ pointer, card, pages, checked_on }) => ({
			pointer,
			card,
			pages,
			checked_on,
		})),
		field,
		area,
		group,
		groupPosition,
		kind,
	};
}

export function encodeAreaPart(id, questions) {
	const serviceIds = new Set(
		questions.flatMap((q) => [
			...q.services.map((service) => cardKey({ area: q.area, service })),
			...q.thread
				.filter((line) => line.card.area !== null)
				.map((line) => cardKey(line.card)),
		]),
	);
	const services = Object.fromEntries(
		[...serviceIds].map((key) => {
			const { name, field, href, icon, reportName, reportField } =
				SERVICES_BY_CARD_KEY[key];
			if (icon === undefined)
				return [key, { name, field, href, iconSrc: null }];
			const image =
				icon &&
				openSourceFiles(SOURCE_ROOT).read(
					join(CROSS_PRODUCT_ROOT, "assets/icons/aws", icon),
				);
			const iconSrc = image
				? "data:image/svg+xml;base64," + image.toString("base64")
				: null;
			return [
				key,
				{ name, field, icon, iconSrc, href, reportName, reportField },
			];
		}),
	);
	const groups = Object.fromEntries(
		Object.entries(SERVICE_GROUPS_BY_ID).filter(
			([, group]) => group.area === id,
		),
	);
	const bytes = gzipSync(
		JSON.stringify({
			id,
			areaName: AREA_NAMES_BY_ID[id],
			groups,
			questions: questions.map(projectQuestionForAreaPart),
			services,
		}),
	);
	return (
		"window.CTales.parts.register(" +
		JSON.stringify(id) +
		"," +
		JSON.stringify(bytes.toString("base64")) +
		");\n"
	);
}
