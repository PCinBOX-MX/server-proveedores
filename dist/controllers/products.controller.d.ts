import { Request, Response } from "express";
export declare const getAllProduct: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const newProductPcinbox: (req: Request, res: Response) => Promise<Response<any, Record<string, any>> | undefined>;
export declare const getProductReviews: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const getProduct: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const getSoftwareLicenses: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const getSoftwareLicenseFilters: (_req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const editProductPcinbox: (req: Request, res: Response) => Promise<Response<any, Record<string, any>> | undefined>;
export declare const removeProductPcinbox: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
/** Reactiva un producto ya existente (solo active = 1). No pide imágenes ni datos de alta. */
export declare const reactivateProductPcinbox: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const getProductByCategoryIdAndIdProduct: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const searchProductInput: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const getProductGoogleSearchConsole: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const getAllProductsForSitemap: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
//# sourceMappingURL=products.controller.d.ts.map