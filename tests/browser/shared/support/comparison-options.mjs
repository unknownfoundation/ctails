import { reviewIndex } from "../../../../scripts/report/review-page/review-index.mjs";
import {
	RUN_FAILED,
	flag,
	roots,
	sitesOf,
} from "../../../../scripts/shared/testing/roots.mjs";
import { viewsOf } from "./browser-session.mjs";
import { runnerSelector } from "./selection.mjs";

export const hasComparisonTarget = ({ which, sites, args }) =>
	Boolean(
		which &&
			sites.length &&
			(flag(args, "against", "") || flag(args, "design", "")),
	);
export const readComparisonOptions = (args, { kind, defaultPort }) => {
	const which = args.find((argument) => !argument.startsWith("--"));
	const port = Number(flag(args, "port", defaultPort));
	const views = viewsOf(flag(args, "views", "1440,360"));
	const select = runnerSelector(args);
	const sites = sitesOf(which, args);
	if (!hasComparisonTarget({ which, sites, args })) {
		process.stderr.write(
			`usage: node tests/browser/shared/support/${kind}/run.mjs <site|all> (--against=… or --design=…)\n`,
		);
		return null;
	}
	const review = reviewIndex(
		flag(args, "out", ""),
		kind,
		flag(args, "max-bytes"),
	);
	return { port, views, select, sites, review };
};

export const withComparisonRoots = async (site, args, compare) => {
	const { a, b, done } = roots(site, args);
	process.stdout.write(`== ${site}: ${a.name} against ${b.name}\n`);
	try {
		await compare(a, b);
	} finally {
		done();
	}
};

export const reportComparison = ({
	failed,
	compared,
	differ,
	unsteady,
	broken,
	tail,
}) => {
	if (failed) {
		process.stdout.write(
			`stopped after ${compared} compared: the run failed (above)\n`,
		);
		return RUN_FAILED;
	}
	process.stdout.write(
		`${compared} compared, ${differ} differ, ${unsteady} unsteady, ${broken} broken${tail}\n`,
	);
	return differ || unsteady || broken ? 1 : 0;
};
