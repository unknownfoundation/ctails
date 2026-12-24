// An asset needs a registry entry that accounts for its file, licence and consumers.
// Usage: [<site>] [--root=<folder>]
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../src/shared/build/source-record.mjs";
import { ICON_DIRECTORY } from "../../../src/shared/consts/icon-paths.mjs";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { REGISTRY, PRODUCT_RECORD_FOLDERS } from "./settings.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import {
	isNamedConstant,
	parseScript,
	readScriptNodes,
	readMemberName,
	readString,
} from "../../shared/syntax/read-program.mjs";
import { join, basename, posix, sep, relative } from "node:path";

const JAVASCRIPT_EXTENSION = /\.m?js$/;

const SVG_EXTENSION = /\.svg$/;

const FOLDER_END = "/";

const LISTED_BY = "listedBy";

const SCRIPT = /\.(m?js)$/;

const DRAWING_CALLS = new Set(["renderDrawing"]);

const SOURCE = /\.(m?js|html|css)$/;

const BUILD_SHELVES = new Set([
	"templates",
	"content",
	"review-states",
	"registries",
]);

// Relative owner names let a module’s source role witness the registered owner.
const readSourceOwners = (sourceFolder, code) => {
	const owners = new Set();

	for (const file of code) {
		const members = relative(sourceFolder, file).split(sep);
		if (members.length > 1) {
			const role = members.shift();
			if (role === "build") {
				owners.add(role);
				if (BUILD_SHELVES.has(members[0])) members.shift();
			}
		}
		const member = members.join("/");
		if (JAVASCRIPT_EXTENSION.test(member))
			owners.add(member.replace(JAVASCRIPT_EXTENSION, ""));
		members.pop();
		while (members.length) {
			owners.add(members.join("/"));
			members.pop();
		}
	}

	return owners;
};

// A folder’s manifest witnesses its member files without individual source references.
const checkFolder = (where, folder, { row, files, context, findings }) => {
	const { root, hasPath, readFileText } = context;
	const listedBy = row[LISTED_BY];
	const file = typeof listedBy === "string" ? join(root, listedBy) : null;

	if (!(file && hasPath(file))) {
		findings.push(`${where}: ${folder} names no ${LISTED_BY} file that exists`);

		return;
	}

	const listed = readSourceRecord(readFileText(file)).files;

	if (
		listed === null ||
		typeof listed !== "object" ||
		Array.isArray(listed) ||
		Object.keys(listed).length === 0
	) {
		findings.push(
			`${where}: ${folder} is listed by ${listedBy}, which holds no files`,
		);

		return;
	}

	const presentFileNames = files
		.filter((filePath) => filePath.startsWith(folder))
		.map((filePath) => filePath.slice(folder.length));

	for (const name of presentFileNames)
		if (!(name in listed))
			findings.push(
				`${where}: ${folder}${name} is in the folder and ${listedBy} does not list it`,
			);
	for (const name of Object.keys(listed))
		if (!presentFileNames.includes(name))
			findings.push(
				`${where}: ${folder}${name} is listed by ${listedBy} and there is no such file`,
			);
};

const hasIconFileExpression = (node) => {
	if (node.type === "TemplateLiteral") {
		return node.expressions.some(
			(expression, index) =>
				readMemberName(expression) === "icon" &&
				node.quasis[index + 1].value.cooked.startsWith(".svg"),
		);
	}

	return (
		node.type === "BinaryExpression" &&
		node.operator === "+" &&
		readString(node.right) === ".svg" &&
		node.left.type === "BinaryExpression" &&
		node.left.operator === "+" &&
		node.left.right.name === "icon"
	);
};

