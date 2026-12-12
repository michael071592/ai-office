/**
 * Atrium MCP server (Phase 4).
 *
 * Will expose workspace memory/tasks/projects as MCP tools via
 * @modelcontextprotocol/sdk. Phase 0 keeps only the package skeleton so the
 * monorepo structure is real and typechecks.
 */

export const MCP_SERVER_NAME = 'atrium-mcp';
export const MCP_SERVER_VERSION = '0.0.1';

export function notImplemented(): never {
  throw new Error('Atrium MCP server is not implemented yet (Phase 4).');
}
