// Pages where the screen services (Mobbin, SCRN) return the user after sign-in.
import { Hono } from "hono";
import type { McpService } from "../mcp/connection";
import { config } from "../config";
import { t } from "../i18n";

function page(title: string, text: string): string {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title>
<body style="font: 16px/1.5 system-ui, sans-serif; max-width: 480px; margin: 80px auto; padding: 0 16px;">
<h1 style="font-size: 22px;">${title}</h1><p>${text}</p></body></html>`;
}

export function authCallbackRoute(services: McpService[]): Hono {
  const route = new Hono();
  for (const service of services) {
    const name = service.settings.serviceName;
    route.get(service.settings.callbackPath, async (c) => {
      const code = c.req.query("code");
      if (!code) {
        return c.html(
          page(t.loginFailedTitle(name), t.loginNoCode(name)),
          400,
        );
      }
      let accepted: boolean;
      try {
        accepted = await service.finishLogin(code, c.req.query("state"));
      } catch (error) {
        console.error(`Couldn't finish sign-in to ${name}:`, error);
        return c.html(page(t.loginFailedTitle(name), t.loginError), 500);
      }
      if (!accepted) {
        console.warn(`Sign-in to ${name} rejected: state mismatch.`);
        return c.html(
          page(t.loginFailedTitle(name), t.loginStale),
          400,
        );
      }
      console.log(`Signed in to ${name}.`);
      return c.html(
        page(t.loginDoneTitle(name), t.loginDoneText),
      );
    });
  }
  return route;
}
