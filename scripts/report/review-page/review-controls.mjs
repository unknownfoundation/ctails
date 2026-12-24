// Inlined by the offline review page. Verdicts belong to a run and a stable group, including after regeneration.
export const reviewVerdicts = ({ run, groups, storage, report }) => {
	const key = "frame-review/" + run;
	let saved = {};
	try {
		saved = JSON.parse(storage().getItem(key) || "{}") ?? {};
	} catch {
		report(
			"Browser storage is unavailable or unreadable. Export to keep your verdicts.",
		);
	}
	const entries = groups.map((group) => {
		const previous = saved[group.id];
		return {
			...group,
			verdict: ["worse", "same", "better"].includes(previous?.verdict)
				? previous.verdict
				: "",
			note: typeof previous?.note === "string" ? previous.note : "",
		};
	});
	return {
		entries,
		save(entry, verdict, note) {
			entry.verdict = verdict;
			entry.note = note;
			try {
				storage().setItem(
					key,
					JSON.stringify(
						Object.fromEntries(
							entries.map((e) => [e.id, { verdict: e.verdict, note: e.note }]),
						),
					),
				);
			} catch {
				report(
					"Browser storage could not save this edit. Export to keep your verdicts.",
				);
			}
		},
		json() {
			return JSON.stringify({ run, groups: entries }, null, 2) + "\n";
		},
	};
};

export const matchingPairs = (pairs, filters, anchor) => {
	const matches = pairs.filter((pair) =>
		filters.every(
			(f) => !f.value || pair.dataset[f.dataset.filter] === f.value,
		),
	);
	return {
		matches,
		selected: matches.find((pair) => "#" + pair.id === anchor) ?? matches[0],
	};
};

export const startReview = () => {
	const articles = [...document.querySelectorAll("article")];
	const filters = [...document.querySelectorAll("[data-filter]")];
	const report = (message) => {
		document.querySelector("#message").textContent = message;
	};
	const groups = articles.map((article) => ({
		id: article.dataset.group,
		pairs: [...article.querySelectorAll("[data-site]")].map((section) => ({
			id: section.id,
			...section.dataset,
		})),
	}));
	const verdicts = reviewVerdicts({
		run: document.body.dataset.run,
		groups,
		storage: () => window.localStorage,
		report,
	});
	for (const [i, article] of articles.entries()) {
		const entry = verdicts.entries[i],
			select = article.querySelector("select"),
			note = article.querySelector("textarea");
		select.value = entry.verdict;
		note.value = entry.note;
		const save = () => verdicts.save(entry, select.value, note.value);
		select.addEventListener("change", save);
		note.addEventListener("input", save);
	}
	const show = () => {
		let visible = 0;
		for (const article of articles) {
			const pairs = [...article.querySelectorAll("[data-site]")];
			const { matches, selected } = matchingPairs(
				pairs,
				filters,
				location.hash,
			);
			article.hidden = !selected;
			if (selected) visible++;
			for (const [i, link] of [...article.querySelectorAll("li a")].entries()) {
				link.parentElement.hidden = !matches.includes(pairs[i]);
				pairs[i].hidden = pairs[i] !== selected;
				if (pairs[i] === selected) link.setAttribute("aria-current", "true");
				else link.removeAttribute("aria-current");
			}
		}
		document.querySelector("#count").textContent =
			visible + " of " + articles.length + " groups shown";
	};
	for (const filter of filters) filter.addEventListener("change", show);
	window.addEventListener("hashchange", () => {
		show();
		const pair = document.getElementById(location.hash.slice(1));
		if (pair && !pair.hidden) pair.scrollIntoView();
	});
	show();
	document.querySelector("#export").addEventListener("click", async () => {
		const json = verdicts.json(),
			filename = "verdicts.json";
		try {
			if (window.showSaveFilePicker) {
				const handle = await window.showSaveFilePicker({
					suggestedName: filename,
				});
				const stream = await handle.createWritable();
				await stream.write(json);
				await stream.close();
				report("Verdicts exported.");
				return;
			}
		} catch (error) {
			if (error.name === "AbortError") return;
		}
		const link = document.createElement("a");
		const url = URL.createObjectURL(
			new Blob([json], { type: "application/json" }),
		);
		link.href = url;
		link.download = filename;
		document.body.append(link);
		link.click();
		link.remove();
		setTimeout(() => URL.revokeObjectURL(url), 0);
		report("Save the downloaded verdicts.json beside review.html.");
	});
};
