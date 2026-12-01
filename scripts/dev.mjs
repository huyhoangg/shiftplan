import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

if (!existsSync(".venv/bin/python")) {
  console.error(
    "Set up Python first: python3 -m venv .venv && .venv/bin/pip install -r requirements.txt",
  );
  process.exit(1);
}
const children = [
  spawn(
    ".venv/bin/python",
    [
      "-m",
      "uvicorn",
      "backend.app:app",
      "--host",
      "127.0.0.1",
      "--port",
      process.env.SHIFTPLAN_API_PORT || "8000",
      "--reload",
      "--reload-dir",
      "backend",
    ],
    { stdio: "inherit" },
  ),
  spawn(
    process.execPath,
    ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1"],
    { stdio: "inherit" },
  ),
];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill("SIGTERM");
  process.exitCode = code;
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop());
for (const child of children) {
  child.on("error", (error) => {
    console.error(error.message);
    stop(1);
  });
  child.on("exit", (code) => stop(code ?? 0));
}
