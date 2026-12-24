// Authored descriptions and the page build header carry prose.
import { SHARED_PATHS } from "../../shared/config/command-paths.mjs";

const PATH_START = String.raw`(?<![\w./\\-])`;

const PATH_END = /(?=$|[\s"'`<>)[\]{}:,;!?]|\.(?:\s|$))/.source;

const MACHINE_ROOTS = [
	"Applications",
	"Users",
	"private",
	"home",
	"tmp",
	"var",
	"opt/homebrew",
	"usr/local",
	"System",
	"nix",
	"snap",
	"proc",
	`dev(?!/null${PATH_END})`,
];

const NETWORK_SERVER = "[a-z0-9][a-z0-9.-]*";

const NETWORK_SHARE = "[a-z0-9_$]";

export const MENTIONS = Object.freeze({
	schemaSuffix: SHARED_PATHS.schemaSuffix,
	headerFileSuffix: "/build.json",
	quotedTextLength: 90,
	machinePaths: [
		new RegExp(`${PATH_START}/(?:${MACHINE_ROOTS.join("|")})(?=/|${PATH_END})`),
		new RegExp(
			PATH_START +
				String.raw`(?:~[/]|[$](?:HOME(?!\w)|\{HOME\})|%(?:USERPROFILE|APPDATA)%|[a-z]:(?:/(?!/)|\\))`,
			"i",
		),
		new RegExp(
			PATH_START +
				String.raw`(?:\\{2}${NETWORK_SERVER}\\(?!\\)${NETWORK_SHARE}|\\{4}${NETWORK_SERVER}\\{2}${NETWORK_SHARE})`,
			"i",
		),
	],
	fileUrl:
		/\bfile:\/\/(?:[a-z0-9][a-z0-9.-]*(?=\/))?([^\s<>"'`?#]*)(?:[?#][^\s<>"'`]*)?/gi,
	pathLookalikes: /\bhttps?:\/\/[^\s<>"'`]+|<\/[a-z][\w-]*\s*>/gi,
	minimumMachineNameLength: 3,
	// Each spelling also names an ordinary repository, browser or networking concept.
	commonMachineNames: new Set(["root", "runner", "localhost", "mac"]),
});
