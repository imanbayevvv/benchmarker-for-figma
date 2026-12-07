// Sign-in to a screen service (Mobbin, SCRN) in the browser (OAuth). They have no API keys:
// on first run the sign-in page opens, and the access received is saved
// to server/.<service>-auth.json. These files are secret, they are in .gitignore.

import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import type {
  OAuthClientInformationMixed,
  OAuthClientMetadata,
  OAuthTokens,
} from "@modelcontextprotocol/sdk/shared/auth.js";

interface Store {
  client?: OAuthClientInformationMixed;
  tokens?: OAuthTokens;
  codeVerifier?: string;
  /** Random sign-in state: the service returns it in the URL, it proves we started the sign-in */
  state?: string;
}

export interface OAuthSettings {
  /** Service name for messages: “Mobbin”, “SCRN” */
  serviceName: string;
  /** File where access is stored, relative to the server folder */
  storePath: string;
  /** Address on our server where the service returns after sign-in */
  callbackPath: string;
  port: number;
}

function openInBrowser(url: string): void {
  // Without a shell, so & in the URL isn't parsed as a command separator
  const [command, args] =
    process.platform === "win32"
      ? ["rundll32", ["url.dll,FileProtocolHandler", url]]
      : process.platform === "darwin"
        ? ["open", [url]]
        : ["xdg-open", [url]];
  try {
    spawn(command, args, { stdio: "ignore", detached: true }).on("error", () => undefined).unref();
  } catch {
    // Didn't open — the plugin and the terminal show the link anyway
  }
}

export class BrowserOAuth implements OAuthClientProvider {
  /** Sign-in page link, if sign-in isn't done yet */
  pendingAuthUrl: string | null = null;

  constructor(private readonly settings: OAuthSettings) {}

  private load(): Store {
    if (!existsSync(this.settings.storePath)) return {};
    try {
      return JSON.parse(readFileSync(this.settings.storePath, "utf8")) as Store;
    } catch {
      return {};
    }
  }

  private save(store: Store): void {
    writeFileSync(this.settings.storePath, JSON.stringify(store, null, 2), "utf8");
  }

  get redirectUrl(): string {
    return `http://localhost:${this.settings.port}${this.settings.callbackPath}`;
  }

  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: "Benchmarker (Figma plugin)",
      redirect_uris: [this.redirectUrl],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    };
  }

  clientInformation(): OAuthClientInformationMixed | undefined {
    const store = this.load();
    // A registration with another return address (the server changed port) is only good for refreshing
    // access already received. For a new sign-in return nothing — the SDK registers the client again.
    if (!store.tokens && store.client && !this.matchesRedirect(store.client)) return undefined;
    return store.client;
  }

  private matchesRedirect(client: OAuthClientInformationMixed): boolean {
    const uris: unknown = "redirect_uris" in client ? client.redirect_uris : undefined;
    return !Array.isArray(uris) || uris.includes(this.redirectUrl);
  }

  saveClientInformation(client: OAuthClientInformationMixed): void {
    this.save({ ...this.load(), client });
  }

  tokens(): OAuthTokens | undefined {
    return this.load().tokens;
  }

  saveTokens(tokens: OAuthTokens): void {
    this.pendingAuthUrl = null;
    this.save({ ...this.load(), tokens });
  }

  redirectToAuthorization(authorizationUrl: URL): void {
    this.pendingAuthUrl = authorizationUrl.toString();
    console.log(`Sign in to ${this.settings.serviceName}. Open in your browser:\n${this.pendingAuthUrl}`);
    openInBrowser(this.pendingAuthUrl);
  }

  state(): string {
    const state = randomBytes(16).toString("hex");
    this.save({ ...this.load(), state });
    return state;
  }

  /** Whether the state in the return URL matches the one sent to the sign-in page. The state is one-time. */
  checkState(state: string | undefined): boolean {
    const { state: expected, ...rest } = this.load();
    this.save(rest);
    return Boolean(expected) && state === expected;
  }

  saveCodeVerifier(codeVerifier: string): void {
    this.save({ ...this.load(), codeVerifier });
  }

  codeVerifier(): string {
    const verifier = this.load().codeVerifier;
    if (!verifier) throw new Error(`Sign-in to ${this.settings.serviceName} wasn't started`);
    return verifier;
  }

  invalidateCredentials(scope: "all" | "client" | "tokens" | "verifier" | "discovery"): void {
    const store = this.load();
    if (scope === "all" || scope === "client") delete store.client;
    if (scope === "all" || scope === "tokens") delete store.tokens;
    if (scope === "all" || scope === "verifier") delete store.codeVerifier;
    this.save(store);
  }
}
