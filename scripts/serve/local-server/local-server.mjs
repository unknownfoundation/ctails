// Preview the assembled site over loopback so root-relative routes behave as they do on the host.
// Usage: [--port=<port>]
import "../../shared/require-node-version.mjs";
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { SHARED_PATHS } from "../../shared/config/command-paths.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { createReadStream, realpathSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, isAbsolute, join, relative, sep } from "node:path";
import { parseArgs } from "node:util";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import { MAX_TCP_PORT } from "./settings.mjs";

const HOST = "127.0.0.1";

const PERMANENT_REDIRECT = 308;

const BAD_REQUEST = 400;

const NOT_FOUND = 404;

const METHOD_NOT_ALLOWED = 405;

const DECIMAL_PORT = /^\d+$/;

const TYPES = {
	".html": "text/html; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".svg": "image/svg+xml",
	".woff2": "font/woff2",
};

const physicalPreviewFiles = { readStatus: statSync, realPath: realpathSync };

const isInsideDistribution = (dist, file) => {
	const within = relative(dist, file);

	return (
		!isAbsolute(within) && within !== ".." && !within.startsWith(`..${sep}`)
	);
};

const resolvePreviewFile = (dist, path, { readStatus, realPath }) => {
	let file = join(dist, path);

	if (!isInsideDistribution(dist, file))
		throw new Error("Outside the preview folder");
	if (readStatus(file).isDirectory())
		file = join(file, REPOSITORY_LAYOUT.landingPage);

	const target = realPath(file);

	if (!(isInsideDistribution(dist, target) && readStatus(target).isFile())) {
		throw new Error("Outside the preview folder");
	}

	return target;
};

const writePreviewFailure = (response, status, message) => {
	response.writeHead(status).end(message);
};

const writePreviewResponse = (
	request,
	response,
	{ dist, files, readStream },
) => {
	if (request.method !== "GET" && request.method !== "HEAD") {
		response.writeHead(METHOD_NOT_ALLOWED, { Allow: "GET, HEAD" }).end();

		return;
	}

	let pathname;

	try {
		pathname = decodeURIComponent(
			new URL(request.url, `http://${HOST}`).pathname,
		);
	} catch {
		return writePreviewFailure(response, BAD_REQUEST, "Invalid address");
	}

	let file;

	try {
		file = resolvePreviewFile(dist, pathname, files);
	} catch {
		return writePreviewFailure(response, NOT_FOUND, "Page not found");
	}

	if (
		!(pathname.endsWith("/") || extname(pathname)) &&
		file.endsWith(sep + REPOSITORY_LAYOUT.landingPage)
	) {
		const url = new URL(request.url, `http://${HOST}`);
		response
			.writeHead(PERMANENT_REDIRECT, {
				Location: `${url.pathname}/${url.search}`,
			})
			.end();

		return;
	}
	response.setHeader(
		"Content-Type",
		TYPES[extname(file)] ?? "text/plain; charset=utf-8",
	);
	if (request.method === "HEAD") response.end();
	else
		readStream(file)
			.on("error", (error) => response.destroy(error))
			.pipe(response);
};

export const startLocalPreview = (
	args,
	{
		root = ROOT,
		files = physicalPreviewFiles,
		openServer = createServer,
		readStream = createReadStream,
		writeLine = writeOutputLine,
		writeProblem = writeProblemLine,
		setExit = (code) => {
			process.exitCode = code;
		},
	} = {},
) => {
	try {
		const { values } = parseArgs({
			args,
			options: { port: { type: "string", default: "8080" } },
		});
		const port = Number(values.port);
		if (!DECIMAL_PORT.test(values.port) || port < 0 || port > MAX_TCP_PORT)
			throw new Error(`Give a port between 0 and ${MAX_TCP_PORT}`);
		const dist = files.realPath(
			join(root, REPOSITORY_LAYOUT.distributionFolder),
		);
		resolvePreviewFile(dist, SHARED_PATHS.homeAddressSuffix, files);
		const server = openServer((request, response) =>
			writePreviewResponse(request, response, { dist, files, readStream }),
		);
		server.on("error", (error) => {
			writeProblem(
				"serve: " +
					(error.code === "EADDRINUSE"
						? `Port ${port} is in use. Choose another with --port=<port>`
						: error.message),
			);
			setExit(1);
		});
		server.listen(port, HOST, () =>
			writeLine(`serve: http://${HOST}:${server.address().port}/`),
		);
		return 0;
	} catch (error) {
		writeProblem(
			"serve: " +
				(error.code === "ENOENT"
					? `Run npm run build to create ${REPOSITORY_LAYOUT.assembledLanding}`
					: error.message),
		);
		return 1;
	}
};

if (import.meta.main) {
	const status = startLocalPreview(process.argv.slice(2));
	if (status) process.exitCode = status;
}
