import jwt from "jsonwebtoken";

const issuer = "anitracker-api";

function secret() {
  const key = process.env.JWT_SECRET;
  if (!key || Buffer.byteLength(key.trim()) < 32) {
    throw new Error("JWT_SECRET must contain at least 32 bytes");
  }
  return key;
}

export function issueToken(userId) {
  return jwt.sign({}, secret(), {
    algorithm: "HS256",
    subject: userId,
    issuer,
    expiresIn: "7d",
  });
}

export function verifyToken(token) {
  try {
    const claims = jwt.verify(token, secret(), { algorithms: ["HS256"], issuer });
    if (typeof claims.sub !== "string" || !claims.sub || !Number.isFinite(claims.exp)) {
      return null;
    }
    return claims.sub;
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return null;
    throw error;
  }
}
