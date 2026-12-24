// Preserve one row per observation even when a value contains a tab or line break.
export const formatTsv = (columns, rows) =>
	[columns, ...rows]
		.map((row) =>
			row
				.map((field) =>
					String(field ?? "")
						.replaceAll("\t", "\\t")
						.replaceAll("\r", "\\r")
						.replaceAll("\n", "\\n"),
				)
				.join("\t"),
		)
		.join("\n");
