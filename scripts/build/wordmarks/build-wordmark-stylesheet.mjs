// Embedded masks let a page opened from disk use the same wordmarks.
const HALF = 0.5;

const EVEN_DIVISOR = 2;

const calculateRoundedCoordinate = (value) => {
	const nearest = Math.round(value);

	return value === nearest - HALF && nearest % EVEN_DIVISOR !== 0
		? nearest - 1
		: nearest;
};

const buildOutline = (glyphs, scale) => {
	let x = 0;
	let y = 0;
	const paths = [];

	for (const { commands, xOffset, yOffset, xAdvance, yAdvance } of glyphs) {
		const originX = x + xOffset;
		const originY = y + yOffset;
		const path = commands
			.map(({ type, values }) => {
				const coordinates = values.map((value, index) =>
					calculateRoundedCoordinate(
						(index % EVEN_DIVISOR === 0
							? value + originX
							: -(value + originY)) * scale,
					),
				);

				return type + coordinates.join(" ");
			})
			.join("");

		paths.push(path);
		x += xAdvance;
		y += yAdvance;
	}

	return { path: paths.join(" "), width: x };
};

const buildWordmarkDrawing = (
	buildWordGlyphs,
	axes,
	{ lettering: { text, scale = 1 }, settings },
) => {
	const { unitsPerEm, glyphs, space } = buildWordGlyphs(axes, text, {
		features: settings.features,
		spaceCodePoint: settings.spaceCodePoint,
	});
	const ascent = calculateRoundedCoordinate(settings.ascent * unitsPerEm);
	const descent = calculateRoundedCoordinate(settings.descent * unitsPerEm);
	const units = settings.svgUnitsPerEm / unitsPerEm;
	const height = ascent - descent;
	const shape = buildOutline(glyphs, units * scale);
	const width = shape.width * scale;
	const view = [
		0,
		calculateRoundedCoordinate(-ascent * units),
		calculateRoundedCoordinate(width * units),
		calculateRoundedCoordinate(height * units),
	].join(" ");

	return {
		svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}"><path d="${shape.path}"/></svg>\n`,
		width: width / unitsPerEm,
		height: height / unitsPerEm,
		descent: descent / unitsPerEm,
		space: (space * scale) / unitsPerEm,
	};
};

const formatDrawingAddress = (svg) => {
	return (
		"data:image/svg+xml," +
		svg
			.trim()
			.replaceAll('"', "'")
			.replaceAll("<", "%3C")
			.replaceAll(">", "%3E")
			.replaceAll("#", "%23")
	);
};

const formatWordmarkRule = (name, cloud, { word, precision }) => {
	const formatMetric = (number) => String(Number(number.toFixed(precision)));

	return [
		`.fam-${name} {`,
		`\t--wordmark-cloud-width: ${formatMetric(cloud.width)};`,
		`\t--wordmark-word-width: ${formatMetric(word.width)};`,
		`\t--wordmark-height: ${formatMetric(cloud.height)};`,
		`\t--wordmark-descent: ${formatMetric(cloud.descent)};`,
		`\t--wordmark-space: ${formatMetric(cloud.space)};`,
		`\t--wordmark-cloud: url("${formatDrawingAddress(cloud.svg)}");`,
		`\t--wordmark-word: url("${formatDrawingAddress(word.svg)}");`,
		"}",
	].join("\n");
};

export const buildWordmarkStylesheet = async (settings, readFont) => {
	const rules = [settings.provenance];
	const drawings = [];

	for (const [name, { file, light, heavy, word, scale }] of Object.entries(
		settings.faces,
	)) {
		const buildWordGlyphs = await readFont(file);
		const cloud = buildWordmarkDrawing(buildWordGlyphs, light, {
			lettering: { text: settings.cloud, scale },
			settings,
		});
		const label = buildWordmarkDrawing(buildWordGlyphs, heavy, {
			lettering: { text: word, scale },
			settings,
		});

		rules.push(
			formatWordmarkRule(name, cloud, {
				word: label,
				precision: settings.metricPrecision,
			}),
		);
		drawings.push(`${name} ${cloud.svg.length} ${label.svg.length}`);
	}

	return { stylesheet: `${rules.join("\n")}\n`, drawings };
};
