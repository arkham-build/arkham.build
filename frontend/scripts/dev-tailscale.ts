import { execFileSync } from "node:child_process";
import { createServer } from "vite";
import { z } from "zod";

const TailscaleStatusSchema = z.object({
  BackendState: z.literal("Running"),
  Self: z.object({ DNSName: z.hostname() }),
});

function getTailscaleHostname(): string {
  try {
    const status = execFileSync(
      "tailscale",
      ["status", "--json", "--peers=false"],
      {
        encoding: "utf8",
        stdio: "pipe",
        timeout: 5000,
      },
    );
    const { Self } = TailscaleStatusSchema.parse(JSON.parse(status));
    return Self.DNSName.replace(/\.$/, "");
  } catch (cause) {
    throw new Error(
      "Cannot get the Tailscale hostname. Connect to Tailscale and check `tailscale status`.",
      { cause },
    );
  }
}

const hostname = getTailscaleHostname();
const api = "http://127.0.0.1:8686";
const server = await createServer({
  cacheDir: "node_modules/.vite-tailscale",
  define: { "import.meta.env.VITE_API_URL": "window.location.origin" },
  server: {
    host: "127.0.0.1",
    strictPort: true,
    allowedHosts: [hostname],
    proxy: {
      "/v1/": api,
      "/v2/": api,
      "/auth/arkhamdb": api,
      "/auth/callback": api,
    },
  },
});

await server.listen();
server.printUrls();
console.info(`  Tailscale  https://${hostname}/`);
server.bindCLIShortcuts({ print: true });
