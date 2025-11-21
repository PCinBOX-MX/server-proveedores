import dotenv from "dotenv";

dotenv.config({ path: ".env.prod" });

type ProveedorConfig = {
  id: number;
  type: "api" | "ftp" | "db";
  endpoint?: string; // URL de API
  credentials?: any; // Datos de acceso
  nameDB?: any;
  nameProvider: string;
};

const proveedores: Record<number, ProveedorConfig> = {
  1: { id: 1, type: "db", nameDB: "dbPrincipal", nameProvider: "PCInbox" },
  2: {
    id: 2,
    type: "ftp",
    credentials: {
      user: process.env.USER_FTP,
      pass: process.env.PASSWORD_FTP,
      host: process.env.SERVER_FTP,
    },
    nameProvider: "TechSmart",
  },
};

export default proveedores;
