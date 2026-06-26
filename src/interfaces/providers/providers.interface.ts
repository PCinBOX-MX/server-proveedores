import dotenv from "dotenv";
import {
  DICOTECH_PROVIDER_ID,
  PCINBOX_PROVIDER_ID,
  TECHSMART_PROVIDER_ID,
} from "@pcinbox/core";

dotenv.config({ path: ".env.prod" });

type ProveedorConfig = {
  id: number;
  type: "api" | "ftp" | "db";
  endpoint?: string;
  credentials?: Record<string, string | undefined>;
  nameDB?: string;
  nameProvider: string;
};

const proveedores: Record<number, ProveedorConfig> = {
  [PCINBOX_PROVIDER_ID]: {
    id: PCINBOX_PROVIDER_ID,
    type: "db",
    nameDB: "pcinbox_db",
    nameProvider: "PCInBOX",
  },
  [TECHSMART_PROVIDER_ID]: {
    id: TECHSMART_PROVIDER_ID,
    type: "ftp",
    credentials: {
      user: process.env.USER_FTP,
      pass: process.env.PASSWORD_FTP,
      host: process.env.SERVER_FTP,
    },
    nameProvider: "TechSmart",
  },
  [DICOTECH_PROVIDER_ID]: {
    id: DICOTECH_PROVIDER_ID,
    type: "api",
    ...(process.env.DICOTECH_API_URL
      ? { endpoint: process.env.DICOTECH_API_URL }
      : {}),
    nameProvider: "Dicotech",
  },
};

export default proveedores;
