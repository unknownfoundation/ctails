// Read startup and play in one real tab, with fresh storage for each visit.
import { dispatchMousePress } from "../dispatch-mouse-press.mjs";
import assert from "node:assert/strict";
import { sleep } from "../browser-session.mjs";

const prepareOpen = ({ tab, waitFor, evaluate, read, stepState }) => {
	const open = async (url, storage = {}) => {
		stepState.address = url;
		// A fresh document is required even when only the fragment changes.
		await tab.send("Page.navigate", { url: "about:blank" });
		await waitFor(
			() => evaluate("location.href === 'about:blank'", { navigating: true }),
			"The tab did not clear its last document",
			{ checkErrors: false },
		);
		tab.clearErrors();
		const { identifier, message } =
			storage === null
				? {}
				: await tab.send("Page.addScriptToEvaluateOnNewDocument", {
						// Chromium can carry a bulk clear from a file preload into the next document.
						source: `for (const key of Object.keys(localStorage)) localStorage.removeItem(key);
        for (const [key, value] of Object.entries(${JSON.stringify(storage)}))
          localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));`,
					});
		if (storage !== null)
			assert.ok(
				identifier,
				message ?? "The browser did not install the storage setup",
			);
		try {
			const target = await tab.send("Page.navigate", { url });
			assert.ok(
				target.loaderId && !target.errorText,
				target.errorText ?? target.message ?? "No document loaded",
			);
			const loaded =
				"location.pathname === " +
				JSON.stringify(new URL(url).pathname) +
				" && document.readyState === 'complete'";
			await waitFor(
				() => evaluate(loaded, { navigating: true }),
				"The document did not finish loading",
			);
		} finally {
			if (identifier) {
				const removed = await tab.send(
					"Page.removeScriptToEvaluateOnNewDocument",
					{ identifier },
				);
				assert.equal(removed.message, undefined, removed.message);
			}
		}
	};

	const reload = async () => {
		const { url, started } = await read(() => ({
			url: location.href,
			started: performance.timeOrigin,
		}));
		const reply = await tab.send("Page.reload");
		assert.equal(reply.message, undefined, reply.message);
		const loaded = `location.href === ${JSON.stringify(url)} && performance.timeOrigin !== ${JSON.stringify(started)} && document.readyState === 'complete'`;
		await waitFor(
			() => evaluate(loaded, { navigating: true }),
			`The reload did not finish: ${url}`,
		);
		stepState.address = url;
	};

	const setViewport = async (view) => {
		await setAddressViewport(tab, view);
		stepState.viewport = view;
	};
	return { open, reload, setViewport };
};

const preparePointer = ({ read, tab }) => {
	const pointer = async (selector, { touch = false } = {}) => {
		const point = await read((targetSelector) => {
			const element = document.querySelector(targetSelector);
			if (!element) return null;
			const { left, top, width, height } = element.getBoundingClientRect();
			const x = left + width / 2,
				y = top + height / 2;
			return element.contains(document.elementFromPoint(x, y))
				? { x, y }
				: null;
		}, selector);
		assert.ok(point, `No pointer target for ${selector}`);
		if (touch) {
			for (const [type, touchPoints] of [
				["touchStart", [point]],
				["touchEnd", []],
			]) {
				const reply = await tab.send("Input.dispatchTouchEvent", {
					type,
					touchPoints,
				});
				assert.equal(reply.message, undefined);
			}
			return;
		}
		await dispatchMousePress(tab, point);
	};

	const setScripts = async (enabled) => {
		const reply = await tab.send("Emulation.setScriptExecutionDisabled", {
			value: !enabled,
		});
		assert.equal(reply.message, undefined);
	};
	return { pointer, setScripts };
};

const CANNOT_FIND_DEFAULT_CONTEXT_PATTERN =
	/Cannot find (?:default )?context|Execution context was destroyed|Inspected target navigated or closed/;

const WAIT = 5000;

const POLL = 25;

export const setAddressViewport = async (tab, { width, height, mobile }) => {
	for (const [method, params] of [
		[
			"Emulation.setDeviceMetricsOverride",
			{ width, height, deviceScaleFactor: 1, mobile },
		],
		["Emulation.setTouchEmulationEnabled", { enabled: mobile }],
	]) {
		const result = await tab.send(method, params);
		if (result.message) throw new Error(`${method}: ${result.message}`);
	}
};

export const addressPage = (tab) => {
	let viewport, observedViewport;
	const evaluate = async (expression, { navigating = false } = {}) => {
		observedViewport = viewport;
		const response = await tab.send("Runtime.evaluate", {
			expression,
			returnByValue: true,
			awaitPromise: true,
		});
		if (response.exceptionDetails) {
			const { exception, text } = response.exceptionDetails;
			throw new Error(exception?.description ?? text);
		}
		if (!response.result) {
			if (
				navigating &&
				CANNOT_FIND_DEFAULT_CONTEXT_PATTERN.test(response.message)
			)
				return false;
			throw new Error(
				response.message ?? "The browser returned no evaluation result",
			);
		}
		return response.result.value;
	};

	const read = (operation, ...args) => {
		const source = args
			.map((arg) =>
				typeof arg === "function" ? `(${arg})` : JSON.stringify(arg),
			)
			.join(",");
		return evaluate(`(${operation})(${source})`);
	};

	const clean = () => {
		const errors = tab.errors();
		if (errors.length) throw new Error(errors.join("\n"));
	};

	const waitFor = async (
		condition,
		description,
		{ checkErrors = true } = {},
	) => {
		const end = performance.now() + WAIT;
		do {
			const result = await condition();
			if (checkErrors) clean();
			if (result) return result;
			await sleep(POLL);
		} while (performance.now() < end);
		throw new Error(description);
	};

	const until = (operation, description, ...args) => {
		return waitFor(() => read(operation, ...args), description);
	};

	const untilNavigation = (expression, description) => {
		return waitFor(
			() => evaluate(expression, { navigating: true }),
			description,
		);
	};

	const expectConsoleError = async (message, name = "Error") => {
		const errors = await waitFor(
			() => {
				const reported = tab.errors();
				return reported.length ? reported : null;
			},
			`The expected console error did not occur: ${message}`,
			{ checkErrors: false },
		);
		assert.equal(errors.length, 1, errors.join("\n"));
		assert.ok(
			errors[0].startsWith(`console.error: ${name}: ${message}`),
			errors[0],
		);
		tab.clearErrors();
	};

	let address;
	const { open, reload, setViewport } = prepareOpen({
		tab,
		waitFor,
		evaluate,
		read,
		stepState: Object.defineProperties(
			{},
			{
				address: {
					get: () => {
						return address;
					},
					set: (value) => {
						address = value;
					},
					enumerable: true,
					configurable: true,
				},
				viewport: {
					get: () => {
						return viewport;
					},
					set: (value) => {
						viewport = value;
					},
					enumerable: true,
					configurable: true,
				},
			},
		),
	});

	const { pointer, setScripts } = preparePointer({ read, tab });

	return Object.defineProperties(
		{
			open,
			reload,
			read,
			until,
			untilNavigation,
			clean,
			expectConsoleError,
			setViewport,
			pointer,
			setScripts,
			key: (key) => tab.key(key),
		},
		{
			address: { get: () => address, enumerable: true, configurable: true },
			// Play cases can restore the phone in finally before their failed observation is reported.
			observedViewport: {
				get: () => observedViewport ?? viewport,
				enumerable: true,
				configurable: true,
			},
		},
	);
};
