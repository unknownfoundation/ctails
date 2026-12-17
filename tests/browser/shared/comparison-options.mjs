import { reviewIndex } from "../../../scripts/report/review-page/review-index.mjs";
import {
	RUN_FAILED,
	flag,
	roots,
	sitesOf,
} from "../../../scripts/shared/testing/roots.mjs";
import { viewsOf } from "./browser-session.mjs";
import { runnerSelector } from "./selection.mjs";

export const readComparisonOptions = (args, { kind, defaultPort }) => {
	const which = args.find((argument) => !argument.startsWith("--"));
	const port = Number(flag(args, "port", defaultPort));
	const views = viewsOf(flag(args, "views", "1440,360"));
	const select = runnerSelector(args);
	const sites = sitesOf(which, args);
	if (
		!which ||
		!sites.length ||
		!(flag(args, "against", "") || flag(args, "design", ""))
	) {
		console.error(
			`usage: node tests/e2e/${kind}/run.mjs <site|all> (--against=… or --design=…)`,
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
	console.log(`== ${site}: ${a.name} against ${b.name}`);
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
		console.log(`stopped after ${compared} compared: the run failed (above)`);
		return RUN_FAILED;
	}
	console.log(
		`${compared} compared, ${differ} differ, ${unsteady} unsteady, ${broken} broken${tail}`,
	);
	return differ || unsteady || broken ? 1 : 0;
};
