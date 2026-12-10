import { SarvamAIClient } from "sarvamai";

const apiKey = process.env.SARVAM_API_KEY;
if (!apiKey) {
  console.error("Missing SARVAM_API_KEY in environment. Run with: node --env-file=.env scripts/sarvam-test.mjs");
  process.exit(1);
}

const client = new SarvamAIClient({ apiSubscriptionKey: apiKey });

const response = await client.chat.completions({
  model: "sarvam-105b",
  messages: [
    {
      role: "system",
      content: "You are a helpful WhatsApp business assistant on B4U.chat. Reply concisely in natural Hinglish.",
    },
    {
      role: "user",
      content: "Namaste! Kya aap Hindi aur English dono me WhatsApp reply kar sakte ho?",
    },
  ],
});

console.log(response.choices?.[0]?.message?.content ?? response);
