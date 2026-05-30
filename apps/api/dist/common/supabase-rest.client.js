"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupabaseRestClient = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
let SupabaseRestClient = class SupabaseRestClient {
    constructor(config) {
        this.config = config;
        this.url = this.config.getOrThrow('SUPABASE_REST_URL');
        this.key = this.config.getOrThrow('SERVICE_ROLE_KEY');
    }
    makeHeaders(extra = {}) {
        return {
            'Authorization': `Bearer ${this.key}`,
            'apikey': this.key,
            'Content-Type': 'application/json',
            'Prefer': 'return=representation',
            ...extra,
        };
    }
    from(table) {
        return new QueryBuilder(this.url, this.makeHeaders(), table);
    }
    async rpc(fn, params = {}) {
        const res = await fetch(`${this.url}/rpc/${fn}`, {
            method: 'POST',
            headers: this.makeHeaders(),
            body: JSON.stringify(params),
        });
        const text = await res.text();
        if (!res.ok) {
            const err = text ? JSON.parse(text) : { message: res.statusText };
            return { data: null, error: err };
        }
        return { data: text ? JSON.parse(text) : null, error: null };
    }
};
exports.SupabaseRestClient = SupabaseRestClient;
exports.SupabaseRestClient = SupabaseRestClient = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], SupabaseRestClient);
class QueryBuilder {
    constructor(baseUrl, hdrs, table) {
        this.baseUrl = baseUrl;
        this.hdrs = hdrs;
        this.table = table;
        this.filters = [];
        this.selectFields = '*';
        this.orderCol = '';
        this.orderDir = 'asc';
        this.limitVal = '';
        this.isSingle = false;
        this._insertBody = null;
        this._updateBody = null;
        this._headOnly = false;
        this._rangeFrom = 0;
        this._isUpsert = false;
        this._doDelete = false;
    }
    select(fields = '*', opts) {
        this.selectFields = fields;
        if (opts?.head)
            this._headOnly = true;
        return this;
    }
    eq(col, val) { this.filters.push([col, `eq.${val}`]); return this; }
    neq(col, val) { this.filters.push([col, `neq.${val}`]); return this; }
    gt(col, val) { this.filters.push([col, `gt.${val}`]); return this; }
    gte(col, val) { this.filters.push([col, `gte.${val}`]); return this; }
    lt(col, val) { this.filters.push([col, `lt.${val}`]); return this; }
    lte(col, val) { this.filters.push([col, `lte.${val}`]); return this; }
    is(col, val) { this.filters.push([col, `is.${val}`]); return this; }
    in(col, vals) { this.filters.push([col, `in.(${vals.join(',')})`]); return this; }
    filter(col, op, val) { this.filters.push([col, `${op}.${val}`]); return this; }
    not(col, op, val) { this.filters.push([col, `not.${op}.${val}`]); return this; }
    or(conditions) { this.filters.push(['or', `(${conditions})`]); return this; }
    range(from, to) { this.limitVal = String(to - from + 1); this._rangeFrom = from; return this; }
    order(col, opts) {
        this.orderCol = col;
        this.orderDir = opts?.ascending === false ? 'desc' : 'asc';
        return this;
    }
    limit(n) { this.limitVal = String(n); return this; }
    single() { this.isSingle = true; return this; }
    insert(body) { this._insertBody = body; return this; }
    upsert(body) { this._insertBody = body; this._isUpsert = true; return this; }
    update(body) { this._updateBody = body; return this; }
    buildSelectUrl() {
        const params = new URLSearchParams();
        params.set('select', this.selectFields);
        for (const [col, val] of this.filters)
            params.append(col, val);
        if (this.orderCol)
            params.set('order', `${this.orderCol}.${this.orderDir}`);
        if (this.limitVal)
            params.set('limit', this.limitVal);
        if (this._rangeFrom > 0)
            params.set('offset', String(this._rangeFrom));
        return `${this.baseUrl}/${this.table}?${params.toString()}`;
    }
    buildFilterUrl() {
        const params = new URLSearchParams();
        for (const [col, val] of this.filters)
            params.append(col, val);
        const qs = params.toString();
        return `${this.baseUrl}/${this.table}${qs ? '?' + qs : ''}`;
    }
    resolveData(raw) {
        if (this.isSingle)
            return Array.isArray(raw) ? (raw[0] ?? null) : raw;
        return raw;
    }
    async safeJson(res) {
        const text = await res.text();
        return text ? JSON.parse(text) : null;
    }
    async then(cb) {
        try {
            if (this._doDelete) {
                cb(await this._executeDelete());
                return;
            }
            if (this._insertBody !== null) {
                const upsertHdrs = this._isUpsert
                    ? { ...this.hdrs, 'Prefer': 'return=representation,resolution=merge-duplicates' }
                    : this.hdrs;
                const res = await fetch(`${this.baseUrl}/${this.table}`, {
                    method: 'POST',
                    headers: upsertHdrs,
                    body: JSON.stringify(this._insertBody),
                });
                if (!res.ok) {
                    cb({ data: null, error: await this.safeJson(res) });
                    return;
                }
                cb({ data: this.resolveData(await this.safeJson(res)), error: null });
                return;
            }
            if (this._updateBody !== null) {
                const url = this.buildFilterUrl();
                const res = await fetch(url, {
                    method: 'PATCH',
                    headers: { ...this.hdrs, 'Prefer': 'return=representation' },
                    body: JSON.stringify(this._updateBody),
                });
                if (!res.ok) {
                    cb({ data: null, error: await this.safeJson(res) });
                    return;
                }
                cb({ data: this.resolveData(await this.safeJson(res)), error: null });
                return;
            }
            const hdrs = this._headOnly
                ? { ...this.hdrs, 'Prefer': 'count=exact' }
                : this.hdrs;
            const method = this._headOnly ? 'HEAD' : 'GET';
            const res = await fetch(this.buildSelectUrl(), { method, headers: hdrs });
            if (!res.ok) {
                cb({ data: null, error: await this.safeJson(res) });
                return;
            }
            const countHeader = res.headers.get('content-range');
            const count = countHeader ? parseInt(countHeader.split('/')[1] ?? '0') : undefined;
            if (this._headOnly) {
                cb({ data: null, error: null, count });
                return;
            }
            cb({ data: this.resolveData(await this.safeJson(res)), error: null, count });
        }
        catch (e) {
            cb({ data: null, error: e });
        }
    }
    delete() {
        this._doDelete = true;
        return this;
    }
    async _executeDelete() {
        const res = await fetch(this.buildFilterUrl(), { method: 'DELETE', headers: this.hdrs });
        if (!res.ok)
            return { data: null, error: await this.safeJson(res) };
        return { data: null, error: null };
    }
    async rpc(fn, params = {}) {
        const res = await fetch(`${this.baseUrl}/rpc/${fn}`, {
            method: 'POST',
            headers: this.hdrs,
            body: JSON.stringify(params),
        });
        const text = await res.text();
        if (!res.ok)
            return { data: null, error: text ? JSON.parse(text) : { message: res.statusText } };
        return { data: text ? JSON.parse(text) : null, error: null };
    }
}
//# sourceMappingURL=supabase-rest.client.js.map