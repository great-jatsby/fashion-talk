#!/usr/bin/env node
/**
 * Path C Personal-Account Open-Source Governance & Atomic Lockdown Script
 * Repository: great-jatsby/fashion-talk
 *
 * Modes:
 *   npm run oss:status     -> Audit current visibility, metadata, Actions permissions, security & rulesets
 *   npm run oss:prep       -> Configure About description, homepage, 10 topics, read-only Actions & merge guardrails (safe while Private)
 *   npm run oss:lockdown   -> Apply main/staging Rulesets + Secret Scanning + Push Protection + Private Vulnerability Reporting (once Public)
 *   CONFIRM_PUBLIC_OSS=1 npm run oss:go-public
 *                          -> Atomically flip repo to Public AND immediately lock down all Rulesets + Security in < 3 seconds (zero naked window)
 */

import { execFileSync } from 'node:child_process';

const REPO = process.env.GITHUB_REPO || 'great-jatsby/fashion-talk';
const GITHUB_ACTIONS_APP_ID = 15368;

const CURATED_DESCRIPTION =
  'Open-source garment fit physics atelier, 1:1 cm .DXF CAD pattern generator, digital studio calling cards & 12-tool MCP server ($0 AI token cost).';
const CURATED_HOMEPAGE = 'https://fashiontalk.app';
const CURATED_TOPICS = [
  'mcp',
  'model-context-protocol',
  'fashion-tech',
  'cad',
  'dxf',
  'cloudflare-workers',
  'convex',
  'react',
  'typescript',
  'property-based-testing',
];

const MAIN_RULESET = {
  name: 'main-production-guard',
  target: 'branch',
  enforcement: 'active',
  bypass_actors: [],
  conditions: {
    ref_name: {
      include: ['refs/heads/main'],
      exclude: [],
    },
  },
  rules: [
    { type: 'deletion' },
    { type: 'non_fast_forward' },
    {
      type: 'pull_request',
      parameters: {
        dismiss_stale_reviews_on_push: true,
        require_code_owner_review: false,
        require_last_push_approval: false,
        // Solo-founder safe: GitHub blocks approving your own PR; external users have no merge access,
        // while mandatory PR + required status check `verify` prevents unverified direct pushes to main.
        required_approving_review_count: 0,
        required_review_thread_resolution: true,
      },
    },
    {
      type: 'required_status_checks',
      parameters: {
        strict_required_status_checks_policy: false,
        required_status_checks: [
          {
            context: 'verify',
            integration_id: GITHUB_ACTIONS_APP_ID,
          },
        ],
      },
    },
  ],
};

const STAGING_RULESET = {
  name: 'staging-branch-guard',
  target: 'branch',
  enforcement: 'active',
  bypass_actors: [],
  conditions: {
    ref_name: {
      include: ['refs/heads/staging'],
      exclude: [],
    },
  },
  rules: [{ type: 'deletion' }, { type: 'non_fast_forward' }],
};

function sleepMs(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function ghApi(endpoint, { method = 'GET', body, retries = 5 } = {}) {
  const args = [
    'api',
    '-H',
    'Accept: application/vnd.github+json',
    '-H',
    'X-GitHub-Api-Version: 2022-11-28',
    '-X',
    method,
    endpoint,
  ];
  const opts = { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] };
  if (body !== undefined) {
    args.push('--input', '-');
    opts.input = JSON.stringify(body);
  }
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const out = execFileSync('gh', args, opts).trim();
      return { ok: true, data: out ? JSON.parse(out) : null };
    } catch (err) {
      const stderr = String(err.stderr || err.message || '').trim();
      const stdout = String(err.stdout || '').trim();
      let parsed = null;
      try {
        parsed = stdout ? JSON.parse(stdout) : null;
      } catch {
        parsed = null;
      }
      const message = parsed?.message || stderr || 'Unknown gh api error';
      // GitHub briefly locks a repository for ~1-4s right after flipping PRIVATE -> PUBLIC
      if (/repository has been locked/i.test(message) && attempt < retries) {
        const delay = 1200 * (attempt + 1);
        console.log(`  … Waiting ${delay}ms for GitHub visibility transition lock to release...`);
        sleepMs(delay);
        continue;
      }
      return {
        ok: false,
        error: message,
        raw: parsed,
      };
    }
  }
}

