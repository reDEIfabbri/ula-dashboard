import { helperByName, type HelperSpec } from './helpers.ts';

/**
 * Parses TaskSnapshot.pending_command. For ula-pkg-local and ula-fw-install, ulad sends
 * `"<command line>\n\n<inspect report>"` (cmd/ulad/main.go, approval_requested). Everything
 * else is a bare command line.
 *
 * Report lines start with an upper-case tag (`PACKAGE name=…`, `SCRIPT name=…`, `BLOCK …`).
 * Script bodies are printed with a `| ` prefix, so text inside a script can never look like a tag.
 */

export type ReportTone = 'danger' | 'warning' | 'plain';

export interface ReportLine {
	text: string;
	/** Leading tag, e.g. `BLOCK`, or undefined for script bodies and markers. */
	tag?: string;
	tone: ReportTone;
}

export interface ReportFact {
	tag: string;
	value: string;
	/** PROVENANCE of a file ula-fetch did not download. */
	warn?: boolean;
}

export interface ApprovalRequest {
	command: string;
	/** argv[0] basename, e.g. `ula-pkg-local`. */
	tool: string;
	helper?: HelperSpec;
	report?: {
		lines: ReportLine[];
		/** The one-line facts ulad's inspectSummary keeps, in report order. */
		facts: ReportFact[];
		scripts: number;
		blocks: number;
	};
}

/** Same set as ulad's inspectSummary. */
const FACT_TAGS = ['PROVENANCE', 'PACKAGE', 'DEPENDS', 'FILES', 'SCRIPTS', 'FW_INSPECT', 'FW_TARGET'];

const TAG_RE = /^([A-Z][A-Z0-9_]*)(?: |$)/;

function toneOf(tag: string | undefined): ReportTone {
	if (tag === 'BLOCK') return 'danger';
	if (tag === 'SCRIPT') return 'warning';
	return 'plain';
}

export function parseApprovalRequest(pending: string | undefined): ApprovalRequest {
	const text = (pending ?? '').replace(/\r\n/g, '\n');
	const split = text.indexOf('\n\n');
	const command = (split === -1 ? text : text.slice(0, split)).trim();
	const reportText = split === -1 ? '' : text.slice(split + 2).replace(/\n+$/, '');

	const tool = command.split(/\s+/)[0]?.split('/').at(-1) ?? '';
	const req: ApprovalRequest = { command, tool, helper: helperByName(tool) };
	if (!reportText.trim()) return req;

	const lines: ReportLine[] = reportText.split('\n').map((line) => {
		const tag = TAG_RE.exec(line)?.[1];
		return { text: line, tag, tone: toneOf(tag) };
	});
	const facts: ReportFact[] = [];
	for (const l of lines) {
		if (!l.tag || !FACT_TAGS.includes(l.tag)) continue;
		const value = l.text.slice(l.tag.length).trim();
		facts.push(l.tag === 'PROVENANCE' ? { tag: l.tag, value, warn: !value.startsWith('downloaded by ula-fetch') } : { tag: l.tag, value });
	}
	req.report = {
		lines,
		facts,
		scripts: lines.filter((l) => l.tag === 'SCRIPT').length,
		blocks: lines.filter((l) => l.tag === 'BLOCK').length
	};
	return req;
}

/** What rollback does (or cannot do) for this helper's change, shown next to Approve. */
export function rollbackNote(tool: string): string | undefined {
	switch (tool) {
		case 'ula-etc-patch':
		case 'ula-pkg-install':
		case 'ula-pkg-local':
			return 'A pre/post /etc snapshot is taken for rollback; package installs themselves are not reverted.';
		case 'ula-fw-install':
			return 'Rollback removes the installed firmware file.';
		case 'ula-cert-op':
			return 'The private key stays in a root-only file; only public material is returned.';
		case 'ula-kmod':
			return 'This loads kernel code: it runs with full kernel privileges and rollback cannot undo what it did.';
		default:
			return undefined;
	}
}
