export declare const appConfig: (() => {
    port: number;
    env: string;
    corsOrigins: string[];
}) & import("@nestjs/config").ConfigFactoryKeyHost<{
    port: number;
    env: string;
    corsOrigins: string[];
}>;
export declare const databaseConfig: (() => {
    url: string;
    redisUrl: string;
}) & import("@nestjs/config").ConfigFactoryKeyHost<{
    url: string;
    redisUrl: string;
}>;
export declare const supabaseConfig: (() => {
    url: string;
    jwtSecret: string;
    serviceRoleKey: string;
    anonKey: string;
}) & import("@nestjs/config").ConfigFactoryKeyHost<{
    url: string;
    jwtSecret: string;
    serviceRoleKey: string;
    anonKey: string;
}>;
