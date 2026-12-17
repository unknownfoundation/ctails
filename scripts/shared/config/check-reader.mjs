// Repository-wide checks cover authored shelves and root files; local workspaces can be neither tracked nor ignored.
import { REPOSITORY_LAYOUT } from "./repository-layout.mjs";
import { REPOSITORY_SCRATCH } from "./repository-scratch.mjs";

export const CHECK_READER = Object.freeze({
	ignoreFile: REPOSITORY_LAYOUT.sourceIgnores,
	gitMarker: REPOSITORY_SCRATCH.gitMarker,
	rootFolders: new Set([
		REPOSITORY_LAYOUT.sourceFolder,
		REPOSITORY_LAYOUT.toolFolder,
		REPOSITORY_LAYOUT.siteTests,
		REPOSITORY_LAYOUT.documentationFolder,
		REPOSITORY_LAYOUT.dataFolder,
		".github",
	]),
});
