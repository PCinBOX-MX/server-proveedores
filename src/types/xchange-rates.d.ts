declare module "xchange-rates" {
  export function xchangerate(
    from: string,
    to: string,
  ): Promise<{ rate: number }>;
}
