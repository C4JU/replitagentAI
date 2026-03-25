import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.post("/webhooks/cademi", async (req, res): Promise<void> => {
  const { event_id, event_type, event } = req.body;

  req.log.info({ event_id, event_type }, "Received CADEMI webhook");

  if (event_type === "entrega.adicionada" && event?.usuario) {
    const { email, nome, id: cademiId } = event.usuario;
    const productId = process.env.CADEMI_PRODUCT_ID;

    if (productId && event.entrega?.engine_id !== productId) {
      req.log.info({ event_id, engine_id: event.entrega?.engine_id }, "Ignoring webhook for different product");
      res.json({ success: true });
      return;
    }

    const [existing] = await db.select().from(usersTable).where(eq(usersTable.email, email));

    if (!existing) {
      await db.insert(usersTable).values({
        email,
        name: nome,
        cademiId,
        verified: true,
      });
      req.log.info({ email }, "Auto-registered user from CADEMI webhook");
    }
  }

  res.json({ success: true });
});

export default router;
