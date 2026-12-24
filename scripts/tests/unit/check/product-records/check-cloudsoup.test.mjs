import { test } from "node:test";
import { buildInstalledRecordValues } from "../../../../shared/testing/fixtures/installed-record-values.mjs";

const soup = "data/cloudsoup/";

for (const [group, position] of [
	[0, 1],
	[1, 0],
]) {
	test(`a Soup part ID is unique across its card at group ${group}`, () => {
		const values = buildInstalledRecordValues();

		values.checkRecordPlant(
			`${soup}cards/storage.json`,
			(cards) => {
				const groups = cards[0].panels.parts;

				groups[group].items[position].id = groups[0].items[0].id;
			},
			{
				diagnostic: new RegExp(
					`\\$\\[0\\]\\.panels\\.parts\\[${group}\\]\\.items\\[${position}\\]\\.id: duplicate part "amazon-s3/access-point"$`,
				),
			},
		);
	});
}
