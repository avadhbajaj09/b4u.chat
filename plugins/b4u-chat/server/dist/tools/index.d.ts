import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { WacrmClient } from '../client.js';
import type { Config } from '../config.js';
export declare function registerTools(server: McpServer, client: WacrmClient, config: Config): string[];
