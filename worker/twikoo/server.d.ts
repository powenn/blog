interface Config { [key: string]: unknown }
export class D1Database {
  constructor(binding: object);
  getConfig(): Promise<Config | null>;
  addComment(data: object): Promise<object>;
}
export function createCloudflareFunc(options: { database: D1Database }): (request: Request, env: object, ctx: unknown) => Promise<Response>;
