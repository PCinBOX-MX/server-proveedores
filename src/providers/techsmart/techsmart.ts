import FTP from "ftp";
import dotenv from "dotenv";

dotenv.config({ path: ".env.prod" });
const clientFTP = new FTP();

clientFTP.connect({
  host: process.env.SERVER_FTP,
  user: process.env.USER_FTP,
  password: process.env.PASSWORD_FTP,
});

clientFTP.on("error", (error: Error) => {
  console.log("Error en la conexion al FTP");
  console.log(error);
});

export default clientFTP;
