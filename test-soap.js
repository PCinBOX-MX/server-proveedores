const axios = require('axios');
const fs = require('fs');
const largeBase64 = Buffer.alloc(2 * 1024 * 1024, 'a').toString('base64');
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
  <SOAP-ENV:Body>
    <fnRelacionaPedidoGuia>
      <vchUsuario xsi:type="xsd:string">252704</vchUsuario>
      <vchIdSesion xsi:type="xsd:string">F848908C-397A-4778-9ADB-993A18BBD2CA</vchIdSesion>
      <vchFolioPedido xsi:type="xsd:string">123456</vchFolioPedido>
      <vchGuiaPedido xsi:type="xsd:string">123456</vchGuiaPedido>
      <binArchivoPdfGuia xsi:type="xsd:string">${largeBase64}</binArchivoPdfGuia>
      <nombrePaqueteria xsi:type="xsd:string">FEDEX</nombrePaqueteria>
    </fnRelacionaPedidoGuia>
  </SOAP-ENV:Body>
</SOAP-ENV:Envelope>`;

axios.post('https://www.techsmart.com.mx/wsTechsmart_TMM_DEV/wsdl/Consultas.php', xml, {
  headers: { 'Content-Type': 'text/xml' },
  timeout: 30000
}).then(res => {
  console.log('STATUS:', res.status);
  console.log('RESPONSE:', JSON.stringify(res.data));
}).catch(err => {
  console.log('ERROR STATUS:', err.response?.status);
  console.log('ERROR DATA:', JSON.stringify(err.response?.data));
  console.log('ERROR MSG:', err.message);
});
