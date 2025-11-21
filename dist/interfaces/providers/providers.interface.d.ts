type ProveedorConfig = {
    id: number;
    type: "api" | "ftp" | "db";
    endpoint?: string;
    credentials?: any;
    nameDB?: any;
    nameProvider: string;
};
declare const proveedores: Record<number, ProveedorConfig>;
export default proveedores;
//# sourceMappingURL=providers.interface.d.ts.map