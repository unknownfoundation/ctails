// Run the asset generators in a scratch source tree with local inputs.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { describe, it } from "node:test";
import { makeTree, removeTrees } from "../checks/tree.mjs";

const fetchFonts = "scripts/generate/fetch-fonts.py";
const wordmarks = "scripts/generate/wordmarks.py";
const fontFolder = "src/shared/assets/fonts";
const markSheet = "src/shared/views/navigation/wordmarks.css";
const markFonts = [
	"besley/besley-normal-2.woff2",
	"fredoka/fredoka-normal-1.woff2",
	"fraunces/fraunces-normal-2.woff2",
	"outfit/outfit-normal-1.woff2",
];
const fontReader = [
	"import io",
	"import runpy",
	"import sys",
	"import urllib.request",
	"from urllib.parse import parse_qs, urlsplit",
	`
script, mode = sys.argv[1:]

def read(request, *, timeout):
    url = urlsplit(request.full_url)
    if url.hostname == 'fonts.googleapis.com':
        family = parse_qs(url.query)['family'][0].split(':')[0]
        latin = '/* latin */ @font-face { font-style: normal;\\n  src: url(https://fonts.test/%s.woff2);\\n}' % family
        other = '/* greek */ @font-face { font-style: italic; src: url(https://fonts.test/greek.woff2); }'
        if mode == 'malformed' and family == 'Besley':
            latin += '/* latin */ @font-face { font-style: italic; src: local(Besley); }'
        if mode == 'unclosed' and family == 'Besley':
            latin += '/* latin */ @font-face { font-style: italic;'
        return io.BytesIO((other + latin).encode())
    assert url.hostname == 'fonts.test' and url.path != '/greek.woff2', request.full_url
    if mode == 'unavailable' and url.path == '/Besley.woff2':
        raise OSError('recorded response failed')
    return io.BytesIO((mode + ':' + url.path).encode())

urllib.request.urlopen = read
runpy.run_path(script, run_name='__main__')
`,
].join("\n");
const wordmarkDrawing = [
	"import hashlib",
	"import runpy",
	"import sys",
	"from pathlib import Path",
	`
def draw_fixture(path, axes, text):
    font = Path(path).read_bytes()
    assert font.startswith(b'wOF2'), path
    mark = hashlib.sha256(font + repr(axes).encode() + text.encode()).digest()[0]
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><path d="M0 0 L{mark} 10"/></svg>'
    return svg, len(text) / 2, 1.25, -0.30, 0.25

runpy.run_path(sys.argv[1])['write_wordmarks'](Path('src/shared'), draw_fixture)
`,
].join("\n");

function fontTree(t) {
	const root = makeTree({ [fontFolder + "/ofl.txt"]: "Font licence" });
	t.after(removeTrees);
	mkdirSync(join(root, "scripts/generate"), { recursive: true });
	copyFileSync(
		new URL("../../../" + fetchFonts, import.meta.url),
		join(root, fetchFonts),
	);
	return root;
}

function fetch(root, mode) {
	const result = spawnSync(
		"python3",
		["-I", "-B", "-c", fontReader, fetchFonts, mode],
		{ cwd: root, encoding: "utf8" },
	);
	if (result.error) throw result.error;
	return result;
}

function heldFonts(root) {
	const folder = join(root, fontFolder);
	return Object.fromEntries(
		readdirSync(folder, { recursive: true, withFileTypes: true })
			.filter((entry) => entry.isFile())
			.map((entry) => {
				const path = join(entry.parentPath, entry.name);
				return [relative(folder, path), readFileSync(path)];
			}),
	);
}

