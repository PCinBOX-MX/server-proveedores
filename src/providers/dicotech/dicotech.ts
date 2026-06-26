import axios from "axios";
import dotenv from "dotenv";

dotenv.config({ path: ".env.prod" });

/**
 * API Dicotech/Zegucom deshabilitada temporalmente en server-proveedores.
 */
/*
const clientDico = axios.create({
  baseURL: process.env?.BASE_URL_API_DICOTECH || "",
  headers: {
    "Content-Type": "application/json",
  },
});

clientDico.interceptors.request.use(
  (config) => {
    if (config.data) {
      config.data = {
        headers: {
          auth: {
            user_key: process.env.CLAVE_DICOTECH || "",
            password: process.env.PASSWORD_DICOTECH || "",
          },
          ...config.data.headers,
        },
        ...config.data.request,
      };
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);
*/

const clientDico = {
  post: async (url: string) => {
    console.warn(
      `[dicotech] Llamada bloqueada (${url}): API Dicotech deshabilitada temporalmente.`,
    );
    return Promise.reject(new Error("API Dicotech deshabilitada temporalmente"));
  },
} as unknown as ReturnType<typeof axios.create>;

export default clientDico;
