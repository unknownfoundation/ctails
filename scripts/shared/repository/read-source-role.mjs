const ROLE_FOLDER = /\/(engine|views|managers|adapters|build)\//;

const ROLE_FILE = /-(view|manager|adapter)\.mjs$/;

export const readSourceRole = (path) => {
	const folder = ROLE_FOLDER.exec(path)?.[1];
	if (folder) return folder;
	const single = ROLE_FILE.exec(path)?.[1];
	return single ? `${single}s` : "module";
};
