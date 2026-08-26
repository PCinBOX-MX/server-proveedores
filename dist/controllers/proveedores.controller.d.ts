import { Request, Response } from "express";
import "../config/loadEnv";
export declare const getAllProveedores: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const getProductsByProveedor: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const lookupProductsByUpc: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const registerProveedor: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
//# sourceMappingURL=proveedores.controller.d.ts.map