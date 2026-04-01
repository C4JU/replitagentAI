import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { LoginBody, LoginResponse, GetMeResponse } from "@workspace/api-zod";
import { verifyCademiUser } from "../lib/cademi";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { email } = parsed.data;

  try {
    const cademiResult = await verifyCademiUser(email);

    if (!cademiResult || !cademiResult.valid) {
      res.status(401).json({ error: "Email não encontrado na plataforma CADEMI" });
      return;
    }

    let [user] = await db.select().from(usersTable).where(eq(usersTable.email, email));

    if (!user) {
      [user] = await db.insert(usersTable).values({
        email,
        name: cademiResult.name || email.split("@")[0],
        cademiId: cademiResult.cademiId || null,
        verified: true,
      }).returning();
    } else if (!user.verified || user.name !== cademiResult.name) {
      [user] = await db.update(usersTable)
        .set({ name: cademiResult.name || user.name, cademiId: cademiResult.cademiId || user.cademiId, verified: true })
        .where(eq(usersTable.id, user.id))
        .returning();
    }

    req.session.userId = user.id;

    res.json(LoginResponse.parse({
      id: user.id,
      email: user.email,
      name: user.name,
    }));
  } catch (error: any) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Erro interno ao processar login. Tente novamente." });
  }
});

router.post("/auth/logout", (req, res): void => {
  req.session.destroy(() => {
    res.json({ success: true });
  });
});

router.get("/auth/me", requireAuth, async (req, res): Promise<void> => {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));

  if (!user) {
    res.status(401).json({ error: "User not found" });
    return;
  }

  res.json(GetMeResponse.parse({
    id: user.id,
    email: user.email,
    name: user.name,
  }));
});

export default router;
