/**
 * Builds an MCP server for one client session that forwards every request
 * and notification to PostOnce's remote MCP server, authenticated with the
 * caller's own PostOnce API key.
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { DEFAULT_REQUEST_TIMEOUT_MSEC } from '@modelcontextprotocol/sdk/shared/protocol.js';
import {
    ClientNotificationSchema,
    ClientRequestSchema,
    ResultSchema,
    ServerNotificationSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { log } from 'apify';

export const POSTONCE_MCP_URL = process.env.POSTONCE_MCP_URL || 'https://postonce.to/mcp';

async function connectUpstream(apiKey: string): Promise<Client> {
    const transport = new StreamableHTTPClientTransport(new URL(POSTONCE_MCP_URL), {
        requestInit: {
            headers: { Authorization: `Bearer ${apiKey}` },
        },
    });
    const client = new Client({ name: 'postonce-apify-proxy', version: '1.0.0' });
    await client.connect(transport);
    return client;
}

export async function createProxyServer(apiKey: string): Promise<Server> {
    const upstream = await connectUpstream(apiKey);
    const info = upstream.getServerVersion();

    const server = new Server(
        { name: info?.name || 'postonce', version: info?.version || '1.0.0' },
        { capabilities: upstream.getServerCapabilities() || { tools: {} }, instructions: upstream.getInstructions() },
    );

    for (const schema of ClientRequestSchema.options) {
        const method = schema.shape.method.value;
        if (method === 'initialize') continue; // answered by this server from the upstream capabilities
        try {
            server.setRequestHandler(schema, async (req) =>
                upstream.request(req, ResultSchema, { timeout: DEFAULT_REQUEST_TIMEOUT_MSEC * 3 }),
            );
        } catch {
            // The upstream server does not advertise this capability, so the method is not exposed.
        }
    }

    for (const schema of ClientNotificationSchema.options) {
        const method = schema.shape.method.value;
        if (method === 'notifications/initialized') continue;
        server.setNotificationHandler(schema, async (notification) => {
            await upstream.notification(notification);
        });
    }

    for (const schema of ServerNotificationSchema.options) {
        upstream.setNotificationHandler(schema, async (notification) => {
            await server.notification(notification);
        });
    }

    server.onclose = () => {
        upstream.close().catch((error) => log.warning('Error closing upstream client', { error: String(error) }));
    };

    return server;
}
