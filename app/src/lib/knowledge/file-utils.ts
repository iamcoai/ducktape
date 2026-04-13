/**
 * File display utilities — 1:1 port from myDrive's
 *   mydrive-reference/src/utils/files.ts
 *   mydrive-reference/src/utils/capitalize.ts
 *
 * Used by FileItem to render the colored extension square that gives
 * myDrive its recognisable look.
 */

export function getFileExtension(filename: string, length = 4): string {
  const parts = filename.split('.');
  if (parts.length > 1) {
    let ext = parts[parts.length - 1];
    if (ext.length > length) {
      ext = ext.substring(0, length - 1) + ext.substring(ext.length - 1);
    }
    return ext.toUpperCase();
  }
  return 'UNK';
}

export function getFileColor(filename: string): string {
  const letter = getFileExtension(filename).substring(0, 1).toUpperCase();
  const colorMap: Record<string, string> = {
    A: '#e53935',
    B: '#d81b60',
    C: '#8e24aa',
    D: '#5e35b1',
    E: '#3949ab',
    F: '#1e88e5',
    G: '#039be5',
    H: '#00acc1',
    I: '#00897b',
    J: '#43a047',
    K: '#fdd835',
    L: '#ffb300',
    M: '#fb8c00',
    N: '#f4511e',
    O: '#d32f2f',
    P: '#c2185b',
    Q: '#7b1fa2',
    R: '#512da8',
    S: '#303f9f',
    T: '#1976d2',
    U: '#0288d1',
    V: '#0097a7',
    W: '#0097a7',
    X: '#00796b',
    Y: '#388e3c',
    Z: '#fbc02d',
  };
  return colorMap[letter] ?? '#03a9f4';
}

export function capitalize(name: string): string {
  if (name.length <= 1) return name.toUpperCase();
  return name.substring(0, 1).toUpperCase() + name.substring(1);
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function formatRelativeTime(dateStr: string | Date): string {
  const then = new Date(dateStr).getTime();
  const diffSec = Math.floor((Date.now() - then) / 1000);
  if (diffSec < 60) return 'zojuist';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m geleden`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}u geleden`;
  if (diffSec < 30 * 86400) return `${Math.floor(diffSec / 86400)}d geleden`;
  const d = new Date(dateStr);
  return d.toLocaleDateString();
}
