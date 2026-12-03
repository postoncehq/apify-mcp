# PostOnce MCP: crosspost and autopost to every social network

Crosspost and autopost from Claude, Cursor, ChatGPT or any MCP client. One request publishes native posts to Instagram, TikTok, YouTube, LinkedIn, X, Facebook, Threads, Bluesky and Pinterest (plus Farcaster, Nostr and Telegram). Autopost workflows repost every new video from one account to the others.

This Actor runs in Apify Standby mode and forwards each MCP session to [PostOnce](https://postonce.to)'s remote MCP server. You bring your own PostOnce API key. The Actor itself is free; PostOnce usage follows your PostOnce plan.

## What your agent can do

- List your connected social accounts
- Crosspost a post (text, images or video) to several accounts now or at a set time
- Create, update and publish drafts
- Upload media and check post status and analytics
- Create autopost workflows that repost new videos from one account to the others

## Connect

1. Create a PostOnce API key at [postonce.to/dashboard/preferences?tab=api-keys](https://postonce.to/dashboard/preferences?tab=api-keys) (free trial and every paid plan).
2. Point your MCP client at the Standby URL of this Actor, ending in `/mcp`.
3. Send two headers:
   - `Authorization: Bearer <your Apify API token>` (Apify's access to the Actor)
   - `x-postonce-api-key: <your PostOnce API key>` (PostOnce access)

Example client config:

```json
{
  "mcpServers": {
    "postonce": {
      "url": "https://postonce--postonce-mcp.apify.actor/mcp",
      "headers": {
        "Authorization": "Bearer <APIFY_TOKEN>",
        "x-postonce-api-key": "<POSTONCE_API_KEY>"
      }
    }
  }
}
```

If your client cannot set custom headers, add `?postonceApiKey=<POSTONCE_API_KEY>` to the URL instead.

## Prefer to connect directly?

PostOnce also runs its own remote MCP server at `https://postonce.to/mcp` (streamable HTTP, OAuth or Bearer key), and a local one with `npx -y @postonce/mcp` (set `POSTONCE_API_KEY`). Docs: [docs.postonce.to](https://docs.postonce.to).

## Privacy

Your PostOnce key is only forwarded to `https://postonce.to/mcp` for the session and is never stored or logged. See the [PostOnce privacy policy](https://postonce.to/privacy-policy) and [terms](https://postonce.to/tos).

## Support

nigel@postonce.to
