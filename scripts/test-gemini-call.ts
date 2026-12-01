import { GeminiAiContentProvider } from "../src/modules/ai/providers/gemini.provider";
import dotenv from "dotenv";

dotenv.config();

async function main() {
  console.log("Testing Gemini provider call...");
  const provider = new GeminiAiContentProvider();
  const start = Date.now();
  try {
    const res = await provider.generate({
      contentType: "LESSON_PLAN",
      topic: "Tes Koneksi Singkat",
      instruction: "Tuliskan 1 paragraf singkat tujuan pembelajaran matematika.",
    });
    console.log("SUCCESS in", Date.now() - start, "ms");
    console.log("Title:", res.title);
    console.log("Content:", res.content.slice(0, 100));
  } catch (err) {
    console.error("FAILED in", Date.now() - start, "ms");
    console.error("Error:", err);
  }
}

main().finally(() => process.exit(0));
