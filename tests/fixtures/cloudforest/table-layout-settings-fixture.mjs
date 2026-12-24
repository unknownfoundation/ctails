import { readFileSync } from "node:fs";
import {
	config,
	readPageSettings,
	screenClasses,
} from "../../../src/cloudforest/build/content/page-settings.mjs";
import { readTableLayoutSettings } from "../../../src/cloudforest/build/content/read-table-layout-settings.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";

const root = new URL("../../../src/cloudforest/", import.meta.url);

export const readLayoutSource = (file) =>
	readSourceRecord(
		readFileSync(new URL(`config/table-layout/${file}`, root), "utf8"),
	);

export const readLayoutFixture = ({
	changed = {},
	drawing,
	extraFiles = [],
	games,
} = {}) => {
	readPageSettings();
	const list = [
		"table.mjs",
		...config.games.map((game) => `${game}.mjs`),
		...extraFiles,
	];
	const sources = {
		listSourceRecordFiles: () => list,
		exists: (file) => list.includes(file.split("/").at(-1)),
		read: (file) => {
			const name = file.split("/").at(-1);
			if (Object.hasOwn(changed, name)) return JSON.stringify(changed[name]);
			if (name === "stump.svg" && drawing !== undefined) return drawing;
			return readFileSync(new URL(file, root), "utf8");
		},
	};
	return readTableLayoutSettings({
		sources,
		siteSourceFolder: new URL(root).pathname,
		games: games ?? config.games,
		handSize: config.handSize,
		screenBounds: screenClasses,
	});
};
