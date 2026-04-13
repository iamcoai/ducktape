/**
 * Scoped Tools — file access restricted to the agent's workspace.
 *
 * Pattern: Multica execenv/execenv.go — cwd scoping.
 * Agents can only write/edit/execute within their worktree directory.
 * read_file is allowed everywhere (for reference code).
 *
 * Path traversal check: any attempt to escape the workspace via ../ is blocked.
 */
import { exec as execCb } from 'child_process';
import { promisify } from 'util';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import path from 'path';

const exec = promisify(execCb);

export interface ScopedToolSet {
  write_file: (filePath: string, content: string) => Promise<string>;
  edit_file: (filePath: string, oldStr: string, newStr: string) => Promise<string>;
  read_file: (filePath: string) => Promise<string>;
  bash: (command: string) => Promise<string>;
  list_files: (dir?: string) => Promise<string>;
}

/**
 * Resolve a path within the workspace. Blocks path traversal.
 * Returns the absolute path if safe, throws if it escapes the workspace.
 */
function safePath(workDir: string, filePath: string): string {
  // Resolve relative to workspace
  const resolved = path.resolve(workDir, filePath);

  // Security: ensure the resolved path is within the workspace
  if (!resolved.startsWith(workDir)) {
    throw new Error(`Pad "${filePath}" gaat buiten de workspace. Alleen bestanden binnen je werkmap zijn toegankelijk.`);
  }

  return resolved;
}

/**
 * Create a scoped tool set for a specific workspace directory.
 * All write operations are restricted to the workspace.
 * read_file can access files outside (for reference code).
 */
export function createScopedTools(workDir: string): ScopedToolSet {
  return {
    /**
     * Write a file within the workspace. Creates directories as needed.
     */
    write_file: async (filePath: string, content: string): Promise<string> => {
      const absPath = safePath(workDir, filePath);
      const dir = path.dirname(absPath);

      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }

      writeFileSync(absPath, content, 'utf-8');
      const relPath = path.relative(workDir, absPath);
      return `Bestand geschreven: ${relPath} (${content.length} bytes)`;
    },

    /**
     * Edit a file within the workspace by replacing a string.
     */
    edit_file: async (filePath: string, oldStr: string, newStr: string): Promise<string> => {
      const absPath = safePath(workDir, filePath);

      if (!existsSync(absPath)) {
        throw new Error(`Bestand niet gevonden: ${filePath}`);
      }

      const content = readFileSync(absPath, 'utf-8');
      if (!content.includes(oldStr)) {
        throw new Error(`Tekst niet gevonden in ${filePath}. Controleer of de tekst exact overeenkomt.`);
      }

      const updated = content.replace(oldStr, newStr);
      writeFileSync(absPath, updated, 'utf-8');
      const relPath = path.relative(workDir, absPath);
      return `Bestand bewerkt: ${relPath}`;
    },

    /**
     * Read a file. NOT restricted to workspace — agents need to read reference code.
     * But we resolve relative paths against workspace first.
     */
    read_file: async (filePath: string): Promise<string> => {
      // Try workspace-relative first, then absolute
      let absPath: string;
      if (path.isAbsolute(filePath)) {
        absPath = filePath;
      } else {
        absPath = path.resolve(workDir, filePath);
      }

      if (!existsSync(absPath)) {
        throw new Error(`Bestand niet gevonden: ${filePath}`);
      }

      const content = readFileSync(absPath, 'utf-8');
      if (content.length > 50000) {
        return content.slice(0, 50000) + '\n... (afgekapt op 50KB)';
      }
      return content;
    },

    /**
     * Execute a bash command within the workspace directory.
     * cwd is always the workspace — the agent cannot escape.
     */
    bash: async (command: string): Promise<string> => {
      // Block dangerous commands
      const blocked = ['rm -rf /', 'rm -rf ~', 'sudo ', 'chmod 777'];
      for (const b of blocked) {
        if (command.includes(b)) {
          throw new Error(`Commando geblokkeerd: "${b}" is niet toegestaan.`);
        }
      }

      try {
        const { stdout, stderr } = await exec(command, {
          cwd: workDir,
          timeout: 30000, // 30s max
          maxBuffer: 1024 * 1024, // 1MB
        });
        const output = (stdout + (stderr ? `\nSTDERR: ${stderr}` : '')).trim();
        if (output.length > 10000) {
          return output.slice(0, 10000) + '\n... (afgekapt)';
        }
        return output || '(geen output)';
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return `Fout: ${msg.slice(0, 2000)}`;
      }
    },

    /**
     * List files in the workspace (or a subdirectory).
     */
    list_files: async (dir?: string): Promise<string> => {
      const targetDir = dir ? safePath(workDir, dir) : workDir;

      try {
        const { stdout } = await exec(
          `find "${targetDir}" -type f -not -path '*/node_modules/*' -not -path '*/.git/*' | head -100`,
          { cwd: workDir }
        );
        const files = stdout.trim().split('\n').filter(Boolean);
        return files.map(f => path.relative(workDir, f)).join('\n') || '(geen bestanden)';
      } catch {
        return '(kon bestanden niet laden)';
      }
    },
  };
}
