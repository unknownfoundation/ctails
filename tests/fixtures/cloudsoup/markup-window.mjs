import {
	listMarkupNodes,
	parseHtml,
	readAncestors,
} from "../../../src/shared/build/html.mjs";
import { buildSoundContext } from "../shared/sound-context.mjs";
import { matchesElement } from "../../support/cloudsoup/match-browser-element.mjs";

const prepareNodeListMarkupNodesDocumentEnableNode = ({
	document,
	enable,
	location,
	navigationType,
	isNarrow,
	pending,
	events,
	searchIndex,
}) => {
	for (const node of [...listMarkupNodes(document)]) enable(node);
	Object.assign(document, {
		fonts: { ready: Promise.resolve() },
		documentElement: document.querySelector("html"),
		body: document.querySelector("body"),
		getElementById: (id) =>
			[...listMarkupNodes(document)].find((node) => node.id === id) ?? null,
		createElement: (name) =>
			enable({
				type: "element",
				name,
				attributes: {},
				children: [],
				parent: null,
			}),
		click: (target) => {
			const event = {
				target,
				button: 0,
				defaultPrevented: false,
				preventDefault() {
					this.defaultPrevented = true;
				},
			};
			for (const listener of documentListeners.get("click") ?? [])
				listener(event);
			return !event.defaultPrevented;
		},
	});
	const documentListeners = new Map();
	document.addEventListener = (type, listener) =>
		documentListeners.set(type, [
			...(documentListeners.get(type) ?? []),
			listener,
		]);
	document.emit = (type, event) => {
		for (const listener of documentListeners.get(type) ?? []) listener(event);
	};
	const noticeOwners = new Set();
	const window = {
		document,
		location,
		console,
		AudioContext: buildSoundContext(),
		URLSearchParams,
		AbortController,
		Node: { DOCUMENT_POSITION_PRECEDING: 2 },
		getSelection: () => ({ toString: () => "" }),
		ResizeObserver: class {
			observe = () => undefined;
		},
		MutationObserver: class {
			observe = () => undefined;
		},
		Element: {
			[Symbol.hasInstance]: (node) => node?.type === "element",
		},
		history: {
			replaceState(_data, _unused, address) {
				location.href = new URL(address, location).href;
			},
			pushState(_data, _unused, address) {
				location.href = new URL(address, location).href;
			},
		},
		innerHeight: 800,
		scrollY: 0,
		scrolls: [],
		scrollTo(...position) {
			this.scrolls.push(position);
		},
		performance: { getEntriesByType: () => [{ type: navigationType }] },
		getComputedStyle: () => ({
			fontSize: "16px",
			getPropertyValue: () => "0px",
		}),
		matchMedia: (_query) => ({
			matches: isNarrow,
			addEventListener: () => undefined,
		}),
		requestAnimationFrame: (callback) => pending.push(callback()),
		setTimeout: () => undefined,
		addEventListener: (type, callback) =>
			events.set(type, [...(events.get(type) ?? []), callback]),
		notices: {
			show: ({ owner }) => noticeOwners.add(owner),
			withdraw: (owner) => noticeOwners.delete(owner),
			hasNoticeFrom: (owner) => noticeOwners.has(owner),
			controls: () => [],
		},
		CTales: {
			parts: {
				start: () => ({
					retry: async () => ({ state: "ready", content: searchIndex }),
				}),
			},
		},
	};
	window.window = window;
	return { window };
};

const WHITESPACE_PATTERN = /\s+/;

const matches = (node, selector) => {
	if (selector === "dialog:modal")
		return node.name === "dialog" && node.hasAttribute("open");
	return selector.split(",").some((alternative) => {
		const [last, ...parents] = alternative
			.trim()
			.split(WHITESPACE_PATTERN)
			.reverse();
		if (!matchesElement(node, last)) return false;
		if (!parents.length) return true;
		const [parent, ancestor] = parents;
		return parent === ">"
			? matches(node.parent, ancestor)
			: [...readAncestors(node.parent)].some((targetNode) =>
					matchesElement(targetNode, parent),
				);
	});
};

const nodeText = (node) =>
	node.type === "text" ? node.text : node.childNodes.map(nodeText).join("");

