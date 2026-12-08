/**
 * Roving-tabindex keyboard support for composite widgets (WAI-ARIA APG):
 * tablists and radiogroups get one tab stop; Arrow keys / Home / End move between items.
 *
 * Selection follows focus (the newly focused item is clicked), which is the APG behaviour
 * for both tabs (automatic activation) and radio groups. Only use it where selecting an
 * item is cheap and local; never wire it to an immediately-applied, privileged change.
 */
export function rovingKeydown(e: KeyboardEvent, itemSelector: string): void {
	const container = e.currentTarget as HTMLElement | null;
	if (!container) return;
	const items = [...container.querySelectorAll<HTMLElement>(itemSelector)].filter(
		(el) => !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true'
	);
	if (items.length === 0) return;

	const current = items.indexOf(document.activeElement as HTMLElement);
	let next: number;
	switch (e.key) {
		case 'ArrowRight':
		case 'ArrowDown':
			next = current < 0 ? 0 : (current + 1) % items.length;
			break;
		case 'ArrowLeft':
		case 'ArrowUp':
			next = current < 0 ? items.length - 1 : (current - 1 + items.length) % items.length;
			break;
		case 'Home':
			next = 0;
			break;
		case 'End':
			next = items.length - 1;
			break;
		default:
			return;
	}
	e.preventDefault();
	const target = items[next];
	if (!target) return;
	target.focus();
	target.click();
}
