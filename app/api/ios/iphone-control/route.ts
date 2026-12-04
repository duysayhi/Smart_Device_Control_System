// iPhone control through iphone-control (no Mac needed): lists its MCP tools and runs them.
// Local-only like every Agent API; the remote console reaches it through the agent gateway.
import { z } from 'zod';
import { isLocalMutation, isLocalSameOrigin } from '@/lib/android/agent/request-origin';
import { iphoneControl } from '@/lib/ios/iphone-control';

const callSchema = z.object({
  tool: z.string().regex(/^iphone_[a-z0-9_]{1,60}$/),
  arguments: z.record(z.string(), z.unknown()).default({}),
}).strict();

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

export async function GET(request: Request) {
  if (!isLocalSameOrigin(request)) return Response.json({ success: false, error: 'Origin không hợp lệ.' }, { status: 403 });
  try {
    const tools = await iphoneControl().listTools();
    return Response.json({ success: true, available: true, tools });
  } catch (error) {
    // Not installed / WSL missing is a normal state on machines without iPhone support.
    return Response.json({ success: true, available: false, tools: [], error: message(error) });
  }
}

export async function POST(request: Request) {
  if (!isLocalMutation(request)) return Response.json({ success: false, error: 'Origin không hợp lệ.' }, { status: 403 });
  const parsed = callSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ success: false, error: 'Yêu cầu không hợp lệ: cần { tool: "iphone_…", arguments: {…} }.' }, { status: 400 });
  try {
    const result = await iphoneControl().callTool(parsed.data.tool, parsed.data.arguments);
    return Response.json({ success: true, ...result });
  } catch (error) {
    return Response.json({ success: false, error: message(error) }, { status: 502 });
  }
}
