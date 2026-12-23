import os from 'node:os';
import path from 'node:path';

export function formatPathForDisplay(folderPath: string): string {
  const home = os.homedir();
  if (folderPath === home) {
    return '~';
  }
  const homeWithSep = home.endsWith(path.sep) ? home : `${home}${path.sep}`;
  if (folderPath.startsWith(homeWithSep)) {
    return `~${path.sep}${folderPath.slice(homeWithSep.length)}`;
  }
  return folderPath;
}
