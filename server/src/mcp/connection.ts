// Connection to a screen service's MCP server with browser sign-in.
// One instance per service: Mobbin, SCRN.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { UnauthorizedError } from "@modelcontextprotocol/sdk/client/auth.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { RateLimitError, UserFacingError } from "../errors";
import { t } from "../i18n";
import { BrowserOAuth } from "./oauth";
import { RateLimiter } from "./rateLimit";

export interface McpServiceSettings {
  /** Name for messages: “Mobbin”, “SCRN” */
  serviceName: string;
  url: string;
  /** Access file in the server folder, e.g. .mobbin-auth.json */
  storePath: string;
  /** Where the service returns after sign-in, e.g. /mobbin/callback */
  callbackPath: string;
  /** The service's request limit: more requests wait in a queue. Omit if there is no known limit. */
  maxRequestsPerMinute?: number;
}

export class McpService {
  private auth: BrowserOAuth | null = null;
  private client: Client | null = null;
  private pendingTransport: StreamableHTTPClientTransport | null = null;
  private readonly limiter: RateLimiter | null;
  /** Retry-After of the last “too many requests” answer, if the service sent the header */
  private retryAfterMs: number | null = null;

  constructor(readonly settings: McpServiceSettings) {
    this.limiter = settings.maxRequestsPerMinute ? new RateLimiter(settings.maxRequestsPerMinute) : null;
  }

  /** Called at server start: the return address after sign-in depends on the port. */
  configure(port: number): void {
    this.auth = new BrowserOAuth({ ...this.settings, port });
  }

  private getAuth(): BrowserOAuth {
    if (!this.auth) throw new Error(`${this.settings.serviceName} isn't configured: call configure() at server start`);
    return this.auth;
  }

  private newTransport(): StreamableHTTPClientTransport {
    return new StreamableHTTPClientTransport(new URL(this.settings.url), {
      authProvider: this.getAuth(),
      fetch: this.fetchRememberingRetryAfter,
    });
  }

  /** The SDK hides response headers from errors: remember Retry-After when the service answers 429 */
  private readonly fetchRememberingRetryAfter = async (url: string | URL, init?: RequestInit): Promise<Response> => {
    const response = await fetch(url, init);
    if (response.status === 429) this.retryAfterMs = parseRetryAfter(response.headers.get("retry-after"));
    return response;
  };

  private loginRequired(): UserFacingError {
    const name = this.settings.serviceName;
    return new UserFacingError(
      t.loginRequired(name),
      401,
      this.getAuth().pendingAuthUrl ?? undefined,
    );
  }

  private async connect(): Promise<Client> {
    if (this.client) return this.client;

    const transport = this.newTransport();
    const next = new Client({ name: "benchmarker", version: "0.1.0" });
    try {
      await next.connect(transport);
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        this.pendingTransport = transport;
        throw this.loginRequired();
      }
      console.error(`Couldn't connect to ${this.settings.serviceName}:`, error);
      throw new UserFacingError(
        t.connectFailed(this.settings.serviceName),
        503,
      );
    }
    this.client = next;
    return next;
  }

  /** Checks that sign-in is done. If not, throws an error with a sign-in link. */
  async ensureReady(): Promise<void> {
    await this.connect();
  }

  /**
   * Finishes sign-in: the service returned the user to our server with a code.
   * false — the state didn't match: the return address wasn't opened after our sign-in, the code is rejected.
   */
  async finishLogin(code: string, state: string | undefined): Promise<boolean> {
    if (!this.getAuth().checkState(state)) return false;
    const transport = this.pendingTransport ?? this.newTransport();
    await transport.finishAuth(code);
    this.pendingTransport = null;
    this.client = null;
    return true;
  }

  /**
   * Calls a tool and returns its answer as JSON:
   * from structuredContent or from text blocks.
   * Requests go through the service limit (a queue). If the service still says “too many requests”,
   * wait as long as it asks (Retry-After) or back off, and retry; after that — RateLimitError.
   */
  async callTool(name: string, args: Record<string, unknown>, timeoutMs = 60_000): Promise<unknown[]> {
    let waitedMs = 0;
    for (let attempt = 0; ; attempt += 1) {
      await this.limiter?.acquire();
      try {
        return await this.callToolOnce(name, args, timeoutMs);
      } catch (error) {
        if (!isRateLimited(error)) throw error;
        const waitMs = this.rateLimitWaitMs(error, attempt);
        if (waitedMs + waitMs > MAX_RATE_LIMIT_WAIT_MS) throw new RateLimitError(this.settings.serviceName);
        waitedMs += waitMs;
        console.warn(`${this.settings.serviceName} asked to slow down — retrying in ${Math.round(waitMs / 1000)} s`);
        this.limiter?.pauseFor(waitMs);
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
    }
  }

  /** How long to wait before the retry: the Retry-After header, then “Retry in 18s” in the text, then a back-off */
  private rateLimitWaitMs(error: unknown, attempt: number): number {
    const fromHeader = this.retryAfterMs;
    this.retryAfterMs = null;
    if (fromHeader !== null) return fromHeader;
    const text = error instanceof Error ? error.message : String(error);
    const match = /retry in (\d+)\s*s/i.exec(text);
    if (match) return (Number(match[1]) + 1) * 1000;
    return 5000 * 2 ** attempt;
  }

  private async callToolOnce(name: string, args: Record<string, unknown>, timeoutMs: number): Promise<unknown[]> {
    const client = await this.connect();
    let result;
    try {
      result = await client.callTool({ name, arguments: args }, undefined, { timeout: timeoutMs });
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        this.client = null;
        throw this.loginRequired();
      }
      throw error;
    }

    const blocks = Array.isArray(result.content) ? result.content : [];
    const texts = blocks.flatMap((block: unknown) =>
      typeof block === "object" && block !== null && "text" in block && typeof block.text === "string"
        ? [block.text]
        : [],
    );
    if (result.isError) {
      throw new Error(`${this.settings.serviceName} returned an error (${name}): ${texts.join(" ").slice(0, 300)}`);
    }
    // Return all answer variants: the caller checks them with its own schema
    return [result.structuredContent, ...texts.map(tryParseJson)].filter(
      (candidate) => candidate !== null && candidate !== undefined,
    );
  }
}

/** Total time to wait for one call if the service asks to slow down */
const MAX_RATE_LIMIT_WAIT_MS = 45_000;

/** The service answered “too many requests” (HTTP 429, or the same in the text) */
function isRateLimited(error: unknown): boolean {
  if (typeof error === "object" && error !== null && "code" in error && error.code === 429) return true;
  const text = error instanceof Error ? error.message : String(error);
  return /rate.?limit|too many requests|\b429\b/i.test(text);
}

/** Retry-After is seconds or a date; null — no usable header */
function parseRetryAfter(header: string | null): number | null {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds) * 1000;
  const date = Date.parse(header);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}

function tryParseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
