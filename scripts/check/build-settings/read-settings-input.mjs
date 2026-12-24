// A command can report every policy input that failed to load.
export const readSettingsInput = (file, read) => {
	try {
		return { file, value: read(file).default };
	} catch (error) {
		const problem = {
			missing: error.code === "MODULE_NOT_FOUND",
			reason: error.message,
		};

		return { file, problem };
	}
};
