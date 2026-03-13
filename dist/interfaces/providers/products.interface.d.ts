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
interface Disponibilidad {
    Zacatecas: Tienda;
    Arboledas: Tienda;
    gdl: Tienda;
    dicoags2: Tienda;
    leon2: Tienda;
    dicotech: Tienda;
    leon: Tienda;
    talentland: Tienda;
    santafe: Tienda;
    pn: Tienda;
}
interface Tienda {
    _: string;
    $: {
        id_store: string;
    };
}
export interface ProductsDicoTechI {
    Familia: string;
    Subfamilia: string;
    Clave: string;
    NumeroDeParte: string;
    UPC: string;
    Descripcion: string;
    Marca: string;
    Precio: string;
    length: string;
    width: string;
    height: string;
    weight: string;
    Moneda: string;
    Disponibilidad: Disponibilidad;
}
export {};
//# sourceMappingURL=products.interface.d.ts.map