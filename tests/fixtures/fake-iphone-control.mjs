// Stand-in for `iphone-control mcp`: answers initialize, tools/list and tools/call over stdio.
import { createInterface } from 'node:readline';
const send = message => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
createInterface({ input: process.stdin }).on('line', line => {
  const { id, method, params } = JSON.parse(line);
  if (method === 'initialize') return send({ id, result: { protocolVersion: '2025-06-18', serverInfo: { name: 'rmcp', version: 'fake' }, capabilities: { tools: {} } } });
  if (method === 'tools/list') return send({ id, result: { tools: [
    { name: 'iphone_status', description: 'status', inputSchema: { type: 'object', properties: {} } },
    { name: 'iphone_tap', description: 'tap', inputSchema: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' } } } },
    { name: 'not_an_iphone_tool', description: 'filtered out', inputSchema: { type: 'object' } },
  ] } });
  if (method === 'tools/call' && params.name === 'iphone_status') return send({ id, result: { content: [{ type: 'text', text: 'WDA ready' }], isError: false } });
  if (method === 'tools/call' && params.name === 'iphone_tap') return send({ id, result: { content: [{ type: 'text', text: `tapped ${params.arguments.x},${params.arguments.y}` }], isError: false } });
  if (method === 'tools/call') return send({ id, result: { content: [{ type: 'text', text: 'no phone' }], isError: true } });
});
