import { existsSync } from "node:fs";
import { REPOSITORY_LAYOUT } from "../../../../../scripts/shared/config/repository-layout.mjs";
import {
	readBuildInventory,
	resolveBuildInventoryPath,
} from "../../../../../scripts/shared/delivery/read-distribution-inventory.mjs";
import { REVIEW_CASES_FILE } from "../../../../../src/shared/build/review-addresses.mjs";

export const readFrameBuildMode = (
	distribution,
	{ assumeRegisteredReview = false } = {},
) => {
	const inventory = resolveBuildInventoryPath({
		folder: distribution,
		inventoryFile: REPOSITORY_LAYOUT.buildInventoryFile,
		hasPath: existsSync,
	});
	// Unmarked design or historical roots still promise their registered states.
	if (assumeRegisteredReview && !existsSync(inventory)) return "review";
	const { hashes, stale } = readBuildInventory(inventory);
	if (!hashes || typeof hashes !== "object" || stale)
		throw Error(`unusable build inventory at ${distribution}`);
	// Only review assemblies deliver the Forest review catalogue.
	return Object.hasOwn(hashes, `cloudforest/${REVIEW_CASES_FILE}`)
		? "review"
		: "plain";
};
