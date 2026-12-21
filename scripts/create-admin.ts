import "dotenv/config";
import { z } from "zod";

const credentials = z.object({
  ADMIN_EMAIL: z.string().email(),
  ADMIN_PASSWORD: z.string().min(12).max(128),
  ADMIN_NAME: z.string().trim().min(1).max(100).default("Local Administrator"),
}).safeParse(process.env);

if (!credentials.success) {
  console.error("Set ADMIN_EMAIL, ADMIN_PASSWORD (12–128 chars), and optionally ADMIN_NAME before running this command.");
  process.exit(1);
}

process.env.ALLOW_INITIAL_ADMIN_CREATION = "true";
const [{ auth }, { db }] = await Promise.all([import("../src/server/auth"), import("../src/server/db/client")]);

const existing = await db.user.count();
if (existing > 0) {
  console.error("An account already exists. This bootstrap command will not add more users.");
  process.exit(1);
}

const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = credentials.data;
const response = await auth.api.signUpEmail({ body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, name: ADMIN_NAME } });
await db.user.update({ where: { id: response.user.id }, data: { role: "ADMIN", emailVerified: true } });
console.log(`Initial administrator created for ${ADMIN_EMAIL}.`);
await db.$disconnect();
