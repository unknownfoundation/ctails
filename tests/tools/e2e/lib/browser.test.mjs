// Browser executable selection uses only the configured executable and the command search path.
import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { delimiter, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { describe, it } from "node:test";
import * as launcher from "../../../e2e/lib/browser.mjs";

describe("the Chromium launcher", () => {
	it("takes CHROME before searching the command path", (t) => {
		const folder = buildTestScratch("browser-path-");
		t.after(() => rmSync(folder, { recursive: true }));
		const executable = join(folder, "chosen browser");
		writeFileSync(executable, "", { mode: 0o700 });
		assert.equal(
			launcher.browserExecutable({ CHROME: executable }),
			executable,
		);
	});

	it("skips directories and non-executable files on the command path", (t) => {
		const folder = buildTestScratch("browser-path-");
		t.after(() => rmSync(folder, { recursive: true }));
		const later = join(folder, "later");
		mkdirSync(later);
		mkdirSync(join(folder, "google-chrome"));
		writeFileSync(join(folder, "chromium"), "");
		const executable = join(later, "chromium");
		writeFileSync(executable, "", { mode: 0o700 });
		assert.equal(
			launcher.browserExecutable({ PATH: [folder, later].join(delimiter) }),
			executable,
		);
	});

	it("names the prerequisite when no executable can be found", () => {
		assert.throws(() => launcher.browserExecutable({}), /set CHROME.*PATH/);
	});

	it("allows the runner to exit when a Chromium descendant still holds its diagnostic pipe", (t) => {
		const folder = buildTestScratch("browser-diagnostic-pipe-");
		const executable = join(folder, "chrome.cjs");
		const descendant = join(folder, "descendant.pid");
		const port = 9739;
		const endpoint = "ws://127.0.0.1:" + port + "/devtools/browser/fixture";
		t.after(() => {
			if (existsSync(descendant)) {
				const pid = Number(readFileSync(descendant, "utf8"));
				try {
					process.kill(pid, "SIGKILL");
				} catch (error) {
					if (error.code !== "ESRCH") throw error;
				}
			}
			rmSync(folder, { recursive: true });
		});
		writeFileSync(
			executable,
			`#!${process.execPath}
      const { spawn } = require('node:child_process');
      const { writeFileSync } = require('node:fs');
      const descendant = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'],
        { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
      writeFileSync(${JSON.stringify(descendant)}, String(descendant.pid));
      descendant.unref();
      console.error('DevTools listening on ' + ${JSON.stringify(endpoint)});
      setInterval(() => {}, 1000);
    `,
			{ mode: 0o700 },
		);
		const module = new URL("../../../e2e/lib/browser.mjs", import.meta.url)
			.href;
		const run = spawnSync(
			process.execPath,
			[
				"--input-type=module",
				"-e",
				`
      import assert from 'node:assert/strict';
      import { browser } from ${JSON.stringify(module)};
      await assert.rejects(browser(${port}, { env: { CHROME: ${JSON.stringify(executable)} },
        readTargets: async () => ({ endpoint: ${JSON.stringify(endpoint)}, targets: [] }) }), /no page target/);
    `,
			],
			{ encoding: "utf8", timeout: 5000 },
		);
		assert.ok(existsSync(descendant), "the diagnostic pipe was inherited");
		assert.ifError(run.error);
		assert.equal(run.status, 0, run.stderr);
	});

	it("C07 N056 refuses a foreign tab and releases each failed launch before port reuse", async (t) => {
		const folder = buildTestScratch("browser-startup-");
		const executable = join(folder, "chrome.cjs");
		const launches = join(folder, "launches.jsonl");
		const port = 9739;
		const readLaunches = () =>
			existsSync(launches)
				? readFileSync(launches, "utf8")
						.trim()
						.split("\n")
						.map((line) => JSON.parse(line))
				: [];
		async function afterLaunch(count, targets) {
			const deadline = performance.now() + 3000;
			while (readLaunches().length < count && performance.now() < deadline)
				await delay(20);
			assert.equal(
				readLaunches().length,
				count,
				"browser child recorded its launch",
			);
			return { endpoint: readLaunches().at(-1).endpoint, targets };
		}
		t.after(() => {
			for (const { pid, profile } of readLaunches()) {
				try {
					process.kill(pid, "SIGKILL");
				} catch (error) {
					if (error.code !== "ESRCH") throw error;
				}
				rmSync(profile, { recursive: true, force: true });
				rmSync(profile + ".signal", { force: true });
			}
			rmSync(folder, { recursive: true });
		});
		writeFileSync(
			executable,
			`#!${process.execPath}
      const { appendFileSync, existsSync } = require('node:fs');
      const profile = process.argv.find(arg => arg.startsWith('--user-data-dir=')).split('=')[1];
      const port = process.argv.find(arg => arg.startsWith('--remote-debugging-port=')).split('=')[1];
      const endpoint = 'ws://127.0.0.1:' + port + '/devtools/browser/' + process.pid;
      const launches = ${JSON.stringify(launches)};
      if (existsSync(launches)) process.on('SIGTERM', () => {
        appendFileSync(profile + '.signal', 'TERM');
        process.exit(0);
      });
      else process.on('SIGTERM', () => {});
      appendFileSync(launches, JSON.stringify({ pid: process.pid, profile, port, endpoint }) + '\\n');
      console.error('DevTools listening on ' + endpoint);
      setInterval(() => {}, 1000);
    `,
			{ mode: 0o700 },
		);
		let socketCloses = 0;
		class BrowserSocket extends EventTarget {
			readyState = WebSocket.CONNECTING;
			constructor() {
				super();
				setImmediate(() => {
					this.readyState = WebSocket.OPEN;
					this.dispatchEvent(new Event("open"));
				});
			}
			send(message) {
				const { id } = JSON.parse(message);
				this.dispatchEvent(
					new MessageEvent("message", {
						data: JSON.stringify({ id, result: {} }),
					}),
				);
			}
			close() {
				socketCloses++;
				this.dispatchEvent(new Event("close"));
			}
		}
		const handlers = ["exit", "SIGINT", "SIGTERM", "SIGHUP"].map((signal) =>
			process.listenerCount(signal),
		);
		const options = {
			env: { CHROME: executable },
			socketFor: () => new BrowserSocket(),
		};
		await assert.rejects(
			launcher.browser(port, {
				...options,
				readTargets: () =>
					afterLaunch(1, [
						{
							type: "worker",
							webSocketDebuggerUrl: "ws://127.0.0.1:9739/worker",
						},
					]),
			}),
			/no page target on port 9739/,
		);
		const [failed] = readLaunches();
		assert.equal(failed.port, "9739");
		assert.throws(() => process.kill(failed.pid, 0), { code: "ESRCH" });
		assert.equal(existsSync(failed.profile), false);
		assert.deepEqual(
			["exit", "SIGINT", "SIGTERM", "SIGHUP"].map((signal) =>
				process.listenerCount(signal),
			),
			handlers,
		);
		const foreign = {
			type: "page",
			url: "about:blank#previous-launch",
			webSocketDebuggerUrl: "ws://127.0.0.1:9739/foreign",
		};
		await assert.rejects(
			launcher.browser(port, {
				...options,
				readTargets: async () => ({
					...(await afterLaunch(2, [foreign])),
					endpoint: failed.endpoint,
				}),
			}),
			/port 9739.*another browser/,
		);
		const [, refused] = readLaunches();
		assert.equal(existsSync(refused.profile), false);
		assert.equal(socketCloses, 0);
		const retry = await launcher.browser(port, {
			...options,
			readTargets: () =>
				afterLaunch(3, [
					{ type: "page", webSocketDebuggerUrl: "ws://127.0.0.1:9739/fake" },
				]),
		});
		try {
			const [, , active] = readLaunches();
			assert.equal(active.port, failed.port);
			assert.notEqual(active.pid, failed.pid);
			assert.notEqual(active.profile, failed.profile);
			assert.equal(existsSync(active.profile), true);
		} finally {
			await Promise.all([retry.close(), retry.close()]);
		}
		const [, , active] = readLaunches();
		assert.throws(() => process.kill(active.pid, 0), { code: "ESRCH" });
		assert.equal(existsSync(active.profile), false);
		const signal = active.profile + ".signal";
		assert.equal(
			existsSync(signal),
			true,
			"retry child received graceful termination",
		);
		assert.equal(readFileSync(signal, "utf8"), "TERM");
		assert.equal(socketCloses, 1);
		assert.deepEqual(
			["exit", "SIGINT", "SIGTERM", "SIGHUP"].map((signal) =>
				process.listenerCount(signal),
			),
			handlers,
		);
	});
});
