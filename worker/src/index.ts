import { Env, handleRequest } from './handler'

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return handleRequest(request, env, { waitUntil: (p) => ctx.waitUntil(p) })
  },
} satisfies ExportedHandler<Env>
