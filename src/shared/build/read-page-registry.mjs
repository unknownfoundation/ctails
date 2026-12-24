// Resolve page declarations and their companion parameter records at the same source boundary.
import { readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isRecord } from "../is-record.mjs";
import { readSourceRecord } from "./source-record.mjs";

const registryName = /^[a-z][a-z-]*\.mjs$/;

const areaRegistryName =
	/^(?:pages|build\/registries)\/[a-z][a-z-]*-registry\.mjs$/;

const readAreaStates = (shards, pages) => {
	const states = [];
	const owners = new Map();
	for (const { name, states: declarations } of shards)
		for (const state of declarations) {
			if (
				!isRecord(state) ||
				typeof state.page !== "string" ||
				typeof state.state !== "string"
			)
				throw new Error(`invalid state in area registry ${name}`);
			if (!Object.hasOwn(pages, state.page))
				throw new Error(
					`invalid state in area registry ${name}: undeclared page ${state.page}, state ${state.state}`,
				);
			const identity = JSON.stringify([state.page, state.state]);
			const previous = owners.get(identity);
			if (previous)
				throw new Error(
					`invalid state in area registry: duplicate state ${state.page}${state.state} in ${previous} and ${name}`,
				);
			owners.set(identity, name);
			states.push(state);
		}
	return states;
};

const readAreaRegistries = (file, read, registry) => {
	const { areaRegistries, ...declarations } = registry;
	if (
		!Array.isArray(areaRegistries) ||
		new Set(areaRegistries).size !== areaRegistries.length ||
		!isRecord(declarations.pages) ||
		!Array.isArray(declarations.states)
	)
		throw new Error("invalid area registry references");
	const pages = { ...declarations.pages };
	const shards = [{ name: basename(file), states: declarations.states }];
	for (const name of areaRegistries) {
		if (typeof name !== "string" || !areaRegistryName.test(name))
			throw new Error("invalid area registry reference");
		const area = readSourceRecord(read(join(dirname(file), name), "utf8"));
		if (!(isRecord(area?.pages) && Array.isArray(area.states)))
			throw new Error(`invalid area registry ${name}`);
		for (const [page, declaration] of Object.entries(area.pages)) {
			if (!isRecord(declaration) || Object.hasOwn(pages, page))
				throw new Error(`invalid or duplicate page declaration ${page}`);
			pages[page] = declaration;
		}
		shards.push({ name, states: area.states });
	}
	const states = readAreaStates(shards, pages);
	return { ...declarations, pages, states };
};

export const readPageRegistry = (file, read = readFileSync) => {
	const path = file instanceof URL ? fileURLToPath(file) : file;
	const record = readSourceRecord(read(file, "utf8"));
	const registry =
		record?.areaRegistries === undefined
			? record
			: readAreaRegistries(path, read, record);
	const name = registry?.parameterRegistry;
	if (name === undefined) return registry;
	if (
		!isRecord(registry.pages) ||
		typeof name !== "string" ||
		!registryName.test(name)
	)
		throw new Error("invalid parameter registry reference");
	const parameters = readSourceRecord(read(join(dirname(path), name), "utf8"));
	if (!Array.isArray(parameters))
		throw new Error("parameter registry must contain a list of records");
	const pages = Object.fromEntries(
		Object.entries(registry.pages).map(([page, declaration]) => {
			if (!isRecord(declaration) || Object.hasOwn(declaration, "params"))
				throw new Error(
					`invalid page declaration or duplicate inline parameters for ${page}`,
				);
			return [page, { ...declaration }];
		}),
	);
	const registered = new Set();
	for (const parameter of parameters) {
		if (
			!isRecord(parameter) ||
			typeof parameter.name !== "string" ||
			!parameter.name ||
			registered.has(parameter.name) ||
			!Array.isArray(parameter.pages) ||
			!parameter.pages.length
		)
			throw new Error("invalid or duplicate parameter record");
		registered.add(parameter.name);
		for (const page of parameter.pages) {
			if (typeof page !== "string" || !Object.hasOwn(pages, page))
				throw new Error(
					`parameter ${parameter.name} refers to an unregistered page ${page}`,
				);
			pages[page].params ??= {};
			pages[page].params[parameter.name] = parameter;
		}
	}
	return { ...registry, pages };
};
