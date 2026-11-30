import "server-only";
import OpenAI from "openai";
import { DefaultAzureCredential, getBearerTokenProvider } from "@azure/identity";

// Azure AI Foundry (demo tenant, Sweden Central, Data Zone EU). Keyless auth via Entra ID (az login locally,
// managed identity in Azure). Local auth is disabled on the resource.
const endpoint = process.env.AZURE_OPENAI_ENDPOINT ?? ""; // e.g. https://<foundry-resource>.openai.azure.com (see .env.example)

export const MODELS = {
  fast: process.env.MODEL_FAST ?? "gpt-6-luna", // chat, extraction, form prefill
  reasoning: process.env.MODEL_REASONING ?? "gpt-6.1-sol", // applicability, state review
} as const;

let client: OpenAI | null = null;

export function llm(): OpenAI {
  if (client) return client;
  const tokenProvider = getBearerTokenProvider(new DefaultAzureCredential(), "https://cognitiveservices.azure.com/.default");
  client = new OpenAI({
    baseURL: `${endpoint.replace(/\/$/, "")}/openai/v1/`,
    apiKey: tokenProvider,
  });
  return client;
}

/** Demo safety net: set DEMO_MOCK=1 to replay canned answers when offline. */
// Without an endpoint there is nothing to call, so the app runs fully on canned answers.
export const MOCK_MODE = process.env.DEMO_MOCK === "1" || !endpoint;
