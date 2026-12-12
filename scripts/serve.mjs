// Preview the assembled site over loopback so root-relative routes behave as they do on the host.
//   node scripts/serve.mjs [--port=<port>]
import { createReadStream, realpathSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, isAbsolute, join, relative, sep } from "node:path";
import { parseArgs } from "node:util";
import { ROOT } from "./build/places.mjs";

const HOST = "127.0.0.1";
const LAST_PORT = 65535;
const PERMANENT_REDIRECT = 308;
const BAD_REQUEST = 400;
const NOT_FOUND = 404;
const METHOD_NOT_ALLOWED = 405;
const TYPES = {
	".html": "text/html; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".svg": "image/svg+xml",
	".woff2": "font/woff2",
};

function inside(dist, file) {
	const within = relative(dist, file);
	return (
		!isAbsolute(within) && within !== ".." && !within.startsWith(".." + sep)
	);
}

function fileOf(dist, path) {
	let file = join(dist, path);
	if (!inside(dist, file)) throw new Error("Outside the preview folder");
	if (statSync(file).isDirectory()) file = join(file, "index.html");
	const target = realpathSync(file);
	if (!inside(dist, target) || !statSync(target).isFile()) {
		throw new Error("Outside the preview folder");
	}
	return target;
}

function respond(dist, request, response) {
	if (request.method !== "GET" && request.method !== "HEAD") {
		response.writeHead(METHOD_NOT_ALLOWED, { Allow: "GET, HEAD" }).end();
		return;
	}
	let pathname;
	try {
		pathname = decodeURIComponent(
			new URL(request.url, "http://" + HOST).pathname,
		);
	} catch {
		response.writeHead(BAD_REQUEST).end("Invalid address");
		return;
	}

	let file;
	try {
		file = fileOf(dist, pathname);
	} catch {
		response.writeHead(NOT_FOUND).end("Page not found");
		return;
	}

	if (
		!pathname.endsWith("/") &&
		!extname(pathname) &&
		file.endsWith(sep + "index.html")
	) {
		const url = new URL(request.url, "http://" + HOST);
		response
			.writeHead(PERMANENT_REDIRECT, {
				Location: url.pathname + "/" + url.search,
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
		createReadStream(file)
			.on("error", (error) => response.destroy(error))
			.pipe(response);
}

try {
	const { values } = parseArgs({
		options: { port: { type: "string", default: "8080" } },
	});
	const port = Number(values.port);
	if (!/^\d+$/.test(values.port) || port < 0 || port > LAST_PORT)
		throw new Error(`Give a port between 0 and ${LAST_PORT}`);
	const dist = realpathSync(join(ROOT, "dist"));
	fileOf(dist, "/index.html");
	const server = createServer((request, response) =>
		respond(dist, request, response),
	);
	server.on("error", (error) => {
		console.error("serve: " + error.message);
		process.exitCode = 1;
	});
	server.listen(port, HOST, () =>
		console.log("serve: http://" + HOST + ":" + server.address().port + "/"),
	);
} catch (error) {
	console.error(
		"serve: " +
			(error.code === "ENOENT"
				? "Run npm run build to create dist/index.html"
				: error.message),
	);
	process.exitCode = 1;
}
