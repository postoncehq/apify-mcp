/**
 * Streamable HTTP endpoint (/mcp) for the Apify Standby server.
 *
 * Every new session must carry a PostOnce API key, either in the
 * x-postonce-api-key header or the postonceApiKey query parameter.
 * The Authorization header belongs to Apify (your Apify token).
 */
import { randomUUID } from 'node:crypto';

import type { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { log } from 'apify';
import type { Request, Response } from 'express';
import express from 'express';

import { createProxyServer } from './mcp.js';

const sessions: Record<string, { transport: StreamableHTTPServerTransport; server: Server }> = {};

function jsonRpcError(res: Response, status: number, message: string) {
    res.status(status).json({ jsonrpc: '2.0', error: { code: -32000, message }, id: null });
}

function apiKeyFrom(req: Request): string | undefined {
    const header = req.headers['x-postonce-api-key'];
    const fromHeader = Array.isArray(header) ? header[0] : header;
    const fromQuery = typeof req.query.postonceApiKey === 'string' ? req.query.postonceApiKey : undefined;
    const key = (fromHeader || fromQuery || '').trim();
    return key || undefined;
}

async function handlePost(req: Request, res: Response) {
    const sessionId = req.headers['mcp-session-id'] as string | undefined;
    try {
        if (sessionId && sessions[sessionId]) {
            await sessions[sessionId].transport.handleRequest(req, res, req.body);
            return;
        }
        if (sessionId || !isInitializeRequest(req.body)) {
            jsonRpcError(res, 400, 'Bad Request: no valid session ID provided');
            return;
        }

        const apiKey = apiKeyFrom(req);
        if (!apiKey) {
            jsonRpcError(
                res,
                401,
                'Missing PostOnce API key. Send it in the x-postonce-api-key header. ' +
                    'Create one at https://postonce.to/dashboard/preferences?tab=api-keys',
            );
            return;
        }

        let server: Server;
        try {
            server = await createProxyServer(apiKey);
        } catch (error) {
            log.warning('Could not connect to PostOnce MCP', { error: String(error) });
            jsonRpcError(res, 401, 'Could not connect to PostOnce with this API key. Check that the key is valid.');
            return;
        }

        const transport: StreamableHTTPServerTransport = new StreamableHTTPServerTransport({
            sessionIdGenerator: () => randomUUID(),
            onsessioninitialized: (id) => {
                sessions[id] = { transport, server };
            },
        });
        transport.onclose = () => {
            const id = transport.sessionId;
            if (id && sessions[id]) delete sessions[id];
            server.close().catch(() => undefined);
        };

        await server.connect(transport);
        await transport.handleRequest(req, res, req.body);
    } catch (error) {
        log.error('Error handling MCP request', { error: String(error) });
        if (!res.headersSent) jsonRpcError(res, 500, 'Internal server error');
    }
}

async function handleSessionRequest(req: Request, res: Response) {
    const sessionId = req.headers['mcp-session-id'] as string | undefined;
    if (!sessionId || !sessions[sessionId]) {
        res.status(400).send('Invalid or missing session ID');
        return;
    }
    await sessions[sessionId].transport.handleRequest(req, res);
}

export function startServer({ serverPort }: { serverPort: number }) {
    const app = express();

    app.get('/', (req: Request, res: Response) => {
        if (req.headers['x-apify-container-server-readiness-probe']) {
            res.end('ok\n');
            return;
        }
        res.type('text/plain').send(
            'PostOnce MCP server. Connect an MCP client to /mcp with your PostOnce API key in the x-postonce-api-key header.\n',
        );
    });

    app.use(express.json({ limit: '4mb' }));
    app.post('/mcp', handlePost);
    app.get('/mcp', handleSessionRequest);
    app.delete('/mcp', handleSessionRequest);

    app.listen(serverPort, () => log.info(`PostOnce MCP proxy listening on port ${serverPort}`));

    process.on('SIGTERM', async () => {
        for (const id of Object.keys(sessions)) {
            await sessions[id].transport.close().catch(() => undefined);
        }
        process.exit(0);
    });
}
