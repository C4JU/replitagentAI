import { Router, type IRouter } from "express";
import { ListProvidersResponse } from "@workspace/api-zod";
import { getAvailableProviders } from "../lib/ai-providers";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/providers", requireAuth, async (_req, res): Promise<void> => {
  const providers = getAvailableProviders();
  res.json(ListProvidersResponse.parse(providers));
});

export default router;
