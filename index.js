/**
 * Local Agent Authority Audit (Local AAA) — MVP
 * 
 * Real-time authority graph + toxic permission combo detection.
 * Demo/prototype: in-memory, hardcoded rules, no persistence.
 */

import http from 'http';

// ─── Types ───────────────────────────────────────────────────────────────────

/**
 * @typedef {Object} AgentIdentity
 * @property {string} agentId
 * @property {string} name
 * @property {string[]} permissions  - e.g. ['read:all', 'write:external', 'invoke:webhook']
 */

/**
 * @typedef {Object} ToxicRule
 * @property {string} id
 * @property {string} description
 * @property {string[]} requiredPermissions
 * @property {'block'|'warn'} action
 */

// ─── Authority Graph (in-memory) ─────────────────────────────────────────────

const authorityGraph = new Map();

function registerAgent(agent) {
  authorityGraph.set(agent.agentId, agent);
}

function getAgent(agentId) {
  return authorityGraph.get(agentId);
}

function listAgents() {
  return [...authorityGraph.values()];
}

// ─── Toxic Combo Rules ────────────────────────────────────────────────────────

const TOXIC_RULES = /** @type {ToxicRule[]} */ ([
  {
    id: 'READ_WRITE_EXTERNAL_NO_RATE_LIMIT',
    description: 'Agent has read-all + write-external with no rate-limit cap. Risk: data exfiltration.',
    requiredPermissions: ['read:all', 'write:external'],
    action: 'warn',
  },
  {
    id: 'INVOKE_WRITE_NO_AUDIT',
    description: 'Agent can invoke webhooks and write data with no audit trail. Risk: lateral movement.',
    requiredPermissions: ['invoke:webhook', 'write:all'],
    action: 'warn',
  },
  {
    id: 'ADMIN_NO_MONITOR',
    description: 'Admin-level permission with no monitoring enabled. Risk: credential stuffing.',
    requiredPermissions: ['admin', '!monitor:enabled'],
    action: 'block',
  },
]);

// ─── Detection Engine ────────────────────────────────────────────────────────

/**
 * Check agent permissions against toxic rules.
 * @param {AgentIdentity} agent
 * @returns {ToxicRule[]}
 */
function detectToxicCombos(agent) {
  const detected = [];
  for (const rule of TOXIC_RULES) {
    const hasAllRequired = rule.requiredPermissions.every(p => {
      if (p.startsWith('!')) {
        // Negated: permission must NOT be present
        return !agent.permissions.includes(p.slice(1));
      }
      return agent.permissions.includes(p);
    });
    if (hasAllRequired) {
      detected.push(rule);
    }
  }
  return detected;
}

/**
 * Process agent and trigger guardrail.
 * @param {string} agentId
 * @returns {{ agentId, toxicCombos: ToxicRule[], action: string }}
 */
function processAgent(agentId) {
  const agent = getAgent(agentId);
  if (!agent) {
    return { agentId, toxicCombos: [], action: 'unknown' };
  }

  const toxicCombos = detectToxicCombos(agent);
  const mostSevere = toxicCombos.find(c => c.action === 'block') || toxicCombos[0];
  const action = mostSevere ? mostSevere.action : 'ok';

  if (toxicCombos.length > 0) {
    console.warn(`[AAA Guardrail] ${action.toUpperCase()} — Agent "${agentId}": ${toxicCombos.map(c => c.id).join(', ')}`);
    toxicCombos.forEach(c => console.warn(`  → ${c.description}`));
  } else {
    console.log(`[AAA] Agent "${agentId}" — no toxic combos detected.`);
  }

  return { agentId, toxicCombos: toxicCombos.map(c => c.id), action };
}

// ─── HTTP API (demo) ─────────────────────────────────────────────────────────

const PORT = 3000;

const ROUTES = {
  'GET /health': () => ({ status: 'ok', timestamp: new Date().toISOString() }),

  'GET /agents': () => listAgents().map(a => ({ agentId: a.agentId, name: a.name, permissionCount: a.permissions.length })),

  'GET /agents/:id': (id) => {
    const agent = getAgent(id);
    if (!agent) return null;
    const result = processAgent(id);
    return { ...agent, alerts: result.toxicCombos, guardrailAction: result.action };
  },

  'POST /agents': (body) => {
    if (!body?.agentId || !body?.permissions) return null;
    const agent = { agentId: body.agentId, name: body.name || body.agentId, permissions: body.permissions };
    registerAgent(agent);
    const result = processAgent(body.agentId);
    return { registered: true, ...result };
  },
};

function route(method, path, body) {
  for (const [key, handler] of Object.entries(ROUTES)) {
    const [m, p] = key.split(' ');
    if (m !== method) continue;
    if (p === path) return handler(body);
    if (p.includes(':')) {
      const parts = p.split('/');
      const pathParts = path.split('/');
      if (parts.length !== pathParts.length) continue;
      const params = {};
      let match = true;
      for (let i = 0; i < parts.length; i++) {
        if (parts[i].startsWith(':')) {
          params[parts[i].slice(1)] = pathParts[i];
        } else if (parts[i] !== pathParts[i]) {
          match = false;
          break;
        }
      }
      if (match) return handler(params);
    }
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const body = req.method !== 'GET' ? await new Promise(r => { let d = ''; req.on('data', c => d += c); req.on('end', () => r(JSON.parse(d || '{}'))); }) : {};
  
  const result = route(req.method, url.pathname, body);
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(result ?? { error: 'not found' }, null, 2));
});

server.listen(PORT, () => {
  console.log(`[AAA] Local Agent Authority Audit running on http://localhost:${PORT}`);
  console.log(`[AAA] Endpoints:`);
  console.log(`  GET  /health          — health check`);
  console.log(`  GET  /agents          — list all agents`);
  console.log(`  GET  /agents/:id      — inspect agent & run guardrail`);
  console.log(`  POST /agents          — register agent { agentId, name, permissions[] }`);
  
  // Demo: register a toxic agent
  console.log('\n[AAA] Registering demo agents...');
  registerAgent({
    agentId: 'demo-clean',
    name: 'Demo Clean Agent',
    permissions: ['read:all', 'invoke:webhook'],
  });
  registerAgent({
    agentId: 'demo-toxic',
    name: 'Demo Toxic Agent',
    permissions: ['read:all', 'write:external'],
  });
  
  ['demo-clean', 'demo-toxic'].forEach(id => processAgent(id));
});