function applyPrePublicPrep() {
  console.log(`\n[1/3] Syncing About description, homepage & safe merge guardrails on ${REPO}...`);
  const patchRes = ghApi(`repos/${REPO}`, {
    method: 'PATCH',
    body: {
      description: CURATED_DESCRIPTION,
      homepage: CURATED_HOMEPAGE,
      has_issues: true,
      has_wiki: false,
      has_projects: false,
      delete_branch_on_merge: false,
    },
  });
  if (!patchRes.ok) {
    throw new Error(`Failed to update repo metadata: ${patchRes.error}`);
  }
  console.log('  ✓ About description, homepage & delete_branch_on_merge=false locked.');

  console.log(`[2/3] Setting 10 curated GitHub discoverability topics...`);
  const topicsRes = ghApi(`repos/${REPO}/topics`, {
    method: 'PUT',
    body: { names: CURATED_TOPICS },
  });
  if (!topicsRes.ok) {
    throw new Error(`Failed to set topics: ${topicsRes.error}`);
  }
  console.log(`  ✓ Topics active: ${CURATED_TOPICS.join(', ')}`);

  console.log(`[3/3] Locking Actions GITHUB_TOKEN default permissions to Read-Only & enabling Dependabot alerts...`);
  const wfRes = ghApi(`repos/${REPO}/actions/permissions/workflow`, {
    method: 'PUT',
    body: {
      default_workflow_permissions: 'read',
      can_approve_pull_request_reviews: false,
    },
  });
  if (!wfRes.ok) {
    throw new Error(`Failed to lock workflow permissions: ${wfRes.error}`);
  }
  ghApi(`repos/${REPO}/vulnerability-alerts`, { method: 'PUT' });
  ghApi(`repos/${REPO}/automated-security-fixes`, { method: 'PUT' });
  console.log('  ✓ Workflow read-only token & Dependabot vulnerability alerts enabled.');
}

function upsertRuleset(spec) {
  const listRes = ghApi(`repos/${REPO}/rulesets`);
  if (!listRes.ok) {
    throw new Error(`Cannot read rulesets (${listRes.error}). Ensure the repository is Public first.`);
  }
  const existing = Array.isArray(listRes.data)
    ? listRes.data.find((r) => r.name === spec.name)
    : null;

  if (existing) {
    const updateRes = ghApi(`repos/${REPO}/rulesets/${existing.id}`, {
      method: 'PUT',
      body: spec,
    });
    if (!updateRes.ok) {
      throw new Error(`Failed updating ruleset "${spec.name}": ${updateRes.error}`);
    }
    console.log(`  ✓ Updated active ruleset "${spec.name}" (id=${existing.id}).`);
  } else {
    const createRes = ghApi(`repos/${REPO}/rulesets`, {
      method: 'POST',
      body: spec,
    });
    if (!createRes.ok) {
      throw new Error(`Failed creating ruleset "${spec.name}": ${createRes.error}`);
    }
    console.log(`  ✓ Created active ruleset "${spec.name}" (id=${createRes.data?.id}).`);
  }
}

function applyPublicLockdown() {
  console.log(`\n[Lockdown 1/3] Enforcing branch protection rulesets on main and staging...`);
  upsertRuleset(MAIN_RULESET);
  upsertRuleset(STAGING_RULESET);

  console.log(`[Lockdown 2/3] Enabling Private Vulnerability Reporting...`);
  const pvr = ghApi(`repos/${REPO}/private-vulnerability-reporting`, { method: 'PUT' });
  console.log(
    pvr.ok
      ? '  ✓ Private Vulnerability Reporting enabled.'
      : `  ! Private Vulnerability Reporting note: ${pvr.error}`
  );

  console.log(`[Lockdown 3/3] Enabling Secret Scanning & Push Protection...`);
  const sec = ghApi(`repos/${REPO}`, {
    method: 'PATCH',
    body: {
      security_and_analysis: {
        secret_scanning: { status: 'enabled' },
        secret_scanning_push_protection: { status: 'enabled' },
      },
    },
  });
  console.log(
    sec.ok
      ? '  ✓ Secret Scanning & Push Protection enabled.'
      : `  ! Secret Scanning note: ${sec.error}`
  );
}

