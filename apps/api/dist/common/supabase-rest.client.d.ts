import { ConfigService } from '@nestjs/config';
export declare class SupabaseRestClient {
    private readonly config;
    private readonly url;
    private readonly key;
    constructor(config: ConfigService);
    private makeHeaders;
    from(table: string): QueryBuilder;
    rpc(fn: string, params?: Record<string, unknown>): Promise<{
        data: any;
        error: any;
    } | {
        data: any;
        error: any;
    }>;
}
declare class QueryBuilder {
    private readonly baseUrl;
    private readonly hdrs;
    private readonly table;
    private filters;
    private selectFields;
    private orderCol;
    private orderDir;
    private limitVal;
    private isSingle;
    private _insertBody;
    private _updateBody;
    constructor(baseUrl: string, hdrs: Record<string, string>, table: string);
    private _headOnly;
    select(fields?: string, opts?: {
        count?: string;
        head?: boolean;
    }): this;
    eq(col: string, val: unknown): this;
    neq(col: string, val: unknown): this;
    gt(col: string, val: unknown): this;
    gte(col: string, val: unknown): this;
    lt(col: string, val: unknown): this;
    lte(col: string, val: unknown): this;
    is(col: string, val: unknown): this;
    in(col: string, vals: unknown[]): this;
    filter(col: string, op: string, val: unknown): this;
    not(col: string, op: string, val: unknown): this;
    or(conditions: string): this;
    range(from: number, to: number): this;
    private _rangeFrom;
    order(col: string, opts?: {
        ascending?: boolean;
    }): this;
    limit(n: number): this;
    single(): this;
    insert(body: unknown): this;
    upsert(body: unknown): this;
    private _isUpsert;
    update(body: unknown): this;
    private buildSelectUrl;
    private buildFilterUrl;
    private resolveData;
    private safeJson;
    then(cb: (result: {
        data: any;
        error: any;
        count?: number;
    }) => void): Promise<void>;
    private _doDelete;
    delete(): this;
    _executeDelete(): Promise<{
        data: any;
        error: any;
    }>;
    rpc(fn: string, params?: Record<string, unknown>): Promise<{
        data: any;
        error: any;
    } | {
        data: any;
        error: any;
    }>;
}
export {};
