import dotenv from "dotenv";

import ImageKit from "imagekit";

dotenv.config({ path: ".env.prod" });

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLICKEY || "",
  privateKey: process.env.IMAGEKIT_PRIVATEKEY || "",
  urlEndpoint: process.env.IMAGEKIT_URLENDPOINT || "",
});

export default imagekit;
