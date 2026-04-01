import { logger } from "./logger";

const CADEMI_BASE_URL = "https://mba.frons.com.br/api/v1";

interface CademiUser {
  id: number;
  nome: string;
  email: string;
  doc: string | null;
  celular: string | null;
  login_auto: string;
  gratis: boolean;
  criado_em: string;
  ultimo_acesso_em: string | null;
}

interface CademiApiResponse {
  success: boolean;
  code: number;
  data?: any;
  msg?: string;
}

export async function verifyCademiUser(email: string): Promise<{ valid: boolean; name: string; cademiId: number } | null> {
  const apiKey = process.env.CADEMI_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      logger.error("CADEMI_API_KEY not configured in production");
      return null;
    }
    logger.warn("CADEMI_API_KEY not configured, allowing all logins in dev mode");
    return { valid: true, name: email.split("@")[0], cademiId: 0 };
  }

  try {
    const response = await fetch(`${CADEMI_BASE_URL}/usuario/${encodeURIComponent(email)}`, {
      headers: {
        "Authorization": `Bearer ${apiKey}`,
      },
    });

    if (!response.ok) {
      logger.warn({ status: response.status, email }, "CADEMI API returned error");
      return null;
    }

    const data: CademiApiResponse = await response.json();
    logger.info({ cademiResponse: data }, "CADEMI API response");

    if (!data.success || !data.data) {
      return null;
    }

    const userData = data.data?.usuario || (Array.isArray(data.data) ? data.data[0] : data.data);
    if (!userData) {
      return null;
    }

    const userName = userData.nome || userData.name || email.split("@")[0];
    const userId = userData.id || 0;

    return {
      valid: true,
      name: userName,
      cademiId: userId,
    };
  } catch (error) {
    logger.error({ error, email }, "Failed to verify user with CADEMI");
    return null;
  }
}
