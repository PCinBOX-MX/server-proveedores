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
interface Stock {
    GDL: number;
    CDMX: number;
}
export interface ProductsTechSmartI {
    clave: any;
    codigo_fabricante: any;
    descripcion: string;
    marca: string;
    disponible: number;
    precio: number;
    moneda: any;
    en_promocion: any;
    categoria: string;
    stock: Stock;
    codigoUPC: number;
    codigoEAN: any;
    ancho: number;
    largo: number;
    alto: number;
    peso: number;
    GSKU: string;
}
export {};
//# sourceMappingURL=products.interface.d.ts.map