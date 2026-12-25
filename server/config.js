export const appOrigin = process.env.APP_ORIGIN?.replace(/\/+$/, "");
export const isProduction = process.env.NODE_ENV !== "development";
