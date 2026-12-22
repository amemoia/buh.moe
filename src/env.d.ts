/// <reference types="unplugin-icons/types/astro" />
/// <reference types="@astrojs/cloudflare/types" />
/// <reference path="../worker-configuration.d.ts" />

declare namespace Cloudflare {
    interface Env {
        ADMIN_PASS: string;
        IP_BLOCK_SECRET: string;
    }
}
