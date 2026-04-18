# Baby Companion Webhook

Cloudflare Workers template for receiving [Baby Companion](https://github.com/murdawkmedia/baby-companion) bridge events.

The bridge Android app POSTs one JSON body per watch event to any URL you configure. This Worker is a starting point for that endpoint — it authenticates the request, writes the event to KV for inspection, and has commented-out snippets showing how to fan out to Google Sheets, Notion, Airtable, or anywhere else.

## Event shape

```json
{
  "protocol_version": 1,
  "event_id": 42,
  "event_type": "nursing",
  "timestamp": 1760000000,
  "duration_s": 600,
  "field_a": 0,
  "field_b": 0
}
```

`event_type` is one of: `nursing | formula | milestone | diaper | sleep | medication | colic | contraction`. Field semantics per type live in the bridge repo's `PROTOCOL.md`.

## Setup

```bash
# 1. Install
npm install

# 2. Create the KV namespace for event inspection
npx wrangler kv:namespace create events
# Copy the id it prints into wrangler.toml (replace REPLACE_ME_WITH_KV_ID)

# 3. (Optional) Set a bearer token so random traffic can't POST events
npx wrangler secret put WEBHOOK_BEARER
# Enter a value; the bridge's Webhook Config screen stores the same value.

# 4. Deploy
npx wrangler deploy
```

Point the bridge app at `https://baby-companion-webhook.<you>.workers.dev/webhook` and you're live.

## Customization

Open `src/index.ts` — the bottom of the handler has three commented examples (Google Sheets via Apps Script, Notion database, Airtable). Uncomment whichever you want, set the referenced secrets with `wrangler secret put ...`, and redeploy.

The KV store is there whether you add a fan-out or not, so you always have a browsable record of events for debugging via the Cloudflare dashboard.

## License

MIT. Fork, tweak, ship.
