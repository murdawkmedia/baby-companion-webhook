/**
 * Baby Companion Webhook — Cloudflare Worker template.
 *
 * Receives one POST per watch event from the bridge app, validates the
 * optional bearer, writes to KV for inspection, and (commented below)
 * shows example fan-outs to Google Sheets / Notion / Airtable.
 *
 * Clone, customize, deploy:
 *   wrangler kv:namespace create events
 *   # paste the id back into wrangler.toml
 *   wrangler secret put WEBHOOK_BEARER  # optional
 *   wrangler deploy
 *
 * Then in the bridge app's Webhook Config screen, set the URL to
 * your worker (e.g. https://baby-companion-webhook.<you>.workers.dev/webhook)
 * and the bearer to whatever you stored in WEBHOOK_BEARER.
 */

export interface Env {
	EVENTS_KV: KVNamespace;
	WEBHOOK_BEARER?: string;
}

/** Matches WebhookPayload.kt in the bridge repo (adapters/.../webhook). */
interface BridgeEventPayload {
	protocol_version: number;
	event_id: number;
	event_type:
		| "nursing"
		| "formula"
		| "milestone"
		| "diaper"
		| "sleep"
		| "medication"
		| "colic"
		| "contraction";
	timestamp: number;
	duration_s: number;
	field_a: number;
	field_b: number;
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);

		// Health check
		if (request.method === "GET" && url.pathname === "/") {
			return new Response("baby-companion-webhook is alive\n", {
				status: 200,
				headers: { "content-type": "text/plain" },
			});
		}

		if (request.method !== "POST" || url.pathname !== "/webhook") {
			return new Response("Not found\n", { status: 404 });
		}

		// Optional bearer check. If WEBHOOK_BEARER is unset, auth is disabled.
		if (env.WEBHOOK_BEARER) {
			const auth = request.headers.get("authorization") ?? "";
			const expected = `Bearer ${env.WEBHOOK_BEARER}`;
			if (auth !== expected) {
				return new Response("Unauthorized\n", { status: 401 });
			}
		}

		let event: BridgeEventPayload;
		try {
			event = (await request.json()) as BridgeEventPayload;
		} catch {
			return new Response("Malformed JSON\n", { status: 400 });
		}

		if (typeof event.event_id !== "number" || typeof event.event_type !== "string") {
			return new Response("Missing required fields\n", { status: 400 });
		}

		// Write to KV so you can browse recent events in the CF dashboard.
		const key = `${event.event_id.toString().padStart(10, "0")}`;
		await env.EVENTS_KV.put(key, JSON.stringify(event), {
			// 90 days is plenty for debugging; feel free to reduce or remove.
			expirationTtl: 90 * 24 * 3600,
		});

		// --- Your custom routing goes below ---------------------------------
		// Uncomment the snippet you want. Each expects you to set the
		// relevant secret(s) via `wrangler secret put <NAME>`.

		// Example 1: Google Sheets via Apps Script web app.
		// await fetch(env.SHEETS_WEB_APP_URL!, { method: "POST", body: JSON.stringify(event) });

		// Example 2: Notion database row.
		// await fetch("https://api.notion.com/v1/pages", {
		//   method: "POST",
		//   headers: {
		//     authorization: `Bearer ${env.NOTION_TOKEN}`,
		//     "notion-version": "2022-06-28",
		//     "content-type": "application/json",
		//   },
		//   body: JSON.stringify({
		//     parent: { database_id: env.NOTION_DB_ID },
		//     properties: {
		//       Type: { select: { name: event.event_type } },
		//       Timestamp: { date: { start: new Date(event.timestamp * 1000).toISOString() } },
		//       "Duration (s)": { number: event.duration_s },
		//     },
		//   }),
		// });

		// Example 3: Airtable row.
		// await fetch(`https://api.airtable.com/v0/${env.AIRTABLE_BASE}/${env.AIRTABLE_TABLE}`, {
		//   method: "POST",
		//   headers: {
		//     authorization: `Bearer ${env.AIRTABLE_TOKEN}`,
		//     "content-type": "application/json",
		//   },
		//   body: JSON.stringify({ records: [{ fields: event }] }),
		// });

		return new Response("accepted\n", { status: 202 });
	},
};
