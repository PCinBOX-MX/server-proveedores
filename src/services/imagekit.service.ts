import dotenv from "dotenv";
import ImageKit from "imagekit";

dotenv.config({ path: ".env.prod" });

let imagekitClient: ImageKit | null = null;

function getImageKitClient(): ImageKit {
  if (imagekitClient) return imagekitClient;

  const publicKey = process.env.IMAGEKIT_PUBLICKEY?.trim();
  const privateKey = process.env.IMAGEKIT_PRIVATEKEY?.trim();
  const urlEndpoint = process.env.IMAGEKIT_URLENDPOINT?.trim();

  if (!publicKey || !privateKey || !urlEndpoint) {
    throw new Error(
      "ImageKit no configurado: faltan IMAGEKIT_PUBLICKEY, IMAGEKIT_PRIVATEKEY o IMAGEKIT_URLENDPOINT",
    );
  }

  imagekitClient = new ImageKit({
    publicKey,
    privateKey,
    urlEndpoint,
  });

  return imagekitClient;
}

const imagekit = new Proxy({} as ImageKit, {
  get(_target, prop) {
    const client = getImageKitClient();
    const value = (client as unknown as Record<string | symbol, unknown>)[
      prop
    ];
    if (typeof value === "function") {
      return value.bind(client);
    }
    return value;
  },
});

export default imagekit;
