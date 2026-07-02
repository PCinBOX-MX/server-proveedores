import dotenv from "dotenv";
import { PrismaClient } from "../generated/prisma/index.js";
dotenv.config({ path: ".env.local" });
const p = new PrismaClient();
const branches = await p.branches.findMany({ where: { providerId: 2 } });
console.log(branches);
await p.$disconnect();
