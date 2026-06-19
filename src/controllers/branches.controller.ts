import { Request, Response } from "express";
import { prismaPrincipal } from "../db/prismaPrincipal";
import {
  DICOTECH_PROVIDER_ID,
  DICOTECH_BRANCH_NAMES_BY_ENV,
  DICOTECH_EXTERNAL_STORE_BY_NAME,
  getBranchEnvKey,
  TECHSMART_BRANCH_NAMES,
} from "../constants/branches.constants";
import { TECHSMART_PROVIDER_ID } from "../constants/techsmart.constants";

export const getBranchesByProvider = async (req: Request, res: Response) => {
  try {
    const providerId = Number(req.params.providerId);
    if (!providerId) {
      return res.status(400).json({ ok: false, message: "providerId inválido" });
    }

    const branches = await prismaPrincipal.branches.findMany({
      where: { providerId },
      orderBy: { name: "asc" },
    });

    const envKey = getBranchEnvKey();
    let filtered = branches;

    if (providerId === DICOTECH_PROVIDER_ID) {
      const allowedNames = DICOTECH_BRANCH_NAMES_BY_ENV[envKey] ?? [];
      filtered = branches.filter((branch) =>
        allowedNames.includes(branch.name || ""),
      );
    } else if (providerId === TECHSMART_PROVIDER_ID) {
      filtered = branches.filter((branch) =>
        TECHSMART_BRANCH_NAMES.includes(
          (branch.name || "") as (typeof TECHSMART_BRANCH_NAMES)[number],
        ),
      );
    }

    const data = filtered.map((branch) => ({
      idBranche: Number(branch.idBranche),
      name: branch.name,
      city: branch.city,
      providerId: Number(branch.providerId),
      externalStoreId: branch.name
        ? DICOTECH_EXTERNAL_STORE_BY_NAME[branch.name] ?? null
        : null,
    }));

    return res.status(200).json({ ok: true, data });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ ok: false, message: "Error al obtener sucursales" });
  }
};
