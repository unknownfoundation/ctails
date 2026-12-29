import assert from "node:assert/strict";
import { it } from "node:test";
import { startLocalPreview } from "../../../../serve/local-server/local-server.mjs";

const root = "/preview-root";

const dist = `${root}/dist`;

const landing = `${dist}/index.html`;

const preparePreview = ({
	includeBuild = true,
	actualPort = 4321,
	streamError,
} = {}) => {
	const paths = new Map([
		[landing, "file"],
		[`${dist}/site`, "directory"],
		[`${dist}/site/index.html`, "file"],
		[`${dist}/empty`, "directory"],
		[`${dist}/style.css`, "file"],
		[`${dist}/plain-text.txt`, "file"],
		[`${dist}/alias.css`, "file"],
	]);
	const listeners = new Map();
	const calls = [];
	const streams = [];
	const destroyed = [];
	const statuses = [];
	const lines = [];
	const problems = [];
	const exits = [];
	let handleRequest;
	const effects = {
		root,
		files: {
			realPath: (path) => {
				if (path === dist && !includeBuild)
					throw Object.assign(Error("absent"), { code: "ENOENT" });
				return path === `${dist}/alias.css` ? "/elsewhere/style.css" : path;
			},
			readStatus: (path) => {
				statuses.push(path);
				const kind = paths.get(path.endsWith("/") ? path.slice(0, -1) : path);
				if (!kind) throw Object.assign(Error("absent"), { code: "ENOENT" });
				return {
					isFile: () => kind === "file",
					isDirectory: () => kind === "directory",
				};
			},
		},
		openServer: (handler) => {
			handleRequest = handler;
			return {
				on: (event, listener) => listeners.set(event, listener),
				listen: (port, host, ready) => {
					calls.push({ port, host });
					ready();
				},
				address: () => ({ port: actualPort }),
			};
		},
		readStream: (path) => {
			streams.push(path);
			return {
				on: (event, report) => ({
					pipe: (response) => {
						if (streamError && event === "error") report(streamError);
						else response.end(`body of ${path}`);
					},
				}),
			};
		},
		writeLine: (line) => lines.push(line),
		writeProblem: (line) => problems.push(line),
		setExit: (code) => exits.push(code),
	};
	const request = (method, url) => {
		const result = { status: 200, headers: {}, body: undefined };
		const response = {
			writeHead: (status, headers) => {
				result.status = status;
				if (headers) Object.assign(result.headers, headers);
				return response;
			},
			setHeader: (name, value) => {
				result.headers[name] = value;
			},
			end: (body) => {
				result.body = body;
			},
			destroy: (error) => destroyed.push(error),
		};
		handleRequest({ method, url }, response);
		return result;
	};
	return {
		listeners,
		calls,
		streams,
		destroyed,
		statuses,
		lines,
		problems,
		exits,
		effects,
		request,
	};
};

it("passes the selected port and loopback host to the listener", () => {
	const ready = preparePreview();
	assert.equal(startLocalPreview(["--port=4321"], ready.effects), 0);
	assert.deepEqual(ready.calls, [{ port: 4321, host: "127.0.0.1" }]);
	assert.deepEqual(ready.lines, ["serve: http://127.0.0.1:4321/"]);
	assert.deepEqual(ready.problems, []);
});

it("accepts an assigned ephemeral port and refuses out-of-range values before listening", () => {
	const ready = preparePreview({ actualPort: 49321 });
	for (const port of ["-1", "3.5", "65536", "abc"]) {
		assert.equal(startLocalPreview([`--port=${port}`], ready.effects), 1);
		assert.equal(
			ready.problems.at(-1),
			"serve: Give a port between 0 and 65535",
		);
	}
	assert.deepEqual(ready.calls, []);
	assert.equal(startLocalPreview(["--port=0"], ready.effects), 0);
	assert.deepEqual(ready.calls, [{ port: 0, host: "127.0.0.1" }]);
	assert.deepEqual(ready.lines, ["serve: http://127.0.0.1:49321/"]);
});

