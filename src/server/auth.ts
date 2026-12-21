import { prismaAdapter } from "@better-auth/prisma-adapter";
import { betterAuth } from "better-auth";
import { db } from "@/server/db/client";
const secret = process.env.BETTER_AUTH_SECRET;
if (!secret || secret.length < 32) throw new Error("BETTER_AUTH_SECRET must be configured and at least 32 characters long.");
const baseURL = process.env.BETTER_AUTH_URL ?? `http://localhost:${process.env.WEB_PORT ?? "3000"}`;
const configuredOrigin = new URL(baseURL);
const isLocalDevelopment = process.env.NODE_ENV !== "production" && configuredOrigin.protocol === "http:" && ["localhost", "127.0.0.1"].includes(configuredOrigin.hostname);
const trustedOrigins = isLocalDevelopment
  ? [`http://localhost:${configuredOrigin.port || "80"}`, `http://127.0.0.1:${configuredOrigin.port || "80"}`]
  : [];
export const auth = betterAuth({ appName: "LocalVision AI", baseURL, trustedOrigins, secret, database: prismaAdapter(db, { provider: "sqlite" }), emailAndPassword: { enabled: true, disableSignUp: process.env.ALLOW_INITIAL_ADMIN_CREATION !== "true", minPasswordLength: 12, maxPasswordLength: 128 }, advanced: { useSecureCookies: process.env.NODE_ENV === "production" } });
