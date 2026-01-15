"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.querySales = void 0;
const querySales = (page) => {
    const pageSize = 25;
    const currentPage = Number(page) > 0 ? Number(page) : 1;
    const offset = (currentPage - 1) * pageSize;
    return `
   SELECT 
    o.idOrder,
    u.idUser,
    u.email,

    JSON_ARRAYAGG(JSON_OBJECT(
        'name', u.name,
        'lastName', u.lastname,
        'email', u.email,
        'phone1', a.phone1,
        'phone2', a.phone2
    )) AS dataUser,

    o.pay_method AS method_pay,

    JSON_ARRAYAGG(JSON_OBJECT(
        'productName', p.name,
        'description', p.description,
        'quantity', s.quantity,
        'upc', p.upc,
        'sku', p.sku
    )) AS products,

    o.totalAmount,

    JSON_ARRAYAGG(JSON_OBJECT(
        'street', a.street,
        'noExt', a.noExt,
        'noInt', a.noInt,
        'cologne', a.cologne,
        'city', a.city,
        'state', a.state,
        'country', a.country
    )) AS address,

    MAX(s.status) AS statusPay,
    MAX(sh.status) AS statusShip,

    CASE 
        WHEN o.requiredFactura = 1 THEN 
            JSON_ARRAYAGG(JSON_OBJECT(
                'orden', o.idOrder,
                'email', u.email,
                'companyName', b.companyName,
                'rfc', b.rfc,
                'cfdi', b.cfdi,
                'taxRegimen', b.taxRegimen,
                'methodPay', b.methodPay,
                'codePostal', b.codePostal,
                'state', b.state,
                'city', b.city
            ))
        ELSE JSON_ARRAY()
    END AS billing,

    o.requiredFactura,
    o.createdAt,
    o.updatedAt

FROM pcinbox_db.order o
INNER JOIN pcinbox_db.users u ON o.userId = u.idUser
INNER JOIN pcinbox_db.sales s ON s.orderId = o.idOrder
INNER JOIN pcinbox_db.products p ON p.idProduct = s.productId
INNER JOIN pcinbox_db.shipments sh ON sh.orderId = o.idOrder
LEFT JOIN pcinbox_db.addresses a ON sh.addressId = a.idAddress
LEFT JOIN pcinbox_db.billing b ON o.userId = b.userId

WHERE o.active = 1
GROUP BY o.idOrder
ORDER BY o.idOrder DESC
LIMIT 25 OFFSET ${offset};


    `;
};
exports.querySales = querySales;
//# sourceMappingURL=sales.query.js.map