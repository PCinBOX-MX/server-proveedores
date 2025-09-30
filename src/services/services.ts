import axios from "axios";
import * as cheerio from "cheerio";

export const getDisponibilidad = async (
  url: string
): Promise<number | null | undefined> => {
  try {
    const { data } = await axios.get(url);
    const $ = cheerio.load(data);

    // Encuentra el texto que contiene "Disponibilidad: "
    const disponibilidadTexto = $("b.grey-text")
      .filter(function () {
        return $(this).text().includes("Disponibilidad:");
      })
      .text();

    // Extrae el número usando una expresión regular
    const match = disponibilidadTexto.match(/Disponibilidad:\s*(\d+)/);
    if (match && match[1]) {
      const disponibilidad = parseInt(match[1], 10);
      console.log(`Disponibilidad: ${disponibilidad}`);
      return disponibilidad;
    } else {
      console.log("No se pudo encontrar la disponibilidad");
      return null;
    }
  } catch (error: any) {
    console.error("Error al obtener la disponibilidad:", error.message);
  }
};
