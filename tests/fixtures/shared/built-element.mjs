import { listMarkupNodes, parseHtml } from "../../../src/shared/build/html.mjs";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";

const WHITESPACE_PATTERN = /\s+/;

const SELECTOR_LIST_SEPARATOR = /,(?![^()]*\))/;

const COMPOUND =
	/^(?:(:checked|:enabled|:disabled|:modal|:popover-open)|([\w-]+)|([.#])([\w-]+)|\[([\w-]+)(?:=["']?([^\]"']+)["']?)?\]|:(not|has)\(([^)]+)\))/;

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
	if (
		checked &&
		!{
			":checked": element.checked,
			":enabled": !element.disabled,
			":disabled": element.disabled,
			":modal": element.modal,
			":popover-open": element.popoverOpen,
		}[checked]
	)
		return false;
	if (tag && element.localName !== tag) return false;
	if (prefix === "#" && element.id !== name) return false;
	if (prefix === "." && !element.classList.contains(name)) return false;
	if (
		attribute &&
		(!element.hasAttribute(attribute) ||
			(value !== undefined && element.getAttribute(attribute) !== value))
	)
		return false;
	if (relation === "not" && element.matches(argument)) return false;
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
	const tokens = path.match(/(?:\[[^\]]+\]|\([^)]*\)|[^\s>()[\]])+|>/g);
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

export class BuiltElement {
	constructor(node) {
		this.node = node;
		this.listeners = new Map();
		this.style = {
			setProperty: () => undefined,
			removeProperty: () => undefined,
		};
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
			replace: (from, to) => {
				if (this.classList.contains(from)) {
					this.classList.remove(from);
					this.classList.add(to);
					return true;
				}
				return false;
			},
			toggle: (name, force = !this.classList.contains(name)) => {
				this.classList[force ? "add" : "remove"](name);
				return force;
			},
		};
	}
	get nodeType() {
		return this.node.type === "text" ? 3 : 1;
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
	get lastElementChild() {
		return this.children.at(-1) ?? null;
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
		if (value && this.type === "radio" && this.name && this.ownerDocument)
			for (const radio of this.ownerDocument.querySelectorAll(
				`input[type="radio"][name="${this.name}"]`,
			))
				if (radio !== this) radio.removeAttribute("checked");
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
	get name() {
		return this.getAttribute("name") ?? "";
	}
	set name(value) {
		this.setAttribute("name", value);
	}
	get type() {
		return this.getAttribute("type") ?? "";
	}
	set type(value) {
		this.setAttribute("type", value);
	}
	get placeholder() {
		return this.getAttribute("placeholder") ?? "";
	}
	set placeholder(value) {
		this.setAttribute("placeholder", value);
	}
	get src() {
		return this.getAttribute("src") ?? "";
	}
	set src(value) {
		this.setAttribute("src", value);
	}
	get textContent() {
		if (this.node.type === "text") return this.node.text;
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
		return selector
			.split(SELECTOR_LIST_SEPARATOR)
			.some((path) => matchesPath(this, path));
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
		return (
			Boolean(element) && [...listMarkupNodes(this.node)].includes(element.node)
		);
	}
	remove() {
		if (this.node.parent)
			this.node.parent.children = this.node.parent.children.filter(
				(child) => child !== this.node,
			);
		this.node.parent = null;
	}
	insertAdjacentHTML(position, markup) {
		const fragment = this.ownerDocument.createElement("div");
		fragment.innerHTML = markup;
		if (position === "beforeend") this.append(...fragment.childNodes);
		else if (position === "beforebegin") this.before(...fragment.childNodes);
		else throw new Error(`Unsupported built-page insertion ${position}`);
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
	replaceChild(element, old) {
		this.insertBefore(element, old);
		old.remove();
		return old;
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
	getBoundingClientRect() {
		return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
	}
	getClientRects() {
		return this.hidden ? [] : [this.getBoundingClientRect()];
	}
	getAnimations() {
		return [];
	}
	animate() {
		return { finished: Promise.resolve() };
	}
	show() {
		this.open = true;
	}
	checkVisibility() {
		return Boolean(this.parentElement) && !this.closest("[hidden]");
	}
	scrollIntoView = () => undefined;

	addEventListener(type, listener) {
		this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
	}
	showPopover() {
		this.popoverOpen = true;
	}
	hidePopover() {
		this.popoverOpen = false;
	}
	showModal() {
		this.open = true;
		this.modal = true;
	}
	close() {
		this.open = false;
		this.modal = false;
		queueMicrotask(() => this.fire("close"));
	}
}