const readScriptFacts = (source, file, facts) => {
	for (const { node } of readScriptNodes(parseScript(source, file))) {
		const literal = readString(node);
		if (literal !== undefined) facts.strings.push(literal);
		if (node.type === "TemplateElement")
			facts.strings.push(node.value.cooked ?? node.value.raw);
		if (
			node.type === "VariableDeclarator" &&
			isNamedConstant(node.id) &&
			readString(node.init) !== undefined
		) {
			facts.constants.set(node.id.name, readString(node.init));
		}
		if (node.type === "CallExpression" && DRAWING_CALLS.has(node.callee.name))
			facts.drawings.push(node.arguments[0]);
		if (hasIconFileExpression(node)) facts.hasIconFiles = true;
	}
};

const readSourceFacts = (files, { readFileText, resolveRelativePath }) => {
	const facts = {
		strings: [],
		constants: new Map(),
		drawings: [],
		hasIconFiles: false,
	};
	const drawingNames = new Set();

	for (const file of files) {
		const source = readFileText(file);
		if (SCRIPT.test(file))
			readScriptFacts(source, resolveRelativePath(file), facts);
		else facts.strings.push(source);
	}
	for (const argument of facts.drawings) {
		const drawing = readString(argument) ?? facts.constants.get(argument?.name);
		if (drawing !== undefined) drawingNames.add(drawing);
	}

	return {
		text: facts.strings.join("\n"),
		drawn: drawingNames,
		hasIconFiles: facts.hasIconFiles,
	};
};

const checkUnlistedAssets = (files, rows, { where, findings }) => {
	const folders = Object.keys(rows).filter((path) => path.endsWith(FOLDER_END));

	for (const filePath of files)
		if (
			!(
				filePath in rows ||
				folders.some((folder) => filePath.startsWith(folder))
			)
		)
			findings.push(`${where}: ${filePath} is not listed`);
};

const checkAssetRow = (
	rowPath,
	row,
	{
		files,
		where,
		registryLicence,
		owners,
		isShared,
		sources,
		drawingNames,
		iconNames,
		context,
		findings,
	},
) => {
	if (!(rowPath.endsWith(FOLDER_END) || files.includes(rowPath)))
		findings.push(`${where}: ${rowPath} is listed, and there is no such file`);
	if (!row.is) findings.push(`${where}: ${rowPath} does not say what it is`);
	if (!(row.licence || registryLicence))
		findings.push(`${where}: ${rowPath} has no licence`);
	for (const owner of row.usedBy || [])
		if (!owners.has(owner))
			findings.push(
				`${where}: ${rowPath} is used by "${owner}", which is no ${isShared ? "site" : "component or module"}`,
			);
	if (rowPath.endsWith(FOLDER_END)) {
		checkFolder(where, rowPath, { row, files, context, findings });

		return;
	}

	const name = basename(rowPath).replace(SVG_EXTENSION, "");

	if (
		!(
			sources.includes(basename(rowPath)) ||
			drawingNames.has(name) ||
			iconNames.has(rowPath)
		)
	)
		findings.push(`${where}: ${rowPath} is named by no source`);
};

