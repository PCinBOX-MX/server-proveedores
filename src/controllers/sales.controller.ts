import { Request, Response } from "express";
import { prismaPrincipal } from "./../db/prismaPrincipal";
import { querySales } from "./../db/querys/sales.query";

export const getAllSales = async (req: Request, res: Response) => {
  try {
    const sales: any = await prismaPrincipal.$queryRawUnsafe(querySales());

    return res.status(200).json({
      ok: true,
      message: "OK!",
      data: {
        data: sales.map((item: any) => ({
          ...item,
          idUser: Number(item.idUser),
          idOrder: Number(item.idOrder),
          idShipment: Number(item.idShipment),
        })),
      },
    });
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};
