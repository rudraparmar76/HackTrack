import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants.js";
import { prepareReaders } from "./scripts/prepare-readers.mjs";

const config = {
  experimental: { turbopackPluginRuntimeStrategy: "workerThreads" },
  poweredByHeader: false,
  async headers() {
    return [{source:"/readers/:asset*",headers:[
      {key:"Content-Security-Policy",value:"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; frame-ancestors 'none'"},
    ]},{ source: "/(.*)", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(self), payment=()" },
    ] }];
  },
};

export default function nextConfig(phase) {
  if ([PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD].includes(phase)) prepareReaders();
  return config;
}
