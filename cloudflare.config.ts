import { bindings, defineConfig } from "cf/config";

export default defineConfig(({ isPreview }) => ({
	worker: {
		name: "buh-moe",
		compatibilityDate: "2026-08-04",
		compatibilityFlags: [
			"nodejs_compat",
			"disable_nodejs_process_v2",
		],
		previewUrls: true,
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
			PUBLIC_TURNSTILE_SITE_KEY: bindings.text(
				isPreview
					? "1x00000000000000000000AA"
					: "0x4AAAAAAB_Ml17slJnMc6IE",
			),
			ADMIN_PASS: bindings.secret(),
			IP_BLOCK_SECRET: bindings.secret(),
			TURNSTILE_SITE_SECRET: bindings.secret(),
			DISCORD_UID: bindings.secret(),
			DISCORD_WEBHOOK_ASKS: bindings.secret(),
			DB: bindings.d1({
				name: isPreview ? "guestbook-preview" : "guestbook",
				id: isPreview
					? "e6e5919e-1bde-43a1-953b-f177b43f3c90"
					: "b8ef61aa-75f4-45a4-a710-0323c0108edf",
			}),
			SESSION: bindings.kv({
				id: isPreview
					? "c6a569c7eeff436b90ff137aaffe2cae"
					: "91ec4a98a41c4208b236469cedf8b1bd",
				dev: {
					remote: true,
				},
			}),
			ASSETS: bindings.assets(),
		},
	},
}));
