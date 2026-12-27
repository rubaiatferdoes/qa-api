export declare const SAMPLE_TOKEN: string;
export declare function startSampleServer(port?: number): Promise<{ url: string; close: () => Promise<void> }>;