const checkAssetRegistry = (
	{ assetFolder, sourceFolder, isShared = false },
	context,
	{ findings, counts },
) => {
	const {
		root,
		hasPath,
		resolveRelativePath,
		listCheckFiles,
		readFileText,
		readProductCodePaths,
		discoveredProducts,
	} = context;
	if (!hasPath(assetFolder)) return;

	const file = resolveSourceRecordPath(join(assetFolder, REGISTRY), hasPath);
	const files = listCheckFiles(
		assetFolder,
		(fileName) => fileName !== basename(file),
	).map((filePath) =>
		relative(assetFolder, filePath).split(sep).join(posix.sep),
	);

	if (!hasPath(file)) {
		findings.push(
			`${resolveRelativePath(assetFolder)}: an assets folder with no registry (${REGISTRY})`,
		);

		return;
	}

	const reg = readSourceRecord(readFileText(file));
	const where = resolveRelativePath(file);
	const rows = reg.files || {};

	counts.rows += Object.keys(rows).length;
	counts.files += files.length;

	const code = isShared
		? listCheckFiles(sourceFolder, (name) => SOURCE.test(name))
		: readProductCodePaths(sourceFolder, (name) => SOURCE.test(name));
	const products = isShared
		? discoveredProducts.filter((product) =>
				hasPath(
					join(
						root,
						REPOSITORY_LAYOUT.sourceFolder,
						product,
						REPOSITORY_LAYOUT.pageSettings,
					),
				),
			)
		: [];
	const sourceFactsByProduct = new Map(
		products.map((product) => {
			const productSourceFolder = join(
				root,
				REPOSITORY_LAYOUT.sourceFolder,
				product,
			);

			return [
				product,
				readSourceFacts(
					readProductCodePaths(productSourceFolder, (name) =>
						SOURCE.test(name),
					),
					context,
				),
			];
		}),
	);
	const readProductRecordText = (product) =>
		PRODUCT_RECORD_FOLDERS.flatMap((recordFolder) =>
			listCheckFiles(
				join(root, REPOSITORY_LAYOUT.sourceFolder, product, recordFolder),
				(fileName, path) =>
					fileName.endsWith(".json") ||
					(fileName.endsWith(".mjs") && path.includes("/config/records/")),
			).map(readFileText),
		).join("\n");
	const own = readSourceFacts(code, context);
	const sources = [
		own.text,
		...products.flatMap((product) => [
			sourceFactsByProduct.get(product).text,
			readFileText(
				join(
					root,
					REPOSITORY_LAYOUT.sourceFolder,
					product,
					REPOSITORY_LAYOUT.pageSettings,
				),
			),
			readProductRecordText(product),
		]),
	].join("\n");
	// A record’s icon key witnesses a shared asset only where product code resolves it to that asset.
	const iconNames = new Set(
		products
			.filter((product) => sourceFactsByProduct.get(product).hasIconFiles)
			.flatMap((product) =>
				[
					...readProductRecordText(product).matchAll(
						/"icon"\s*:\s*"([a-z0-9-]+)"/g,
					),
				].map((match) => `${ICON_DIRECTORY}/${match[1]}.svg`),
			),
	);
	const owners = isShared
		? new Set(products)
		: readSourceOwners(sourceFolder, code);
	const drawingNames = new Set([
		...own.drawn,
		...products.flatMap((product) => [
			...sourceFactsByProduct.get(product).drawn,
		]),
	]);

	checkUnlistedAssets(files, rows, { where, findings });

	const evidence = {
		files,
		where,
		registryLicence: reg.licence,
		owners,
		isShared,
		sources,
		drawingNames,
		iconNames,
		context,
		findings,
	};

	for (const [rowPath, row] of Object.entries(rows))
		checkAssetRow(rowPath, row, evidence);
};

export const runAssets = (context) => {
	const { root, selectedProducts, selectedProduct, buildCheckReport } = context;
	const findings = [];
	const counts = { rows: 0, files: 0 };
	for (const product of selectedProducts) {
		const sourceFolder = join(root, REPOSITORY_LAYOUT.sourceFolder, product);
		checkAssetRegistry(
			{
				assetFolder: join(sourceFolder, REPOSITORY_LAYOUT.assetFolder),
				sourceFolder,
			},
			context,
			{ findings, counts },
		);
	}
	if (!selectedProduct) {
		const sourceFolder = join(root, REPOSITORY_LAYOUT.familyFolder);
		checkAssetRegistry(
			{
				assetFolder: join(sourceFolder, REPOSITORY_LAYOUT.assetFolder),
				sourceFolder,
				isShared: true,
			},
			context,
			{ findings, counts },
		);
	}
	return buildCheckReport("assets", findings, [
		[counts.rows, "registry rows", "no assets/assets.mjs holds a row"],
		[counts.files, "asset files"],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runAssets(context));
}
