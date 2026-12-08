export type Theme = 'dark' | 'light';
const KEY = 'ula.theme';

class ThemeStore {
	current = $state<Theme>('dark');

	init() {
		const saved = localStorage.getItem(KEY) as Theme | null;
		this.set(saved ?? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
	}

	set(t: Theme) {
		this.current = t;
		document.documentElement.dataset.theme = t;
		localStorage.setItem(KEY, t);
	}

	toggle() {
		this.set(this.current === 'dark' ? 'light' : 'dark');
	}
}

export const theme = new ThemeStore();
