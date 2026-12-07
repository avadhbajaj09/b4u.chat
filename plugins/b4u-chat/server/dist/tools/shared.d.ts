import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
export declare function jsonResult(payload: unknown): CallToolResult;
export declare function errorResult(message: string): CallToolResult;
/**
 * Wrap a tool handler so any WacrmApiError becomes a clean, model-
 * readable error result and unexpected throws don't crash the server.
 */
export declare function handle<A>(fn: (args: A) => Promise<CallToolResult>): (args: A) => Promise<CallToolResult>;
