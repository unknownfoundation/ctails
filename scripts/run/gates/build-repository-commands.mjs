// npm aliases resolve to the last tool their script runs.
const readPackageEntry = (scripts, name, pattern) => {
	const command = scripts[name]?.split(" && ").at(-1);
	const entry = pattern.exec(command ?? "")?.[1];

	if (!entry)
		throw new Error(`package.json: ${name} has no supported command entry`);

	return entry;
};

export const buildRepositoryCommands = (
	{ scripts },
	{ groups, packageEntry },
) => {
	return Object.fromEntries(
		Object.entries(groups).map(([group, entries]) => [
			group,
			entries.map(([path, name]) =>
				name ? [readPackageEntry(scripts, name, packageEntry), name] : [path],
			),
		]),
	);
};
