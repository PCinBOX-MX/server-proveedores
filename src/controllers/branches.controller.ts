import { Request, Response } from "express";
import { prisma } from "../db/prismaClient";
import {
  DICOTECH_PROVIDER_ID,
  DICOTECH_BRANCH_NAMES_BY_ENV,
  DICOTECH_EXTERNAL_STORE_BY_NAME,
  getBranchEnvKey,
  getPurchasableBranchNames,
} from "../constants/branches.constants";
import { TECHSMART_PROVIDER_ID } from "../constants/techsmart.constants";
import {
  CACHE_KEYS,
  getSharedCatalogJson,
} from "../services/catalog-cache.service";

export const getBranchesByProvider = async (req: Request, res: Response) => {
  try {
    const providerId = Number(req.params.providerId);
    if (!providerId) {
      return res.status(400).json({ ok: false, message: "providerId inválido" });
    }

    const payload = await getSharedCatalogJson(
      `${CACHE_KEYS.branchesPrefix}${providerId}:${getBranchEnvKey()}`,
      async () => {
        const branches = await prisma.branches.findMany({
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
          const purchasableNames = getPurchasableBranchNames(providerId);
          filtered = branches.filter((branch) =>
            purchasableNames.includes(branch.name || ""),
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

        return { ok: true as const, data };
      },
    );

    return res.status(200).json(payload);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ ok: false, message: "Error al obtener sucursales" });
  }
};