// `navigationType` is how the browser reached the page: a page opened anew is 'navigate', one the reader comes back to
// is 'back_forward'
const defineMarkupNodeProperties = ({
	node,
	attributes,
	classes,
	location,
	enable,
}) => {
	Object.defineProperties(node, {
		id: {
			get: () => attributes.id ?? "",
			set: (id) => {
				attributes.id = id;
			},
		},
		open: { get: () => Object.hasOwn(attributes, "open") },
		className: {
			set: (value) => {
				classes.clear();
				for (const name of value.split(" ")) {
					classes.add(name);
				}
			},
		},
		hash: { get: () => new URL(attributes.href, location).hash },
		parentNode: { get: () => node.parent },
		parentElement: {
			get: () => (node.parent?.name === "#document" ? null : node.parent),
		},
		children: {
			get: () => node.childNodes.filter((child) => child.type === "element"),
		},
		firstChild: { get: () => node.childNodes[0] ?? null },
		lastChild: { get: () => node.childNodes.at(-1) ?? null },
		tagName: { get: () => node.name },
		textContent: {
			get: () => nodeText(node),
			set: (text) => {
				node.childNodes = [{ type: "text", text, parent: node }];
			},
		},
		innerHTML: {
			set: (value) => {
				node.content = parseHtml(value);
				for (const child of [...listMarkupNodes(node.content)]) enable(child);
			},
		},
		form: { get: () => node.closest("form") },
	});
};

export const markupWindow = ({
	html,
	state,
	isNarrow,
	navigationType,
	searchIndex,
}) => {
	const document = parseHtml(html);
	const pending = [];
	const location = new URL(`https://example.test/${state}`);
	const events = new Map();
	const rect = { top: 0, bottom: 0 };
	const enable = (node) => {
		if (node.type !== "element") return node;
		const { attributes } = node;
		node.childNodes = node.children;
		const classes = new Set(attributes.class?.split(WHITESPACE_PATTERN) ?? []);
		const listeners = new Map();
		const insert = (child, before = null) => {
			child.remove();
			const index =
				before === null
					? node.childNodes.length
					: node.childNodes.indexOf(before);
			node.childNodes.splice(index, 0, child);
			child.parent = node;
		};
		defineMarkupNodeProperties({ node, attributes, classes, location, enable });
		Object.assign(node, {
			ownerDocument: document,
			hidden: Object.hasOwn(attributes, "hidden"),
			value: attributes.value ?? "",
			dataset: Object.fromEntries(
				Object.entries(attributes)
					.filter(([name]) => name.startsWith("data-"))
					.map(([name, value]) => [
						name
							.slice(5)
							.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()),
						value,
					]),
			),
			classList: {
				add: (name) => classes.add(name),
				remove: (name) => classes.delete(name),
				contains: (name) => classes.has(name),
				toggle(name, on = !classes.has(name)) {
					if (on) classes.add(name);
					else classes.delete(name);
				},
			},
			style: { setProperty: () => undefined, removeProperty: () => undefined },
			contains: (other) => [...readAncestors(other)].includes(node),
			appendChild: insert,
			insertBefore: insert,
			prepend: (child) => insert(child, node.firstChild),
			append: (...children) => {
				for (const child of children) {
					insert(child);
				}
			},
			replaceChildren: () => {
				node.childNodes.length = 0;
			},
			remove() {
				if (node.parent)
					node.parent.childNodes.splice(
						node.parent.childNodes.indexOf(node),
						1,
					);
				node.parent = null;
			},
			getAttribute: (name) => attributes[name] ?? null,
			setAttribute: (name, value) => {
				attributes[name] = String(value);
			},
			removeAttribute: (name) => {
				delete attributes[name];
			},
			hasAttribute: (name) => Object.hasOwn(attributes, name),
			toggleAttribute: (name, force = !Object.hasOwn(attributes, name)) => {
				if (force) attributes[name] = "";
				else delete attributes[name];
				return force;
			},
			showModal() {
				attributes.open = "";
			},
			close() {
				Reflect.deleteProperty(attributes, "open");
				for (const listener of listeners.get("close") ?? [])
					pending.push(Promise.resolve().then(listener));
			},
			getBoundingClientRect: () => rect,
			scrollIntoView: () => undefined,
			querySelector: (selector) => node.querySelectorAll(selector)[0] ?? null,
			querySelectorAll: (selector) =>
				[...listMarkupNodes(node)]
					.slice(1)
					.filter((child) => matches(child, selector)),
			closest: (selector) =>
				[...readAncestors(node)].find((child) => matches(child, selector)) ??
				null,
			matches: (selector) => matches(node, selector),
			addEventListener(type, listener) {
				listeners.set(type, [...(listeners.get(type) ?? []), listener]);
			},
			removeEventListener(type, listener) {
				listeners.set(
					type,
					(listeners.get(type) ?? []).filter(
						(registered) => registered !== listener,
					),
				);
			},
			emit(type, event = {}) {
				for (const listener of listeners.get(type) ?? []) listener(event);
			},
			click() {
				if (document.click(node) && node.name === "a")
					location.href = new URL(node.getAttribute("href"), location).href;
			},
			focus() {
				document.activeElement = node;
				for (const listener of listeners.get("focus") ?? [])
					pending.push(listener());
			},
		});
		return node;
	};
	const { window } = prepareNodeListMarkupNodesDocumentEnableNode({
		document,
		enable,
		location,
		navigationType,
		isNarrow,
		pending,
		events,
		searchIndex,
	});
	return { window, document, events, pending };
};
