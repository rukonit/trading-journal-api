import jwt, { SignOptions } from "jsonwebtoken";
import type { AuthenticatedUser } from "../../graphql/context";
import { AppError } from "../../utils/error/AppError";

const TOKEN_ISSUER = "trading-journal-api";
const TOKEN_EXPIRES_IN: SignOptions["expiresIn"] = "1h";

export function createAccessToken(user: { id: number; email: string }): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new AppError("JWT_SECRET must be configured with at least 32 bytes", 500);
  }

  return jwt.sign(
    { email: user.email },
    secret,
    {
      subject: String(user.id),
      issuer: TOKEN_ISSUER,
      expiresIn: TOKEN_EXPIRES_IN,
      algorithm: "HS256",
    }
  );
}

export function verifyAccessToken(token: string): AuthenticatedUser | null {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new AppError("JWT_SECRET must be configured with at least 32 bytes", 500);
  }

  try {
    const payload = jwt.verify(token, secret, {
      algorithms: ["HS256"],
      issuer: TOKEN_ISSUER,
    });

    if (
      typeof payload === "string" ||
      typeof payload.sub !== "string" ||
      !/^[1-9]\d*$/.test(payload.sub) ||
      typeof payload.email !== "string"
    ) {
      return null;
    }

    const id = Number(payload.sub);
    if (!Number.isSafeInteger(id)) {
      return null;
    }

    return {
      id,
      email: payload.email,
    };
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return null;
    }

    throw error;
  }
}
