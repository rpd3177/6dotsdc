import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Platform = "linkedin" | "instagram";

const PLATFORM_GUIDANCE: Record<Platform, string> = {
  linkedin:
    "LinkedIn: professional, insight-driven, first-person. 3-6 short paragraphs " +
    "with line breaks between them. Open with a hook line. No clickbait. " +
    "5-8 relevant hashtags.",
  instagram:
    "Instagram: punchy, warm, visual caption. 1-3 short paragraphs. May use a " +
    "few tasteful emoji. End with a light call to action. 8-15 discovery hashtags.",
};

const SYSTEM_PROMPT =
  "You are a senior social media copywriter. You write platform-native posts " +
  "that sound human, never generic or AI-slop. You adapt voice precisely to the " +
  "requested tone and platform conventions. Hashtags are returned without the " +
  "leading '#'.";

const POSTS_TOOL: Anthropic.Tool = {
  name: "submit_posts",
  description: "Submit the finished social media posts, one per requested platform.",
  input_schema: {
    type: "object",
    properties: {
      posts: {
        type: "array",
        items: {
          type: "object",
          properties: {
            platform: { type: "string", enum: ["linkedin", "instagram"] },
            body: { type: "string", description: "The post text, ready to publish." },
            hashtags: {
              type: "array",
              items: { type: "string" },
              description: "Hashtags without the leading '#'.",
            },
          },
          required: ["platform", "body", "hashtags"],
        },
      },
    },
    required: ["posts"],
  },
};

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "ANTHROPIC_API_KEY is not set. Copy .env.local.example to .env.local." },
      { status: 500 },
    );
  }

  let body: { topic?: string; tone?: string; platforms?: Platform[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const topic = (body.topic ?? "").trim();
  const tone = (body.tone ?? "Professional").trim();
  const platforms = (body.platforms ?? []).filter(
    (p): p is Platform => p === "linkedin" || p === "instagram",
  );

  if (!topic) {
    return NextResponse.json({ error: "Please describe what the post is about." }, { status: 400 });
  }
  if (platforms.length === 0) {
    return NextResponse.json({ error: "Select at least one platform." }, { status: 400 });
  }

  const client = new Anthropic();

  const guidance = platforms.map((p) => `- ${PLATFORM_GUIDANCE[p]}`).join("\n");
  const userPrompt =
    `Write one social media post for each of these platforms: ${platforms.join(", ")}.\n\n` +
    `Topic / idea:\n${topic}\n\n` +
    `Tone: ${tone}\n\n` +
    `Platform guidance:\n${guidance}\n\n` +
    `Return one entry in "posts" per requested platform.`;

  try {
    const response = await client.messages.create({
      model: "claude-opus-4-7",
      max_tokens: 4000,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userPrompt }],
      tools: [POSTS_TOOL],
      tool_choice: { type: "tool", name: "submit_posts" },
    });

    const toolUse = response.content.find((b) => b.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") {
      return NextResponse.json({ error: "No posts returned by the model." }, { status: 502 });
    }

    const parsed = toolUse.input as {
      posts: { platform: Platform; body: string; hashtags: string[] }[];
    };
    return NextResponse.json(parsed);
  } catch (error) {
    if (error instanceof Anthropic.APIError) {
      return NextResponse.json(
        { error: `Anthropic API error (${error.status}): ${error.message}` },
        { status: 502 },
      );
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error." },
      { status: 500 },
    );
  }
}
