import { AsyncLocalStorage } from 'node:async_hooks';
import { performance } from 'node:perf_hooks';
import { prisma } from '../../database/prisma';

type Context = { guildId: string; entryPoint: string };
type Usage = { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number };
export type AiAttempt = Context & {
    model: string;
    durationMs: number;
    error: string | null;
    inputTokens: number | null;
    outputTokens: number | null;
    totalTokens: number | null;
};

const context = new AsyncLocalStorage<Context | undefined>();

export function withDiscordAiContext<T>(guildId: string | null, entryPoint: string, run: () => T): T {
    return context.run(guildId ? { guildId, entryPoint } : undefined, run);
}

function errorCode(error: unknown): string {
    const value = error as { status?: unknown; response?: { status?: unknown }; name?: string } | null;
    const status = Number(value?.status ?? value?.response?.status);
    if (status === 429) return 'quota';
    if (status === 408 || status === 504 || value?.name === 'TimeoutError') return 'timeout';
    if (status === 401 || status === 403) return 'access';
    if (status === 404) return 'model_unavailable';
    if (status === 400) return 'invalid_request';
    if (status >= 500 && status <= 599) return 'provider';
    return 'other';
}

function tokenCount(value: unknown): number | null {
    return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 2147483647 ? value : null;
}

let lastWriteWarning = -Infinity;
const persist = (data: AiAttempt) => prisma.discordAiAttempt.create({ data });

export async function measureAiAttempt<T>(
    model: string, run: () => Promise<T>, save: (row: AiAttempt) => Promise<unknown> = persist,
): Promise<T> {
    const scope = context.getStore();
    if (!scope) return run();
    const started = performance.now();
    let usage: Usage | undefined;
    let error: string | null = null;
    try {
        const result = await run();
        const value = result as { usageMetadata?: Usage; response?: { usageMetadata?: Usage }; data?: { usageMetadata?: Usage } } | null;
        usage = value?.usageMetadata ?? value?.response?.usageMetadata ?? value?.data?.usageMetadata;
        return result;
    } catch (cause) {
        error = errorCode(cause);
        throw cause;
    } finally {
        try {
            await save({
                ...scope, model: model.replace(/^models\//, ''), durationMs: Math.round(performance.now() - started), error,
                inputTokens: tokenCount(usage?.promptTokenCount), outputTokens: tokenCount(usage?.candidatesTokenCount),
                totalTokens: tokenCount(usage?.totalTokenCount),
            });
        } catch {
            if (performance.now() - lastWriteWarning >= 60_000) {
                lastWriteWarning = performance.now();
                console.warn('[Discord AI usage] Could not record a Gemini attempt.');
            }
        }
    }
}

function metrics(rows: AiAttempt[]) {
    const latencies = rows.map(row => row.durationMs).sort((a, b) => a - b);
    const tokenTotal = (key: 'inputTokens' | 'outputTokens' | 'totalTokens') => {
        const known = rows.flatMap(row => row[key] === null ? [] : [row[key]]);
        return known.length ? known.reduce((sum, value) => sum + value, 0) : null;
    };
    return {
        calls: rows.length,
        failures: rows.filter(row => row.error !== null).length,
        averageMs: rows.length ? Math.round(latencies.reduce((sum, value) => sum + value, 0) / rows.length) : null,
        p95Ms: latencies[Math.ceil(latencies.length * .95) - 1] ?? null,
        inputTokens: tokenTotal('inputTokens'),
        outputTokens: tokenTotal('outputTokens'),
        totalTokens: tokenTotal('totalTokens'),
        tokenSamples: rows.filter(row => row.totalTokens !== null).length,
    };
}

function errors(rows: AiAttempt[]) {
    const totals = new Map<string, number>();
    for (const { error } of rows) if (error) totals.set(error, (totals.get(error) ?? 0) + 1);
    return [...totals].map(([error, count]) => ({ error, count })).sort((a, b) => b.count - a.count);
}

function grouped(rows: AiAttempt[], key: 'guildId' | 'model' | 'entryPoint') {
    const groups = new Map<string, AiAttempt[]>();
    for (const row of rows) {
        const group = groups.get(row[key]);
        if (group) group.push(row);
        else groups.set(row[key], [row]);
    }
    return [...groups].map(([key, group]) => ({ key, ...metrics(group), errors: errors(group) }))
        .sort((a, b) => b.failures - a.failures || b.calls - a.calls || a.key.localeCompare(b.key));
}

export function summarizeAiAttempts(rows: AiAttempt[]) {
    return { total: metrics(rows), guilds: grouped(rows, 'guildId'), models: grouped(rows, 'model'),
        features: grouped(rows, 'entryPoint'), errors: errors(rows) };
}
