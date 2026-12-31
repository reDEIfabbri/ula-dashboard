import type { ApprovalReason, HelperCatalog, HelperEntry, TaskSnapshot } from '../api/types.ts';
import { visibleAscii } from './downloads.ts';
import { findHelper } from './helpers.ts';

/**
 * Reads a task's pending approval. ulad sends `pending_command` as `"<command line>"`, or as
 * `"<command line>\n\n<report>"` when it previewed the step first (cmd/ulad/main.go):
 *
 * - `inspect`: ula-pkg-local / ula-fw-install inspect reports. Lines start with an upper-case
 *   tag (`PACKAGE name=…`, `SCRIPT name=…`, `BLOCK …`). Script bodies are printed with a `| `
 *   prefix, so text inside a script can never look like a tag. The same form carries the
 *   ula-pkg-install check (`PKG_CHECK`, `PKG_PLAN`, `PKG_ALL`) and the ula-fsck repair plan
 *   (`REPAIR_PLAN`, `UNDO`); both may add `WARN …` lines (ulad ≥ 940bdc7 / bdf6667).
 * - `etc-diff`: ula-etc-patch --diff. An `ETC_DIFF …` summary line, `ETC_DIFF_NOTE …` lines,
 *   and a unified diff whose body lines start with ` `, `+` or `-`, so they cannot look like tags.
 *
 * - ula-fetch to a host outside allowed_hosts (ulad ≥ 30a9ed1): one line, `FETCH_HOST "<host>" is
 *   not in allowed_hosts. …`. Read into `download`. The host is escaped to ASCII, so that look-alike
 *   letters are visible; it is never decoded here.
 *
 * `pending_tool` and `approval_reason` (ulad ≥ 3e678f7) are preferred; for older ulad builds the
 * tool comes from the command's first word and the reason stays empty.
 */

export type ReportTone = 'danger' | 'warning' | 'added' | 'removed' | 'hunk' | 'meta' | 'plain';
export type ReportKind = 'inspect' | 'etc-diff';

export interface ReportLine {
	text: string;
	/** Leading tag, e.g. `BLOCK`; undefined for script bodies and diff lines. */
	tag?: string;
	tone: ReportTone;
}

export interface ReportFact {
	tag: string;
	value: string;
	/** PROVENANCE of a file ula-fetch did not download, `UNDO none`, or a WARN line. */
	warn?: boolean;
}

export interface DownloadRequest {
	/** The host as ulad reports it; undefined if ulad did not say (the AI asked by itself). */
	host?: string;
	/** Full address, with everything outside printable ASCII escaped. */
	url: string;
	/** The host has escaped letters or punycode: it can look like another name. */
	unusualHost: boolean;
}

export interface ApprovalRequest {
	command: string;
	/** Helper basename, e.g. `ula-pkg-local`. */
	tool: string;
	/** What ulad says about the helper, if it serves the catalog. */
	helper?: HelperEntry;
	/** Undefined when ulad is too old to say. */
	reason?: ApprovalReason;
	/** ula-fetch only. */
	download?: DownloadRequest;
	report?: {
		kind: ReportKind;
		lines: ReportLine[];
		/** One-line facts for the summary, in report order. */
		facts: ReportFact[];
		/** `ETC_DIFF_NOTE` texts. */
		notes: string[];
		scripts: number;
		blocks: number;
		added: number;
		removed: number;
	};
}

/** ulad's inspectSummary set, plus ETC_DIFF (the patch_preview audit summary), the package check and the repair plan. */
const FACT_TAGS = [
	'PROVENANCE', 'PACKAGE', 'DEPENDS', 'FILES', 'SCRIPTS', 'FW_INSPECT', 'FW_TARGET', 'ETC_DIFF',
	'PKG_CHECK', 'PKG_PLAN', 'PKG_ALL', 'REPAIR_PLAN', 'UNDO', 'WARN'
];

/** Lines the operator must not miss, besides BLOCK and SCRIPT. */
const isWarning = (tag: string | undefined, text: string) => tag === 'WARN' || (tag === 'UNDO' && /^UNDO none\b/.test(text));

const TAG_RE = /^([A-Z][A-Z0-9_]*)(?: |$)/;

function inspectLine(text: string): ReportLine {
	const tag = TAG_RE.exec(text)?.[1];
	return { text, tag, tone: tag === 'BLOCK' ? 'danger' : tag === 'SCRIPT' || isWarning(tag, text) ? 'warning' : 'plain' };
}

/** Unified diff: `---`/`+++` are file headers only before the first hunk. */
function diffLines(raw: string[]): ReportLine[] {
	let inHunk = false;
	return raw.map((text) => {
		if (text.startsWith('@@')) {
			inHunk = true;
			return { text, tone: 'hunk' };
		}
		const tag = TAG_RE.exec(text)?.[1];
		if (tag) return { text, tag, tone: 'plain' };
		if (!inHunk && (text.startsWith('--- ') || text.startsWith('+++ '))) return { text, tone: 'meta' };
		if (inHunk && text.startsWith('+')) return { text, tone: 'added' };
		if (inHunk && text.startsWith('-')) return { text, tone: 'removed' };
		return { text, tone: 'plain' };
	});
}

