import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "buh-moe",
		compatibilityDate: "2026-08-04",
		compatibilityFlags: [
			"nodejs_compat",
			"disable_nodejs_process_v2",
		],
		observability: {
			enabled: true,
			logs: {
				enabled: true,
				headSamplingRate: 1,
				invocationLogs: true,
			},
		},
		assets: {
			notFoundHandling: "404-page",
		},
		env: {
			PUBLIC_TURNSTILE_SITE_KEY: bindings.text("0x4AAAAAAB_Ml17slJnMc6IE"),
			ADMIN_PASS: bindings.secret(),
			IP_BLOCK_SECRET: bindings.secret(),
			TURNSTILE_SITE_SECRET: bindings.secret(),
			DISCORD_UID: bindings.secret(),
			DISCORD_WEBHOOK_ASKS: bindings.secret(),
			DB: bindings.d1({
				name: "guestbook",
				id: "b8ef61aa-75f4-45a4-a710-0323c0108edf",
				//dev: {remote: true},
			}),
			SESSION: bindings.kv({
				id: "91ec4a98a41c4208b236469cedf8b1bd",
				dev: {
					remote: true,
				},
			}),
			ASSETS: bindings.assets(),
		},
	},
});
