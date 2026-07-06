"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getBranchesByProvider = void 0;
const prismaClient_1 = require("../db/prismaClient");
const branches_constants_1 = require("../constants/branches.constants");
const techsmart_constants_1 = require("../constants/techsmart.constants");
const getBranchesByProvider = async (req, res) => {
    try {
        const providerId = Number(req.params.providerId);
        if (!providerId) {
            return res.status(400).json({ ok: false, message: "providerId inválido" });
        }
        const branches = await prismaClient_1.prisma.branches.findMany({
            where: { providerId },
            orderBy: { name: "asc" },
        });
        const envKey = (0, branches_constants_1.getBranchEnvKey)();
        let filtered = branches;
        if (providerId === branches_constants_1.DICOTECH_PROVIDER_ID) {
            const allowedNames = branches_constants_1.DICOTECH_BRANCH_NAMES_BY_ENV[envKey] ?? [];
            filtered = branches.filter((branch) => allowedNames.includes(branch.name || ""));
        }
        else if (providerId === techsmart_constants_1.TECHSMART_PROVIDER_ID) {
            const purchasableNames = (0, branches_constants_1.getPurchasableBranchNames)(providerId);
            filtered = branches.filter((branch) => purchasableNames.includes(branch.name || ""));
        }
        const data = filtered.map((branch) => ({
            idBranche: Number(branch.idBranche),
            name: branch.name,
            city: branch.city,
            providerId: Number(branch.providerId),
            externalStoreId: branch.name
                ? branches_constants_1.DICOTECH_EXTERNAL_STORE_BY_NAME[branch.name] ?? null
                : null,
        }));
        return res.status(200).json({ ok: true, data });
    }
    catch (error) {
        console.error(error);
        return res.status(500).json({ ok: false, message: "Error al obtener sucursales" });
    }
};
exports.getBranchesByProvider = getBranchesByProvider;
//# sourceMappingURL=branches.controller.js.map