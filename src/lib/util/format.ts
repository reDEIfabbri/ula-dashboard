const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export function relativeTime(iso: string | Date | undefined | null, now = Date.now()): string {
	if (!iso) return '—';
	const t = typeof iso === 'string' ? Date.parse(iso) : iso.getTime();
	if (Number.isNaN(t)) return '—';
	const s = Math.round((t - now) / 1000);
	const abs = Math.abs(s);
	if (abs < 45) return rtf.format(s, 'second');
	if (abs < 2700) return rtf.format(Math.round(s / 60), 'minute');
	if (abs < 64800) return rtf.format(Math.round(s / 3600), 'hour');
	return rtf.format(Math.round(s / 86400), 'day');
}

export function duration(ms: number | undefined): string {
	if (ms === undefined) return '—';
	if (ms < 1000) return `${ms} ms`;
	if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
	return `${Math.floor(ms / 60_000)}m ${Math.round((ms % 60_000) / 1000)}s`;
}

export function clockTime(iso: string | undefined): string {
	if (!iso) return '—';
	const d = new Date(iso);
	return Number.isNaN(d.getTime()) ? '—' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/** Highlights {{ULA_SECRET:name}} handles so operators see secrets are references, never values. */
export function splitSecretHandles(text: string): { text: string; secret: boolean }[] {
	const parts: { text: string; secret: boolean }[] = [];
	const re = /\{\{ULA_SECRET:([a-zA-Z0-9_.-]+)\}\}|\[MASKED_SECRET[A-Z_]*\]/g;
	let last = 0;
	for (const m of text.matchAll(re)) {
		if (m.index > last) parts.push({ text: text.slice(last, m.index), secret: false });
		parts.push({ text: m[1] ?? m[0], secret: true });
		last = m.index + m[0].length;
	}
	if (last < text.length) parts.push({ text: text.slice(last), secret: false });
	return parts;
}
