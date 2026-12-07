export interface Config {
    baseUrl: string;
    apiKey: string;
    enableWrites: boolean;
    enableBroadcasts: boolean;
}
export declare function loadConfig(): Config;
