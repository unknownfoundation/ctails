// Each waiver names one occurrence in a built file and its rendered or executable output.
import { listProductsInBarOrder } from "../../../src/shared/build/places.mjs";

const EXCEPTION_RULE_NAME = /^[a-z-]+$/;

const FILE = /^dist\/(cloud[a-z]+)\/.+\.(?:html|js)$/;
const KINDS = new Set(["page", "part", "script", "producer"]);
const COLUMNS = 6;

const readRows = (rows, findings, label) => {
	const entries = new Map();

	if (!Array.isArray(rows)) {
		findings.push(label + ": expected a list of exception rows");

		return entries;
	}
	for (const [index, row] of rows.entries()) {
		const at = label + ": row " + (index + 1);
		const [file, kind, rule, path, line, address] = Array.isArray(row)
			? row
			: [];
		const match = FILE.exec(file);
		if (
			row?.length !== COLUMNS ||
			!match ||
			!KINDS.has(kind) ||
			!EXCEPTION_RULE_NAME.test(rule) ||
			typeof path !== "string" ||
			!path.trim() ||
			!Number.isSafeInteger(line) ||
			line <= 0 ||
			typeof address !== "string"
		) {
			findings.push(
				at +
					": expected a built file, output kind, rule, path, line and address",
			);
			continue;
		}
		if (!listProductsInBarOrder().includes(match[1])) {
			findings.push(
				at + ': names "' + match[1] + '", which is no public product',
			);
			continue;
		}
		const key = JSON.stringify(row);
		if (entries.has(key))
			findings.push(at + ": duplicate exception for " + key);
		else entries.set(key, { site: match[1], at });
	}

	return entries;
};

export const checkSourceLinkExceptions = ({
	problems,
	allowed,
	label,
	sites: products,
	dry = false,
}) => {
	const findings = [];
	const exceptions = readRows(allowed, findings, label);
	let used = 0;

	for (const problem of problems) {
		const [reportedFile, ...fragment] = problem.path.split("#");
		const file = problem.file ?? reportedFile;
		const location = [file, ...fragment].join("#");
		const key = JSON.stringify([
			file,
			problem.kind,
			problem.rule,
			location,
			problem.line,
			problem.address,
		]);
		if (!dry && exceptions.delete(key)) used++;
		else
			findings.push(
				`${problem.path}:${problem.line}: ${problem.message}: ${problem.address}`,
			);
	}
	if (!dry)
		for (const [key, row] of exceptions) {
			if (products.includes(row.site))
				findings.push(`${row.at}: unused exception for ${key}; remove it`);
		}

	return { findings, used };
};
