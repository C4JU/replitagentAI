import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, conversationsTable, messagesTable } from "@workspace/db";
import {
  CreateConversationBody,
  GetConversationParams,
  GetConversationResponse,
  UpdateConversationParams,
  UpdateConversationBody,
  UpdateConversationResponse,
  ListConversationsResponse,
  SendMessageParams,
  SendMessageBody,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { streamChatResponse, getProviderConfig } from "../lib/ai-providers";

const router: IRouter = Router();

router.get("/conversations", requireAuth, async (req, res): Promise<void> => {
  const conversations = await db
    .select()
    .from(conversationsTable)
    .where(eq(conversationsTable.userId, req.userId!))
    .orderBy(desc(conversationsTable.updatedAt));

  res.json(ListConversationsResponse.parse(conversations));
});

router.post("/conversations", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateConversationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const config = getProviderConfig(parsed.data.provider);
  if (!config) {
    res.status(400).json({ error: "Unknown AI provider" });
    return;
  }

  const [conversation] = await db.insert(conversationsTable).values({
    userId: req.userId!,
    provider: parsed.data.provider,
    title: parsed.data.title || "Nova conversa",
  }).returning();

  res.status(201).json(UpdateConversationResponse.parse(conversation));
});

router.get("/conversations/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetConversationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [conversation] = await db
    .select()
    .from(conversationsTable)
    .where(and(
      eq(conversationsTable.id, params.data.id),
      eq(conversationsTable.userId, req.userId!)
    ));

  if (!conversation) {
    res.status(404).json({ error: "Conversa não encontrada" });
    return;
  }

  const messages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, conversation.id))
    .orderBy(messagesTable.createdAt);

  res.json(GetConversationResponse.parse({
    ...conversation,
    messages,
  }));
});

router.patch("/conversations/:id", requireAuth, async (req, res): Promise<void> => {
  const params = UpdateConversationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateConversationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [conversation] = await db
    .update(conversationsTable)
    .set({ title: parsed.data.title })
    .where(and(
      eq(conversationsTable.id, params.data.id),
      eq(conversationsTable.userId, req.userId!)
    ))
    .returning();

  if (!conversation) {
    res.status(404).json({ error: "Conversa não encontrada" });
    return;
  }

  res.json(UpdateConversationResponse.parse(conversation));
});

router.delete("/conversations/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [conversation] = await db
    .delete(conversationsTable)
    .where(and(
      eq(conversationsTable.id, id),
      eq(conversationsTable.userId, req.userId!)
    ))
    .returning();

  if (!conversation) {
    res.status(404).json({ error: "Conversa não encontrada" });
    return;
  }

  res.sendStatus(204);
});

router.post("/conversations/:id/messages", requireAuth, async (req, res): Promise<void> => {
  const params = SendMessageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = SendMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [conversation] = await db
    .select()
    .from(conversationsTable)
    .where(and(
      eq(conversationsTable.id, params.data.id),
      eq(conversationsTable.userId, req.userId!)
    ));

  if (!conversation) {
    res.status(404).json({ error: "Conversa não encontrada" });
    return;
  }

  await db.insert(messagesTable).values({
    conversationId: conversation.id,
    role: "user",
    content: parsed.data.content,
  });

  const previousMessages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, conversation.id))
    .orderBy(messagesTable.createdAt);

  const chatMessages = previousMessages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  let fullResponse = "";
  let clientDisconnected = false;

  req.on("close", () => {
    clientDisconnected = true;
  });

  try {
    for await (const chunk of streamChatResponse(conversation.provider, chatMessages)) {
      if (clientDisconnected) break;
      fullResponse += chunk;
      res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
    }

    if (fullResponse) {
      await db.insert(messagesTable).values({
        conversationId: conversation.id,
        role: "assistant",
        content: fullResponse,
      });

      if (previousMessages.length <= 1) {
        const titleSummary = fullResponse.slice(0, 50).replace(/\n/g, " ");
        await db.update(conversationsTable)
          .set({ title: titleSummary + (fullResponse.length > 50 ? "..." : "") })
          .where(eq(conversationsTable.id, conversation.id));
      }
    }

    if (!clientDisconnected) {
      res.write(`data: [DONE]\n\n`);
      res.end();
    }
  } catch (error: any) {
    const errorMsg = error?.message || "AI provider error";
    if (!clientDisconnected) {
      res.write(`data: ${JSON.stringify({ error: errorMsg })}\n\n`);
      res.write(`data: [DONE]\n\n`);
      res.end();
    }
  }
});

export default router;
