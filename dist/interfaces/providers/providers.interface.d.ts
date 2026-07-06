import "../../config/loadEnv";
type ProveedorConfig = {
    id: number;
    type: "api" | "ftp" | "db";
    endpoint?: string;
    credentials?: Record<string, string | undefined>;
    nameDB?: string;
    nameProvider: string;
};
declare const proveedores: Record<number, ProveedorConfig>;
export default proveedores;
//# sourceMappingURL=providers.interface.d.ts.map