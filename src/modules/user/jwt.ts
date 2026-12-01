import jwt, { SignOptions } from "jsonwebtoken";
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
