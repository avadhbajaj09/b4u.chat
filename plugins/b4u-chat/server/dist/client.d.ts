import type { Config } from './config.js';
/** A structured error from the wacrm API envelope (`{ error: { code, message } }`). */
export declare class WacrmApiError extends Error {
    readonly status: number;
    readonly code: string;
    constructor(status: number, code: string, message: string);
}
export interface Paginated<T> {
    data: T[];
    next_cursor: string | null;
}
export declare class WacrmClient {
    private readonly baseUrl;
    private readonly apiKey;
    constructor(config: Pick<Config, 'baseUrl' | 'apiKey'>);
    private request;
    private list;
    me(): Promise<{
        data: unknown;
    }>;
    sendMessage(body: unknown): Promise<{
        data: unknown;
    }>;
    listContacts(query: {
        limit?: number;
        cursor?: string;
        search?: string;
        tag?: string;
    }): Promise<Paginated<unknown>>;
    getContact(id: string): Promise<{
        data: unknown;
    }>;
    createContact(body: unknown): Promise<{
        data: unknown;
    }>;
    updateContact(id: string, body: unknown): Promise<{
        data: unknown;
    }>;
    listConversations(query: {
        limit?: number;
        cursor?: string;
        status?: string;
        contact_id?: string;
    }): Promise<Paginated<unknown>>;
    getConversation(id: string): Promise<{
        data: unknown;
    }>;
    listConversationMessages(id: string, query: {
        limit?: number;
        cursor?: string;
    }): Promise<Paginated<unknown>>;
    listTemplates(query: {
        name?: string;
        status?: string;
    }): Promise<{
        data: unknown;
    }>;
    createTemplate(body: unknown): Promise<{
        data: unknown;
    }>;
    sendBroadcast(body: unknown): Promise<{
        data: unknown;
    }>;
    getBroadcast(id: string): Promise<{
        data: unknown;
    }>;
}
