// A markup-backed document for the site bundles. Layout, focus painting and default navigation need a browser.
import { parseHtml, listMarkupNodes } from "../../../src/shared/build/html.mjs";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";

const WHITESPACE_PATTERN = /\s+/;

const COMPOUND =
	/^(?:(:checked)|([\w-]+)|([.#])([\w-]+)|\[([\w-]+)(?:=["']?([^\]"']+)["']?)?\]|:(not|has)\(([^)]+)\))/;
const VOID = new Set([
	"area",
	"base",
	"br",
	"col",
	"embed",
	"hr",
	"img",
	"input",
	"link",
	"meta",
	"param",
	"source",
	"track",
	"wbr",
]);
const dataAttribute = (key) =>
	`data-${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
const elementChildren = (node) =>
	node.children.filter((child) => child.type === "element");

const matchesCompoundToken = (element, token) => {
	const [
		_part,
		checked,
		tag,
		prefix,
		name,
		attribute,
		value,
		relation,
		argument,
	] = token;
	if (checked && !element.checked) return false;
	if (tag && element.localName !== tag) return false;
	if (prefix === "#" && element.id !== name) return false;
	if (prefix === "." && !element.classList.contains(name)) return false;
	if (
		attribute &&
		(!element.hasAttribute(attribute) ||
			(value !== undefined && element.getAttribute(attribute) !== value))
	)
		return false;
	if (relation === "not" && matchesCompound(element, argument)) return false;
	if (relation === "has" && !element.querySelector(argument)) return false;
	return true;
};

const matchesCompound = (element, selector) => {
	let rest = selector;
	while (rest) {
		const token = COMPOUND.exec(rest);
		if (!token)
			throw new Error(`Unsupported built-page test selector ${selector}`);
		if (!matchesCompoundToken(element, token)) return false;
		const [part] = token;
		rest = rest.slice(part.length);
	}
	return true;
};

const matchesPath = (element, path) => {
	const tokens = path
		.trim()
		.replace(/\s*>\s*/g, " > ")
		.split(WHITESPACE_PATTERN);
	const matchesAt = (candidate, index) => {
		if (!(candidate && matchesCompound(candidate, tokens[index]))) return false;
		if (index === 0) return true;
		if (tokens[index - 1] === ">")
			return matchesAt(candidate.parentElement, index - 2);
		for (
			let parent = candidate.parentElement;
			parent;
			parent = parent.parentElement
		) {
			if (matchesAt(parent, index - 1)) return true;
		}
		return false;
	};
	return matchesAt(element, tokens.length - 1);
};

const serialize = (node) => {
	if (node.type === "text") return formatHtmlText(node.text);
	const attrs = Object.entries(node.attributes)
		.map(([key, value]) => ` ${key}="${formatHtmlText(value)}"`)
		.join("");
	return (
		"<" +
		node.name +
		attrs +
		">" +
		(VOID.has(node.name)
			? ""
			: `${node.children.map(serialize).join("")}</${node.name}>`)
	);
};

class BuiltElement {
	constructor(node) {
		this.node = node;
		this.listeners = new Map();
		this.style = { setProperty: () => undefined };
		this.dataset = new Proxy(
			{},
			{
				get: (_, key) => this.getAttribute(dataAttribute(key)) ?? undefined,
				has: (_, key) => this.hasAttribute(dataAttribute(key)),
				set: (_, key, value) => {
					this.setAttribute(dataAttribute(key), value);
					return true;
				},
				deleteProperty: (_, key) => {
					this.removeAttribute(dataAttribute(key));
					return true;
				},
			},
		);
		this.classList = {
			contains: (name) =>
				this.className.split(WHITESPACE_PATTERN).includes(name),
			add: (...names) => {
				this.className = [
					...new Set([
						...this.className.split(WHITESPACE_PATTERN).filter(Boolean),
						...names,
					]),
				].join(" ");
			},
			remove: (...names) => {
				this.className = this.className
					.split(WHITESPACE_PATTERN)
					.filter((name) => !names.includes(name))
					.join(" ");
			},
			toggle: (name, force = !this.classList.contains(name)) => {
				this.classList[force ? "add" : "remove"](name);
				return force;
			},
		};
	}
	get localName() {
		return this.node.name;
	}
	get tagName() {
		return this.localName.toUpperCase();
	}
	get firstElementChild() {
		return this.children[0] ?? null;
	}
	get id() {
		return this.getAttribute("id") ?? "";
	}
	set id(value) {
		this.setAttribute("id", value);
	}
	get className() {
		return this.getAttribute("class") ?? "";
	}
	set className(value) {
		this.setAttribute("class", value);
	}
	get hidden() {
		return this.hasAttribute("hidden");
	}
	set hidden(value) {
		this.toggleAttribute("hidden", value);
	}
	get inert() {
		return this.hasAttribute("inert");
	}
	set inert(value) {
		this.toggleAttribute("inert", value);
	}
	get disabled() {
		return this.hasAttribute("disabled");
	}
	set disabled(value) {
		this.toggleAttribute("disabled", value);
	}
	get checked() {
		return this.hasAttribute("checked");
	}
	set checked(value) {
		this.toggleAttribute("checked", value);
	}
	get open() {
		return this.hasAttribute("open");
	}
	set open(value) {
		this.toggleAttribute("open", value);
	}
	get value() {
		return this.controlValue ?? this.getAttribute("value") ?? "";
	}
	set value(value) {
		this.controlValue = String(value);
	}
	get src() {
		return this.getAttribute("src") ?? "";
	}
	set src(value) {
		this.setAttribute("src", value);
	}
	get textContent() {
		return [...listMarkupNodes(this.node)]
			.filter((node) => node.type === "text")
			.map((node) => node.text)
			.join("");
	}
	set textContent(value) {
		this.node.children = [
			{ type: "text", text: String(value), parent: this.node },
		];
	}
	get innerHTML() {
		return this.node.children.map(serialize).join("");
	}
	set innerHTML(markup) {
		this.node.children = parseHtml(markup).children;
		for (const child of this.node.children) child.parent = this.node;
	}
	get outerHTML() {
		return serialize(this.node);
	}
	set outerHTML(markup) {
		const parent = this.node.parent;
		const replacements = parseHtml(markup).children;
		for (const replacement of replacements) replacement.parent = parent;
		parent.children.splice(
			parent.children.indexOf(this.node),
			1,
			...replacements,
		);
		this.node.parent = null;
	}
	hasAttribute(name) {
		return Object.hasOwn(this.node.attributes, name);
	}
	getAttribute(name) {
		return this.node.attributes[name] ?? null;
	}
	setAttribute(name, value) {
		this.node.attributes[name] = String(value);
	}
	removeAttribute(name) {
		delete this.node.attributes[name];
	}
	toggleAttribute(name, force = !this.hasAttribute(name)) {
		if (force) {
			if (!this.hasAttribute(name)) this.setAttribute(name, "");
		} else this.removeAttribute(name);
	}
	matches(selector) {
		return selector.split(",").some((path) => matchesPath(this, path));
	}
	closest(selector) {
		for (let element = this; element; element = element.parentElement)
			if (element.matches(selector)) return element;
		return null;
	}
	querySelector(selector) {
		return this.querySelectorAll(selector)[0] ?? null;
	}
	hasChildNodes() {
		return Boolean(this.node.children.length);
	}
	contains(element) {
		return [...listMarkupNodes(this.node)].includes(element.node);
	}
	remove() {
		if (this.node.parent)
			this.node.parent.children = this.node.parent.children.filter(
				(child) => child !== this.node,
			);
		this.node.parent = null;
	}
	appendChild(element) {
		this.append(element);
		return element;
	}
	append(...elements) {
		for (const element of elements) {
			if (typeof element === "string") {
				this.node.children.push({
					type: "text",
					text: element,
					parent: this.node,
				});
				continue;
			}
			element.remove();
			element.node.parent = this.node;
			this.node.children.push(element.node);
		}
	}
	after(element) {
		this.parentElement.insertBefore(element, this.nextElementSibling);
	}
	get nextElementSibling() {
		const siblings = this.parentElement?.children ?? [];
		return siblings[siblings.indexOf(this) + 1] ?? null;
	}
	get previousElementSibling() {
		const siblings = this.parentElement?.children ?? [];
		return siblings[siblings.indexOf(this) - 1] ?? null;
	}
	before(...elements) {
		for (const element of elements)
			this.parentElement.insertBefore(element, this);
	}
	prepend(...elements) {
		const first = this.childNodes[0] ?? null;
		for (const element of elements) this.insertBefore(element, first);
	}
	replaceChildren(...elements) {
		this.node.children = [];
		this.append(...elements);
	}
	insertBefore(element, next) {
		if (typeof element === "string") {
			const node = { type: "text", text: element, parent: this.node };
			this.node.children.splice(
				next
					? this.node.children.indexOf(next.node)
					: this.node.children.length,
				0,
				node,
			);
			return;
		}
		element.remove();
		element.node.parent = this.node;
		this.node.children.splice(
			next ? this.node.children.indexOf(next.node) : this.node.children.length,
			0,
			element.node,
		);
	}
	scrollIntoView = () => undefined;
	getBoundingClientRect() {
		return { top: 0, bottom: 0 };
	}
	addEventListener(type, listener) {
		this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
	}
	showModal() {
		this.open = true;
	}
	close() {
		this.open = false;
		queueMicrotask(() => this.fire("close"));
	}
}

export const builtDocument = (html) => {
	const wrappers = new WeakMap();
	let document;
	class Element extends BuiltElement {
		get isConnected() {
			return [...listMarkupNodes(document.node)].includes(this.node);
		}

		get parentElement() {
			return this.node.parent && this.node.parent.name !== "#document"
				? wrap(this.node.parent)
				: null;
		}
		get children() {
			return elementChildren(this.node).map(wrap);
		}
		get childNodes() {
			return this.node.children.map(wrap);
		}

		querySelectorAll(selector) {
			return [...listMarkupNodes(this.node)]
				.slice(1)
				.filter((node) => node.type === "element")
				.map(wrap)
				.filter((element) => element.matches(selector));
		}

		getElementById(id) {
			const node = [...listMarkupNodes(this.node)].find(
				(candidate) => candidate.attributes?.id === id,
			);
			return node ? wrap(node) : null;
		}
		createElement(tag) {
			return wrap(parseHtml(`<${tag}></${tag}>`).children[0]);
		}

		cloneNode() {
			return wrap(parseHtml(this.outerHTML).children[0]);
		}

		focus() {
			document.activeElement = this;
		}

		async fire(type) {
			const event = {
				type,
				target: this,
				detail: 0,
				preventDefault: () => undefined,
			};
			for (
				let element = this;
				element;
				element =
					element.parentElement ??
					(element.localName === "html" ? document : null)
			) {
				for (const listener of element.listeners.get(type) ?? [])
					await listener(event);
			}
		}
		async click() {
			if (this.disabled || this.closest("[hidden], [inert]"))
				throw new Error(`Unavailable control ${this.outerHTML.slice(0, 100)}`);
			const input =
				this.localName === "label"
					? this.querySelector('input[type="radio"]')
					: this;
			if (
				input.matches('input[type="radio"]') &&
				!input.disabled &&
				!input.checked
			) {
				for (const radio of document.querySelectorAll(
					`input[name="${input.getAttribute("name")}"]`,
				))
					radio.checked = radio === input;
				await input.fire("change");
			}
			await this.fire("click");
		}
	}

	const wrap = (node) => {
		if (!wrappers.has(node)) wrappers.set(node, new Element(node));
		return wrappers.get(node);
	};
	document = wrap(parseHtml(html));
	document.documentElement = document.querySelector("html");
	document.head = document.querySelector("head");
	document.body = document.querySelector("body");
	return document;
};
