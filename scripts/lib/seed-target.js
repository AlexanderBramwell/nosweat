// Decides whether a role-account seed is allowed to run.
// Local means a loopback database. Staging means the URL names the staging
// project ref, and that ref is not the production project. Anything else,
// including production, is refused before a connection is opened.

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', 'host.docker.internal']);
const PROJECT_REF = /^[a-z0-9]{20}$/;

export function assertSeedTargetAllowed({
  target,
  databaseUrl,
  stagingProjectRef = '',
  productionProjectRef = '',
}) {
  const normalised = String(target || '').trim().toLowerCase();
  if (normalised !== 'local' && normalised !== 'staging') {
    throw new Error(
      'Refusing to seed. Set NOSWEAT_SEED_TARGET to local or staging. Production is never seeded.',
    );
  }

  if (!databaseUrl || !String(databaseUrl).trim()) {
    throw new Error('Refusing to seed. DATABASE_URL is not set.');
  }

  let url;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw new Error('Refusing to seed. DATABASE_URL is not a valid database URL.');
  }

  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error('Refusing to seed. DATABASE_URL must be a Postgres URL.');
  }

  const host = url.hostname;
  if (!host) {
    throw new Error('Refusing to seed. DATABASE_URL has no host.');
  }

  const prodRef = String(productionProjectRef || '').trim();
  const stagingRef = String(stagingProjectRef || '').trim();

  if (prodRef && !PROJECT_REF.test(prodRef)) {
    throw new Error('Refusing to seed. SUPABASE_PROD_PROJECT_REF must be a 20-character project ref.');
  }
  if (urlMentionsRef(url, prodRef)) {
    throw new Error('Refusing to seed. The database URL is the production project.');
  }

  if (normalised === 'local') {
    if (!LOCAL_HOSTS.has(host)) {
      throw new Error(
        'Refusing to seed. NOSWEAT_SEED_TARGET=local but the database host is not local.',
      );
    }
    return { target: 'local', host };
  }

  if (!PROJECT_REF.test(stagingRef)) {
    throw new Error(
      'Refusing to seed. Staging requires NOSWEAT_STAGING_PROJECT_REF, a 20-character project ref.',
    );
  }
  if (!prodRef) {
    throw new Error(
      'Refusing to seed. Staging requires SUPABASE_PROD_PROJECT_REF so production can be recognised and refused.',
    );
  }
  if (stagingRef === prodRef) {
    throw new Error('Refusing to seed. The staging project ref is the production project ref.');
  }
  if (LOCAL_HOSTS.has(host)) {
    throw new Error('Refusing to seed. A staging seed must target the staging project, not a local database.');
  }
  if (!urlMentionsRef(url, stagingRef)) {
    throw new Error('Refusing to seed. DATABASE_URL does not match NOSWEAT_STAGING_PROJECT_REF.');
  }

  return { target: 'staging', host };
}

function urlMentionsRef(url, ref) {
  if (!ref) return false;
  const user = decodeURIComponent(url.username || '');
  return url.hostname.includes(ref) || user.includes(ref);
}