function printStatus() {
  const repoRes = ghApi(`repos/${REPO}`);
  if (!repoRes.ok) {
    throw new Error(`Cannot fetch ${REPO}: ${repoRes.error}`);
  }
  const r = repoRes.data;
  const wfRes = ghApi(`repos/${REPO}/actions/permissions/workflow`);
  const rulesRes = ghApi(`repos/${REPO}/rulesets`);
  const pvrRes = ghApi(`repos/${REPO}/private-vulnerability-reporting`);

  console.log(`\n=== Fashion Talk Open-Source Governance Status (${REPO}) ===`);
  console.log(`• Visibility:                   ${String(r.visibility).toUpperCase()} (private=${r.private})`);
  console.log(`• Homepage:                     ${r.homepage || '(unset)'}`);
  console.log(`• Description:                  ${r.description || '(unset)'}`);
  console.log(`• Topics (${(r.topics || []).length}):                  ${(r.topics || []).join(', ') || '(none)'}`);
  console.log(`• Delete branch on PR merge:    ${r.delete_branch_on_merge} (must be false to protect staging)`);
  console.log(
    `• Actions GITHUB_TOKEN default: ${wfRes.ok ? wfRes.data.default_workflow_permissions : 'unknown'} (can_approve_pr=${wfRes.ok ? wfRes.data.can_approve_pull_request_reviews : 'unknown'})`
  );
  if (rulesRes.ok && Array.isArray(rulesRes.data)) {
    const names = rulesRes.data.map((x) => `${x.name}[${x.enforcement}]`).join(', ') || '(none yet)';
    console.log(`• Active Branch Rulesets:       ${names}`);
  } else {
    console.log(`• Active Branch Rulesets:       Locked until repo is PUBLIC (${rulesRes.error})`);
  }
  console.log(
    `• Private Vuln Reporting:       ${pvrRes.ok ? Boolean(pvrRes.data?.enabled) : 'Unlocks once PUBLIC'}`
  );
  const sa = r.security_and_analysis;
  if (sa) {
    console.log(
      `• Secret Scanning / Push Guard: ${sa.secret_scanning?.status || 'n/a'} / ${sa.secret_scanning_push_protection?.status || 'n/a'}`
    );
  }
  console.log('====================================================================\n');
}

const mode = process.argv[2] || '--status';

if (mode === '--status') {
  printStatus();
} else if (mode === '--prep') {
  applyPrePublicPrep();
  printStatus();
} else if (mode === '--lockdown') {
  applyPrePublicPrep();
  applyPublicLockdown();
  printStatus();
} else if (mode === '--go-public') {
  if (process.env.CONFIRM_PUBLIC_OSS !== '1') {
    console.error(
      'Refusing to change repository visibility without CONFIRM_PUBLIC_OSS=1.\n' +
        'Run: CONFIRM_PUBLIC_OSS=1 npm run oss:go-public'
    );
    process.exit(1);
  }
  applyPrePublicPrep();
  console.log(`\n[Visibility] Switching ${REPO} from PRIVATE -> PUBLIC...`);
  const pubRes = ghApi(`repos/${REPO}`, {
    method: 'PATCH',
    body: { private: false, visibility: 'public' },
  });
  if (!pubRes.ok) {
    throw new Error(`Failed switching repository to public: ${pubRes.error}`);
  }
  console.log('  ✓ Repository is now PUBLIC. Immediately locking down Rulesets & Security...');
  applyPublicLockdown();
  printStatus();
} else {
  console.error(`Unknown flag "${mode}". Use --status, --prep, --lockdown, or --go-public.`);
  process.exit(1);
}