const FETCH_HOST_RE = /^FETCH_HOST "((?:[^"\\]|\\.)*)"/;

function downloadRequest(command: string, report: string): DownloadRequest {
	const host = FETCH_HOST_RE.exec(report)?.[1];
	const url = visibleAscii(command.split(/\s+/).find((w) => /^https?:\/\//i.test(w)) ?? '');
	return { host, url, unusualHost: host !== undefined && (host.includes('\\') || /(^|\.)xn--/i.test(host)) };
}

type Pending = Pick<TaskSnapshot, 'pending_command' | 'pending_tool' | 'approval_reason'>;

export function parseApprovalRequest(task: Pending, catalog?: HelperCatalog | null): ApprovalRequest {
	const text = (task.pending_command ?? '').replace(/\r\n/g, '\n');
	const split = text.indexOf('\n\n');
	const command = (split === -1 ? text : text.slice(0, split)).trim();
	const reportText = split === -1 ? '' : text.slice(split + 2).replace(/\n+$/, '');

	const tool = task.pending_tool || (command.split(/\s+/)[0]?.split('/').at(-1) ?? '');
	const helper = findHelper(catalog, tool);
	const reason = task.approval_reason || undefined;
	const req: ApprovalRequest = { command, tool, helper, reason };
	if (tool === 'ula-fetch') {
		req.download = downloadRequest(command, reportText);
		if (/^FETCH_HOST [^\n]*$/.test(reportText)) return req; // all of it is in download
	}
	if (!reportText.trim()) return req;

	const raw = reportText.split('\n');
	const kind: ReportKind = tool === 'ula-etc-patch' || raw.some((l) => l.startsWith('ETC_DIFF ')) ? 'etc-diff' : 'inspect';
	const lines = kind === 'etc-diff' ? diffLines(raw) : raw.map(inspectLine);

	const facts: ReportFact[] = [];
	const notes: string[] = [];
	for (const l of lines) {
		if (l.tag === 'ETC_DIFF_NOTE') notes.push(l.text.slice(l.tag.length).trim());
		if (!l.tag || !FACT_TAGS.includes(l.tag)) continue;
		const value = l.text.slice(l.tag.length).trim();
		if (l.tag === 'PROVENANCE') facts.push({ tag: l.tag, value, warn: !value.startsWith('downloaded by ula-fetch') });
		else facts.push(isWarning(l.tag, l.text) ? { tag: l.tag, value, warn: true } : { tag: l.tag, value });
	}
	const count = (pred: (l: ReportLine) => boolean) => lines.filter(pred).length;
	req.report = {
		kind,
		lines,
		facts,
		notes,
		scripts: count((l) => l.tag === 'SCRIPT'),
		blocks: count((l) => l.tag === 'BLOCK'),
		added: count((l) => l.tone === 'added'),
		removed: count((l) => l.tone === 'removed')
	};
	return req;
}

/** Badge text and tooltip for approval_reason. */
export function reasonLabel(reason: ApprovalReason | undefined): { text: string; title: string } | undefined {
	switch (reason) {
		case 'always':
			return { text: 'Always requires approval', title: 'ulad asks for this action under every approval policy, including auto' };
		case 'policy':
			return { text: 'Required by policy', title: 'The current approval_policy pauses before this helper' };
		case 'requested':
			return { text: 'Requested by the AI', title: 'The policy would let this run; the AI asked you to confirm first' };
		case undefined:
		case '':
			return undefined;
		default:
			return { text: `Reason: ${reason}`, title: 'Reason reported by ulad' };
	}
}

/** What rollback does (or cannot do) for this helper's change, shown next to Approve. */
export function rollbackNote(tool: string, command = ''): string | undefined {
	switch (tool) {
		case 'ula-etc-patch':
			if (/(^|\s)--grub-rebuild(\s|$)/.test(command)) {
				return "Regenerates GRUB's boot menu from /etc/default/grub; the previous one is kept as grub.cfg.ula-prev.";
			}
			return 'A pre/post /etc snapshot is taken for rollback.';
		case 'ula-pkg-install':
		case 'ula-pkg-local':
			return 'A pre/post /etc snapshot is taken for rollback; package installs themselves are not reverted.';
		case 'ula-fw-install':
			return 'Rollback removes the installed firmware file.';
		case 'ula-cert-op':
			return 'The private key stays in a root-only file; only public material is returned.';
		case 'ula-fsck':
			return 'Rollback does not undo a repair, which can remove damaged files. The UNDO line says what is saved first. Copy important data off the disk before you approve.';
		case 'ula-fetch':
			return 'The file is saved in the workspace; nothing is installed or run. Rollback cannot take back what the host has received.';
		case 'ula-kmod':
			return 'This loads kernel code: it runs with full kernel privileges and rollback cannot undo what it did.';
		default:
			return undefined;
	}
}