it("reports an absent build and a listener failure through the command receipts", () => {
	const absent = preparePreview({ includeBuild: false });
	assert.equal(startLocalPreview([], absent.effects), 1);
	assert.deepEqual(absent.calls, []);
	assert.deepEqual(absent.problems, [
		"serve: Run npm run build to create dist/index.html",
	]);
	const ready = preparePreview();
	assert.equal(startLocalPreview([], ready.effects), 0);
	assert.deepEqual(ready.calls, [{ port: 8080, host: "127.0.0.1" }]);
	ready.listeners.get("error")(Error("already listening"));
	assert.deepEqual(ready.problems, ["serve: already listening"]);
	assert.deepEqual(ready.exits, [1]);
});

it("names a port that is in use and the flag that chooses another", () => {
	const ready = preparePreview();
	assert.equal(startLocalPreview(["--port=4100"], ready.effects), 0);
	ready.listeners.get("error")(
		Object.assign(Error("listen EADDRINUSE"), { code: "EADDRINUSE" }),
	);
	assert.deepEqual(ready.problems, [
		"serve: Port 4100 is in use. Choose another with --port=<port>",
	]);
	assert.deepEqual(ready.exits, [1]);
});

it("redirects directory addresses with their query and returns content types and HEAD receipts", () => {
	const ready = preparePreview();
	assert.equal(startLocalPreview([], ready.effects), 0);
	assert.deepEqual(ready.request("GET", "/site?view=list"), {
		status: 308,
		headers: { Location: "/site/?view=list" },
		body: undefined,
	});
	assert.deepEqual(ready.request("GET", "/site/"), {
		status: 200,
		headers: { "Content-Type": "text/html; charset=utf-8" },
		body: `body of ${dist}/site/index.html`,
	});
	assert.deepEqual(ready.request("HEAD", "/site/"), {
		status: 200,
		headers: { "Content-Type": "text/html; charset=utf-8" },
		body: undefined,
	});
	assert.deepEqual(ready.request("HEAD", "/style.css"), {
		status: 200,
		headers: { "Content-Type": "text/css; charset=utf-8" },
		body: undefined,
	});
	assert.equal(
		ready.request("GET", "/plain-text.txt").headers["Content-Type"],
		"text/plain; charset=utf-8",
	);
	assert.deepEqual(ready.streams, [
		`${dist}/site/index.html`,
		`${dist}/plain-text.txt`,
	]);
});

it("refuses unsupported methods, malformed addresses and missing or external files without streaming", () => {
	const ready = preparePreview();
	assert.equal(startLocalPreview([], ready.effects), 0);
	assert.deepEqual(ready.request("POST", "/"), {
		status: 405,
		headers: { Allow: "GET, HEAD" },
		body: undefined,
	});
	assert.deepEqual(ready.request("GET", "/%zz"), {
		status: 400,
		headers: {},
		body: "Invalid address",
	});
	for (const url of ["/missing.css", "/alias.css", "/empty/"])
		assert.deepEqual(ready.request("GET", url), {
			status: 404,
			headers: {},
			body: "Page not found",
		});
	assert.deepEqual(ready.streams, []);
});

it("rejects an encoded path outside the preview folder before any filesystem lookup", () => {
	const ready = preparePreview();
	assert.equal(startLocalPreview([], ready.effects), 0);
	const held = [...ready.statuses];
	const encoded = `/${["..", "outside.css"].map(encodeURIComponent).join("%2F")}`;
	assert.deepEqual(ready.request("GET", encoded), {
		status: 404,
		headers: {},
		body: "Page not found",
	});
	assert.deepEqual(ready.statuses, held);
	assert.deepEqual(ready.streams, []);
});

it("destroys the response with the file stream error", () => {
	const error = new Error("read stopped");
	const ready = preparePreview({ streamError: error });
	assert.equal(startLocalPreview([], ready.effects), 0);
	const response = ready.request("GET", "/style.css");
	assert.deepEqual(ready.destroyed, [error]);
	assert.equal(response.body, undefined);
	assert.deepEqual(ready.streams, [`${dist}/style.css`]);
});
