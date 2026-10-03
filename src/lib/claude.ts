import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { COMPONENTS, COMPONENT_LABELS, PORTIONS, type Component, type Dish, type Portion } from "@/config/koufu";

export const VISION_MODEL = "claude-opus-5-5";

const PlateAnalysis = z.object({
  isFoodPlate: z.boolean().describe("False if the photo does not show a plate/bowl/tray of food after a meal."),
  items: z.array(
    z.object({
      component: z.enum(COMPONENTS),
      percentRemaining: z.number().describe("0-100, share of what was served that is still on the plate, by weight"),
      note: z.string().describe("Very short, e.g. 'a few spoonfuls left'"),
    }),
  ),
  overallPercentRemaining: z.number().describe("0-100, weight-weighted across all components served"),
  summary: z.string().describe("One friendly sentence for the student, e.g. 'About 70% of the rice is left; vegetables mostly finished.'"),
  confidence: z.enum(["low", "medium", "high"]),
});
export type PlateAnalysis = z.infer<typeof PlateAnalysis>;

export class VisionError extends Error {
  constructor(
    public code: "NO_API_KEY" | "TIMEOUT" | "RATE_LIMITED" | "UPSTREAM" | "REFUSED" | "BAD_OUTPUT",
    message: string,
  ) {
    super(message);
  }
}

let client: Anthropic | null = null;
function getClient() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new VisionError("NO_API_KEY", "ANTHROPIC_API_KEY is not set in .env.local");
  }
  // Short timeout + one retry: a student is standing at the tray return waiting.
  client ??= new Anthropic({ timeout: 40_000, maxRetries: 1 });
  return client;
}

export async function analyzePlate(args: {
  imageBase64: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp";
  dish: Dish;
  portion: Portion;
  served: Partial<Record<Component, number>>;
}): Promise<PlateAnalysis> {
  const { dish, portion, served } = args;
  const servedList = (Object.entries(served) as [Component, number][])
    .map(([c, g]) => `- ${c} (${COMPONENT_LABELS[c]}): ~${Math.round(g)} g served`)
    .join("\n");

  const prompt = `This photo was taken by a student at Koufu food court (NTU, Singapore) right after finishing their meal, before returning the tray. Estimate how much food is left on the plate compared with what was served.

Dish ordered: ${dish.name} — ${dish.description}
Portion: ${PORTIONS[portion].label}
Served (approximate):
${servedList}

Return one item per served component listed above, with the percentage of that component still on the plate by weight (0 = completely finished, 100 = untouched). Ignore bones, sauce smears, napkins, cutlery and garnish. Liquids left in a bowl count as soup. If the photo clearly isn't a plate or bowl of food from a meal, set isFoodPlate to false and give 0 for every percentage.`;

  try {
    const response = await getClient().beta.messages.parse({
      model: VISION_MODEL,
      max_tokens: 4000,
      output_config: { effort: "low", format: betaZodOutputFormat(PlateAnalysis) },
      // Re-routes the request server-side if a safety classifier ever declines it.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: args.mediaType, data: args.imageBase64 } },
            { type: "text", text: prompt },
          ],
        },
      ],
    });

    if (response.stop_reason === "refusal") {
      throw new VisionError("REFUSED", "The model declined to analyse this photo.");
    }
    const parsed = response.parsed_output;
    if (!parsed) throw new VisionError("BAD_OUTPUT", "Could not read the analysis result.");

    const clampPct = (n: number) => Math.round(Math.min(100, Math.max(0, n)));
    return {
      ...parsed,
      overallPercentRemaining: clampPct(parsed.overallPercentRemaining),
      items: parsed.items
        .filter((i) => served[i.component])
        .map((i) => ({ ...i, percentRemaining: clampPct(i.percentRemaining) })),
    };
  } catch (err) {
    if (err instanceof VisionError) throw err;
    if (err instanceof Anthropic.APIConnectionTimeoutError) {
      throw new VisionError("TIMEOUT", "The analysis took too long.");
    }
    if (err instanceof Anthropic.RateLimitError) {
      throw new VisionError("RATE_LIMITED", "Too many requests right now.");
    }
    if (err instanceof Anthropic.AuthenticationError) {
      throw new VisionError("NO_API_KEY", "The Anthropic API key was rejected.");
    }
    if (err instanceof Anthropic.APIConnectionError) {
      throw new VisionError("UPSTREAM", "Couldn't reach the analysis service — check the network.");
    }
    if (err instanceof Anthropic.APIError) {
      throw new VisionError("UPSTREAM", `Analysis service error (${err.status ?? "unknown"}).`);
    }
    throw err;
  }
}
