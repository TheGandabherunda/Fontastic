const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;

/**
 * Parses a SemVer string with optional leading 'v'.
 */
function parseSemver(raw) {
  const match = String(raw || '').trim().match(SEMVER_RE);
  if (!match) {
    throw new Error(`Invalid SemVer version: "${raw}"`);
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] || '',
  };
}

function formatSemver(parsed) {
  const base = `${parsed.major}.${parsed.minor}.${parsed.patch}`;
  return parsed.prerelease ? `${base}-${parsed.prerelease}` : base;
}

function compareCoreSemver(a, b) {
  if (a.major !== b.major) return a.major - b.major;
  if (a.minor !== b.minor) return a.minor - b.minor;
  return a.patch - b.patch;
}

function bumpCoreSemver(parsed, kind) {
  if (kind === 'major') {
    return { major: parsed.major + 1, minor: 0, patch: 0, prerelease: '' };
  }
  if (kind === 'minor') {
    return { major: parsed.major, minor: parsed.minor + 1, patch: 0, prerelease: '' };
  }
  return { major: parsed.major, minor: parsed.minor, patch: parsed.patch + 1, prerelease: '' };
}

/**
 * Resolves the next release version and tag while preventing duplicate release tags.
 */
function resolveReleaseVersion({
  currentVersion,
  existingTags = [],
  bump = 'auto',
  explicitVersion = '',
}) {
  const tagSet = new Set(existingTags.map((t) => t.trim()).filter(Boolean));
  const cleanedExplicit = String(explicitVersion || '').trim();

  if (cleanedExplicit || bump === 'custom') {
    if (!cleanedExplicit) {
      throw new Error('Explicit version is required when bump mode is "custom"');
    }
    const parsed = parseSemver(cleanedExplicit);
    const version = formatSemver(parsed);
    return { version, tag: `v${version}` };
  }

  const currentParsed = parseSemver(currentVersion);
  const formattedCurrent = formatSemver(currentParsed);

  if (bump === 'auto' && !tagSet.has(`v${formattedCurrent}`)) {
    return { version: formattedCurrent, tag: `v${formattedCurrent}` };
  }

  let base = currentParsed;
  for (const tag of tagSet) {
    try {
      const parsedTag = parseSemver(tag);
      if (compareCoreSemver(parsedTag, base) > 0) {
        base = parsedTag;
      }
    } catch {
      // Ignore non-semver tags
    }
  }

  const effectiveBump = bump === 'auto' ? 'patch' : bump;
  let next = bumpCoreSemver(base, effectiveBump);
  while (tagSet.has(`v${formatSemver(next)}`)) {
    next = bumpCoreSemver(next, 'patch');
  }

  const version = formatSemver(next);
  return { version, tag: `v${version}` };
}

/**
 * Promotes [Unreleased] entries or recent commit bullets into the target version section.
 */
function updateChangelogContent(existingContent, version, dateStr, commitBullets = []) {
  const normalized = existingContent.replace(/\r\n/g, '\n');
  const unreleasedRe = /^## \[Unreleased\][^\n]*\n([\s\S]*?)(?=\n## \[|$(?![\s\S]))/m;
  const match = normalized.match(unreleasedRe);

  let unreleasedBody = '';
  let updated = normalized;

  if (match) {
    unreleasedBody = match[1].trim();
    updated = updated.replace(unreleasedRe, '## [Unreleased]\n');
  } else {
    const headerEnd = updated.indexOf('\n\n');
    const prefix = headerEnd >= 0 ? updated.slice(0, headerEnd + 2) : `${updated.trimEnd()}\n\n`;
    const suffix = headerEnd >= 0 ? updated.slice(headerEnd + 2) : '';
    updated = `${prefix}## [Unreleased]\n\n${suffix}`;
  }

  let sectionBody = unreleasedBody;
  if (!sectionBody) {
    const bullets =
      commitBullets.length > 0
        ? commitBullets.map((msg) => `- ${msg}`).join('\n')
        : `- Release ${version}`;
    sectionBody = `### Changed\n${bullets}`;
  }

  const versionEscaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const existingSectionRe = new RegExp(
    `^## \\[${versionEscaped}\\][^\\n]*\\n([\\s\\S]*?)(?=\\n## \\[|$(?![\\s\\S]))`,
    'm'
  );

  if (existingSectionRe.test(updated)) {
    updated = updated.replace(
      existingSectionRe,
      `## [${version}] - ${dateStr}\n\n${sectionBody}\n`
    );
  } else {
    const newSection = `## [${version}] - ${dateStr}\n\n${sectionBody}`;
    updated = updated.replace(
      /^## \[Unreleased\][^\n]*\n/m,
      `## [Unreleased]\n\n${newSection}\n\n`
    );
  }

  return `${updated.replace(/\n{3,}/g, '\n\n').trimEnd()}\n`;
}

