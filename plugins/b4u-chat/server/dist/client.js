// ============================================================
// wacrm public API client.
//
// A thin wrapper over the `/api/v1` REST surface. It attaches the
// bearer key, unwraps the `{ data }` / `{ error }` envelope, and
// turns API failures into a typed WacrmApiError the tools can render
// cleanly. Nothing here knows about MCP — it's just the CRM API.
// ============================================================
/** A structured error from the wacrm API envelope (`{ error: { code, message } }`). */
export class WacrmApiError extends Error {
    status;
    code;
    constructor(status, code, message) {
        super(message);
        this.name = 'WacrmApiError';
        this.status = status;
        this.code = code;
    }
}
export class WacrmClient {
    baseUrl;
    apiKey;
    constructor(config) {
        this.baseUrl = config.baseUrl;
        this.apiKey = config.apiKey;
    }
    async request(method, path, options = {}) {
        const url = new URL(`${this.baseUrl}/api/v1${path}`);
        if (options.query) {
            for (const [key, value] of Object.entries(options.query)) {
                if (value !== undefined && value !== null && value !== '') {
                    url.searchParams.set(key, String(value));
                }
            }
        }
        const headers = {
            Authorization: `Bearer ${this.apiKey}`,
            Accept: 'application/json',
        };
        if (options.body !== undefined) {
            headers['Content-Type'] = 'application/json';
        }
        let res;
        try {
            res = await fetch(url, {
                method,
                headers,
                body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
            });
        }
        catch (err) {
            throw new WacrmApiError(0, 'network_error', `Could not reach wacrm at ${this.baseUrl}: ${err.message}`);
        }
        // 429s carry a Retry-After we surface to the model.
        let payload = undefined;
        const text = await res.text();
        if (text) {
            try {
                payload = JSON.parse(text);
            }
            catch {
                // Non-JSON body (e.g. an upstream proxy error page).
                if (!res.ok) {
                    throw new WacrmApiError(res.status, 'internal', text.slice(0, 500));
                }
            }
        }
        if (!res.ok) {
            const envelope = payload;
            const code = envelope?.error?.code ?? 'internal';
            let message = envelope?.error?.message ?? `Request failed with status ${res.status}`;
            if (res.status === 429) {
                const retryAfter = res.headers.get('Retry-After');
                if (retryAfter)
                    message += ` (retry after ${retryAfter}s)`;
            }
            throw new WacrmApiError(res.status, code, message);
        }
        const envelope = payload;
        return { data: envelope.data, meta: envelope.meta };
    }
    async list(path, query) {
        const res = await this.request('GET', path, { query });
        return { data: res.data, next_cursor: res.meta?.next_cursor ?? null };
    }
    // --- Identity -----------------------------------------------------
    me() {
        return this.request('GET', '/me');
    }
    // --- Messages -----------------------------------------------------
    sendMessage(body) {
        return this.request('POST', '/messages', { body });
    }
    // --- Contacts -----------------------------------------------------
    listContacts(query) {
        return this.list('/contacts', query);
    }
    getContact(id) {
        return this.request('GET', `/contacts/${encodeURIComponent(id)}`);
    }
    createContact(body) {
        return this.request('POST', '/contacts', { body });
    }
    updateContact(id, body) {
        return this.request('PATCH', `/contacts/${encodeURIComponent(id)}`, { body });
    }
    // --- Conversations ------------------------------------------------
    listConversations(query) {
        return this.list('/conversations', query);
    }
    getConversation(id) {
        return this.request('GET', `/conversations/${encodeURIComponent(id)}`);
    }
    listConversationMessages(id, query) {
        return this.list(`/conversations/${encodeURIComponent(id)}/messages`, query);
    }
    listTemplates(query) {
        return this.request('GET', '/templates', { query });
    }
    createTemplate(body) {
        return this.request('POST', '/templates', { body });
    }
    // --- Broadcasts ---------------------------------------------------
    sendBroadcast(body) {
        return this.request('POST', '/broadcasts', { body });
    }
    getBroadcast(id) {
        return this.request('GET', `/broadcasts/${encodeURIComponent(id)}`);
    }
}
//# sourceMappingURL=client.js.map