describe("asset generators", () => {
	it("N029 generates four repeatable wordmarks with embedded drawings and widths from local fonts", (t) => {
		const root = makeTree();
		t.after(removeTrees);
		mkdirSync(dirname(join(root, markSheet)), { recursive: true });
		mkdirSync(join(root, "scripts/generate"), { recursive: true });
		copyFileSync(
			new URL("../../../" + wordmarks, import.meta.url),
			join(root, wordmarks),
		);
		for (const font of markFonts) {
			const path = `${fontFolder}/${font}`;
			mkdirSync(dirname(join(root, path)), { recursive: true });
			copyFileSync(
				new URL("../../../" + path, import.meta.url),
				join(root, path),
			);
		}
		const dependencies = spawnSync(
			"python3",
			["-I", "-B", "-c", "import brotli, fontTools"],
			{ encoding: "utf8" },
		);
		if (dependencies.error) throw dependencies.error;
		const real = dependencies.status === 0;
		if (!real) {
			assert.match(
				dependencies.stderr,
				/ModuleNotFoundError: No module named '(?:brotli|fontTools)'/,
			);
			t.diagnostic(
				"FontTools or Brotli is absent. This run uses a local drawing double.",
			);
		}
		const generate = () => {
			const args = real
				? [wordmarks, "src/shared"]
				: ["-c", wordmarkDrawing, wordmarks];
			const result = spawnSync("python3", ["-I", "-B", ...args], {
				cwd: root,
				encoding: "utf8",
			});
			assert.equal(result.status, 0, result.stderr);
			assert.deepEqual(
				result.stdout
					.trim()
					.split("\n")
					.map((line) => line.split(" ")[0]),
				["soup", "balloon", "forest", "sunset"],
			);
			return readFileSync(join(root, markSheet), "utf8");
		};
		const first = generate();
		assert.equal(generate(), first);
		assert.equal(existsSync(join(root, "src/shared/components")), false);
		const marks = [...first.matchAll(/^\.fam-(\w+) \{ ([^}]*)\}/gm)];
		assert.deepEqual(
			marks.map(([, name]) => name),
			["soup", "balloon", "forest", "sunset"],
		);
		for (const [, name, rule] of marks) {
			const widths = [
				...rule.matchAll(/--wm-(?:cloud|word)-w: (\d+\.\d{3});/g),
			].map((match) => Number(match[1]));
			const drawings = [
				...rule.matchAll(
					/--wm-(?:cloud|word): url\("data:image\/svg\+xml,(.*?)"\);/g,
				),
			];
			assert.equal(widths.length, 2, name);
			assert.ok(
				widths.every((width) => width > 0),
				name,
			);
			assert.equal(drawings.length, 2, name);
			assert.notEqual(drawings[0][1], drawings[1][1], name);
			for (const [, drawing] of drawings)
				assert.match(
					decodeURIComponent(drawing),
					/^<svg .+<path d='[^']+'\/><\/svg>$/,
				);
			assert.doesNotMatch(rule, /url\(['"]?(?:https?:|\/\/)/i);
		}
	});

	it("N030 writes only the recorded Latin faces and references their local files", (t) => {
		const root = fontTree(t);
		const result = fetch(root, "complete");
		assert.equal(result.status, 0, result.stderr);
		assert.equal(
			result.stdout.trim(),
			"6 families, 6 files, fonts.css written with 6 faces",
		);
		assert.equal(existsSync(join(root, "src/family")), false);
		const { "fonts.css": css, "ofl.txt": licence, ...faces } = heldFonts(root);
		const productNames = {
			"atkinson-hyperlegible": "Atkinson Hyperlegible",
			besley: "Besley",
			fraunces: "Fraunces",
			fredoka: "Fredoka",
			outfit: "Outfit",
			"source-serif-4": "Source Serif 4",
		};
		const paths = Object.keys(productNames).map(
			(family) => `${family}/${family}-normal-1.woff2`,
		);
		assert.deepEqual(Object.keys(faces).sort(), paths);
		for (const [index, name] of Object.values(productNames).entries()) {
			assert.deepEqual(
				faces[paths[index]],
				Buffer.from(`complete:/${name}.woff2`),
			);
		}
		assert.deepEqual(
			[...css.toString().matchAll(/url\(([^)]+)\)/g)]
				.map((match) => match[1])
				.sort(),
			paths,
		);
		assert.match(css.toString(), /ascent-override: 105%/);
		assert.equal(licence.toString(), "Font licence");
	});

	it("N031 keeps the last complete stylesheet and its fonts when a later Latin face fails", (t) => {
		const root = fontTree(t);
		const complete = fetch(root, "complete");
		assert.equal(complete.status, 0, complete.stderr);
		const before = heldFonts(root);
		assert.ok(before["fonts.css"]);
		for (const [mode, diagnosis] of [
			[
				"malformed",
				/besley: Latin face 2: expected a WOFF2 URL and font style/,
			],
			["unclosed", /besley: Latin face 2: expected a complete font-face rule/],
			["unavailable", /besley: Latin face 1: recorded response failed/],
		]) {
			const refused = fetch(root, mode);
			assert.equal(refused.status, 1, refused.stderr);
			const after = heldFonts(root);
			assert.deepEqual(
				Object.keys(after).sort(),
				Object.keys(before).sort(),
				mode,
			);
			for (const [path, content] of Object.entries(after))
				assert.ok(content.equals(before[path]), `${mode} changed ${path}`);
			assert.match(refused.stderr, diagnosis);
		}
	});
});
