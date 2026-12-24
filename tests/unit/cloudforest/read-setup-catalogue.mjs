import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import { readFileSync } from "node:fs";

export const catalogue = () => {
	return readFileSync(
		resolveSourceUrl("src/cloudforest/features/setup/views/game-choice.mjs"),
		"utf8",
	);
};
