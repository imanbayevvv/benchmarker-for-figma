// Runs several commands at once and stops them all on Ctrl+C.
// Example: node scripts/run-parallel.mjs "npm run dev -w server" "npm run dev -w plugin"
import { spawn } from "node:child_process";

const commands = process.argv.slice(2);

const children = commands.map((command) => {
  const child = spawn(command, { stdio: "inherit", shell: true });
  child.on("exit", (code) => {
    if (code !== 0 && code !== null) {
      console.error(`Command “${command}” exited with code ${code}`);
    }
  });
  return child;
});

const stopAll = () => {
  for (const child of children) child.kill();
  process.exit(0);
};
process.on("SIGINT", stopAll);
process.on("SIGTERM", stopAll);
