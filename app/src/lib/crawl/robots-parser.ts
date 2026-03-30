/**
 * Minimal robots.txt parser — extracts Disallow rules for *.
 */
export interface RobotsRules {
  disallowed: string[];
}

export function parseRobotsTxt(text: string): RobotsRules {
  const disallowed: string[] = [];
  let inWildcard = false;

  for (const raw of text.split('\n')) {
    const line = raw.trim();

    if (/^user-agent:\s*\*/i.test(line)) {
      inWildcard = true;
      continue;
    }
    if (/^user-agent:/i.test(line)) {
      inWildcard = false;
      continue;
    }

    if (inWildcard && /^disallow:\s*/i.test(line)) {
      const path = line.replace(/^disallow:\s*/i, '').trim();
      if (path) disallowed.push(path);
    }
  }

  return { disallowed };
}

export function isDisallowed(pathname: string, rules: RobotsRules): boolean {
  return rules.disallowed.some((rule) => pathname.startsWith(rule));
}
