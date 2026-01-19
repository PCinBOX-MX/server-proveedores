import { Request, Response } from "express";
import { prismaPrincipal } from "./../db/prismaPrincipal";
import { querySales } from "./../db/querys/sales.query";

export const getAllSales = async (req: Request, res: Response) => {
  try {
    const { page } = req.query;

    const sales: any = await prismaPrincipal.$queryRawUnsafe(
      querySales(Number(page))
    );

    const totalSales = await prismaPrincipal?.order?.count();

    return res.status(200).json({
      ok: true,
      message: "OK!",
      data: {
        totalSales: totalSales,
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

export const getAllSalesInvitados = async (req: Request, res: Response) => {
  try {
    const listSalesInvitados: any = await prismaPrincipal.$queryRawUnsafe(`
   SELECT lp.*, u.dataUser
FROM link_pagos lp
JOIN (
    SELECT name, lastname, email,
           JSON_ARRAYAGG(
               JSON_OBJECT('name', name, 'lastName', lastname, 'email', email, 'phone1', phone)
           ) AS dataUser
    FROM link_pagos
    GROUP BY name, lastname, email
) u ON lp.name = u.name AND lp.lastname = u.lastname AND lp.email = u.email
ORDER BY lp.idLinkPago DESC;


      `);

    return res.status(200).json({
      ok: true,
      message: "OK!",
      data: {
        data: listSalesInvitados.map((item: any, index: number) => ({
          ...item,
          id: item.idLinkPago, // asegura un id único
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
