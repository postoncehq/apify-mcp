/**
 * PostOnce MCP server on Apify.
 *
 * Runs in Apify Standby mode and proxies every MCP session to PostOnce's
 * remote MCP server (https://postonce.to/mcp). Each user brings their own
 * PostOnce API key; it is forwarded per session and never stored.
 */
import { Actor, log } from 'apify';

import { startServer } from './server.js';

const STANDBY_MODE = process.env.APIFY_META_ORIGIN === 'STANDBY';
const SERVER_PORT = parseInt(process.env.ACTOR_WEB_SERVER_PORT || '3001', 10);

await Actor.init();

if (!STANDBY_MODE) {
    const msg =
        'This Actor is an MCP server. Connect your MCP client to the Standby URL ending in /mcp ' +
        'and send your PostOnce API key in the x-postonce-api-key header. See the README.';
    log.info(msg);
    await Actor.exit({ statusMessage: msg });
}

startServer({ serverPort: SERVER_PORT });
