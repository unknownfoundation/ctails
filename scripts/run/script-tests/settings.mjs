// The folder names carry each tooling test's level.
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";

export const SCRIPT_TEST_LEVELS = Object.freeze({
	unit: REPOSITORY_LAYOUT.toolUnitPrefix,
	integration: REPOSITORY_LAYOUT.toolIntegrationPrefix,
});
