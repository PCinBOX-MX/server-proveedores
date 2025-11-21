import { JsonValue } from "generated/prisma-principal/runtime/library";
export interface ProductsI {
    idProduct: number;
    idProductExt: any;
    name: string;
    description: string;
    caracteristicas: JsonValue;
    price: any;
    stock: number;
    sku: string;
    rating: number;
    image_url: JsonValue;
    categoryId: number;
    marcaId: number;
    providerId: number;
    isPC: number;
    createdAt: any;
    active: number;
}
//# sourceMappingURL=products.interface.d.ts.map