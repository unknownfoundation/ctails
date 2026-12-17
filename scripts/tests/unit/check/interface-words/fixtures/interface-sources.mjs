const INTERFACE_SOURCE = /\.(?:m?js|html|css)$/;

export const prepareInterfaceSources = (files) => {
	const sources = Object.entries(files)
		.filter(([file]) => INTERFACE_SOURCE.test(file))
		.map(([file, text]) => ({ file, text }));
	return {
		sharedSources: sources.filter(({ file }) => file.startsWith("src/shared/")),
		productSources: sources.filter(
			({ file }) => file.startsWith("src/") && !file.startsWith("src/shared/"),
		),
		buildSources: sources.filter(({ file }) =>
			file.startsWith("scripts/build/"),
		),
	};
};

export const formatSourceReceipt = ({ code, lines }) => ({
	status: code,
	stdout: lines.join("\n"),
});
