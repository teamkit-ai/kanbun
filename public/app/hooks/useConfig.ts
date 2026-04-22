import { useEffect, useState } from "react";

export type AppConfig = { jiraEnabled: boolean };

const FALLBACK: AppConfig = { jiraEnabled: false };

let cached: AppConfig | null = null;
let inflight: Promise<AppConfig> | null = null;

function loadConfig(): Promise<AppConfig> {
  if (cached) return Promise.resolve(cached);
  inflight ??= fetch("/api/config")
    .then((res) => (res.ok ? (res.json() as Promise<AppConfig>) : FALLBACK))
    .then((c) => { cached = c; inflight = null; return c; })
    .catch(() => { inflight = null; return FALLBACK; });
  return inflight;
}

export function useConfig(): AppConfig | null {
  const [config, setConfig] = useState<AppConfig | null>(cached);

  useEffect(() => {
    if (cached) return;
    let alive = true;
    loadConfig().then((c) => { if (alive) setConfig(c); });
    return () => { alive = false; };
  }, []);

  return config;
}
