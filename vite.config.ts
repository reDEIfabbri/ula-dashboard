import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-static';
import process from 'node:process';
import { defineConfig, loadEnv } from 'vite';

// The dashboard is a fully static SPA. `ulad` embeds `build/` via go:embed and
// serves it from 127.0.0.1:8420 alongside the /api/* routes, so no Node server
// ever runs in production.
export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), 'ULA_');
	const target = env.ULA_DAEMON_URL || 'http://127.0.0.1:8420';

	return {
		plugins: [
			sveltekit({
				adapter: adapter({ pages: 'build', assets: 'build', fallback: '200.html', precompress: true }),
				// Reproducible builds: UserLevelAssistant's `make dashboard` sets this to
				// the pinned commit so the vendored copy can be verified byte for byte.
				version: { name: process.env.ULA_DASHBOARD_VERSION || Date.now().toString() },
				// Loopback-only operator UI: lock down what the page may load.
				csp: {
					mode: 'hash',
					directives: {
						'default-src': ['self'],
						'img-src': ['self', 'data:', 'blob:'],
						'media-src': ['self', 'blob:'],
						'connect-src': ['self'],
						'style-src': ['self', 'unsafe-inline'],
						'object-src': ['none'],
						'base-uri': ['self'],
						'frame-ancestors': ['none']
					}
				}
			})
		],
		server: {
			port: 5173,
			strictPort: true,
			// Dev: proxy the ulad API + streams so cookies stay same-origin.
			proxy: {
				'/api': { target, changeOrigin: false },
				'/stream.mjpeg': { target, changeOrigin: false },
				'/stream.ts': { target, changeOrigin: false }
			}
		},
		test: { include: ['src/**/*.test.ts'] }
	};
});
