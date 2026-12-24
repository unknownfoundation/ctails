// The generated payload retains the field order used for the published part checksums.
import { CROSS_PRODUCT_ROOT } from "../../shared/build/places.mjs";
import { buildSourceFileReader } from "../../shared/build/source-files.mjs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { buildCardKey } from "./quiz/quiz-page.mjs";
import {
	areaNamesById,
	serviceGroupsById,
	servicesByCardKey,
} from "./read-catalogue.mjs";
import { SOURCE_ROOT } from "./paths.mjs";

// The field order is part of the published gzip bytes and their loader checksums.
function buildAreaPartQuestion({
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

export function formatAreaPart(id, questions) {
	const serviceIds = new Set(
		questions.flatMap((question) => [
			...question.services.map((service) =>
				buildCardKey({ area: question.area, service }),
			),
			...question.thread
				.filter((line) => line.card.area !== null)
				.map((line) => buildCardKey(line.card)),
		]),
	);
	const services = Object.fromEntries(
		[...serviceIds].map((key) => {
			const {
				name,
				field,
				href: linkAddress,
				icon,
				reportName,
				reportField,
			} = servicesByCardKey[key];
			if (icon === undefined)
				return [key, { name, field, href: linkAddress, iconSrc: null }];
			const image =
				icon &&
				buildSourceFileReader(SOURCE_ROOT).read(
					join(CROSS_PRODUCT_ROOT, "assets/icons/aws", icon),
				);
			const iconSource = image
				? "data:image/svg+xml;base64," + image.toString("base64")
				: null;
			return [
				key,
				{
					name,
					field,
					icon,
					iconSrc: iconSource,
					href: linkAddress,
					reportName,
					reportField,
				},
			];
		}),
	);
	const groups = Object.fromEntries(
		Object.entries(serviceGroupsById).filter(([, group]) => group.area === id),
	);
	const bytes = gzipSync(
		JSON.stringify({
			id,
			areaName: areaNamesById[id],
			groups,
			questions: questions.map(buildAreaPartQuestion),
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