function getLocalAndRemoteTags(cwd) {
  const tags = new Set();
  try {
    const out = execFileSync('git', ['tag', '--list', 'v*'], { cwd, encoding: 'utf8' });
    for (const line of out.split(/\r?\n/)) {
      if (line.trim()) tags.add(line.trim());
    }
  } catch {
    // Ignore git tag failures
  }
  try {
    const remoteOut = execFileSync('git', ['ls-remote', '--tags', 'origin', 'refs/tags/v*'], {
      cwd,
      encoding: 'utf8',
    });
    for (const line of remoteOut.split(/\r?\n/)) {
      const m = line.match(/refs\/tags\/([^\^\s]+)/);
      if (m) tags.add(m[1]);
    }
  } catch {
    // Offline/sandboxed fallback uses local tags only
  }
  return Array.from(tags);
}

function getCommitBulletsSinceLastTag(cwd) {
  let range = 'HEAD';
  try {
    const lastTag = execFileSync('git', ['describe', '--tags', '--abbrev=0'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (lastTag) {
      range = `${lastTag}..HEAD`;
    }
  } catch {
    // No previous tags yet
  }

  try {
    const logOut = execFileSync('git', ['log', range, '--no-merges', '--pretty=format:%s'], {
      cwd,
      encoding: 'utf8',
    });
    return logOut
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(
        (line) =>
          line.length > 0 &&
          !/^chore\(release\):/i.test(line) &&
          !line.includes('[skip ci]')
      )
      .slice(0, 25);
  } catch {
    return [];
  }
}

function applyReleaseFiles(rootDir, version) {
  const pkgPath = path.join(rootDir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  pkg.version = version;
  fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');

  const lockPath = path.join(rootDir, 'package-lock.json');
  if (fs.existsSync(lockPath)) {
    const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    lock.version = version;
    if (lock.packages && lock.packages['']) {
      lock.packages[''].version = version;
    }
    fs.writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`, 'utf8');
  }

  const changelogPath = path.join(rootDir, 'CHANGELOG.md');
  if (fs.existsSync(changelogPath)) {
    const existing = fs.readFileSync(changelogPath, 'utf8');
    const dateStr = new Date().toISOString().slice(0, 10);
    const commits = getCommitBulletsSinceLastTag(rootDir);
    const updated = updateChangelogContent(existing, version, dateStr, commits);
    fs.writeFileSync(changelogPath, updated, 'utf8');
  }
}

function runCli() {
  const [command, ...rest] = process.argv.slice(2);
  const rootDir = path.resolve(__dirname, '..');

  if (command === 'resolve') {
    const bump = process.env.INPUT_BUMP || rest[0] || 'auto';
    const explicitVersion = process.env.INPUT_TAG || process.env.INPUT_VERSION || rest[1] || '';
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    const existingTags = getLocalAndRemoteTags(rootDir);
    const resolved = resolveReleaseVersion({
      currentVersion: pkg.version,
      existingTags,
      bump,
      explicitVersion,
    });
    process.stdout.write(`${JSON.stringify(resolved)}\n`);
    return;
  }

  if (command === 'apply') {
    const rawVersion = process.env.APP_VERSION || rest[0];
    if (!rawVersion) {
      throw new Error('Usage: node scripts/release-version.js apply <version>');
    }
    const parsed = parseSemver(rawVersion);
    applyReleaseFiles(rootDir, formatSemver(parsed));
    return;
  }

  throw new Error(`Unknown command: ${command}`);
}

if (require.main === module) {
  runCli();
}

module.exports = {
  parseSemver,
  formatSemver,
  compareCoreSemver,
  bumpCoreSemver,
  resolveReleaseVersion,
  updateChangelogContent,
  applyReleaseFiles,
};
