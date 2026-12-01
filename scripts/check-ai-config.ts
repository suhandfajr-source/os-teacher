import { getEffectiveAiStudioConfig, getEffectiveGlmBaseUrl } from "../src/modules/system-settings/system-settings.service";
import dotenv from "dotenv";

dotenv.config();

async function main() {
  const config = await getEffectiveAiStudioConfig();
  const baseUrl = await getEffectiveGlmBaseUrl();
  console.log("=== AI STUDIO CONFIG ===");
  console.log("Provider:", config.provider);
  console.log("Model   :", config.model);
  console.log("Has Key :", !!config.apiKey, config.apiKey ? `(${config.apiKey.slice(0, 6)}...)` : "(none)");
  console.log("Base URL:", baseUrl);
}

main().catch(console.error).finally(() => process.exit(0));
