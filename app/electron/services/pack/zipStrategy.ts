import fs from 'node:fs';
import path from 'node:path';
import { ZipFile } from 'yazl';
import {
  EST_LICENSE_BYTES,
  EST_STAMP_BYTES,
  EST_ZIP_OVERHEAD_BYTES
} from '../../../common/packing/constants';
import { createMetadataEntries, STAMP_FILENAME } from './metadata';

const ZIP_OVERHEAD_BYTES = EST_ZIP_OVERHEAD_BYTES + EST_STAMP_BYTES + EST_LICENSE_BYTES;
import {
  bestFitPack,
  expandFiles,
  sniffFileKind,
  toMb
} from './expandFiles';
import type { PackStrategy, PackStrategyContext, SizedFile, StrategyResult } from './types';

async function createBrandedZip(
  zipName: string,
  files: SizedFile[],
  outDir: string,
  extras: PackStrategyContext['extras'],
  stamp: string
): Promise<string> {
  await fs.promises.mkdir(outDir, { recursive: true });
  const zipPath = path.join(outDir, `${zipName}.zip`);
  const zip = new ZipFile();

  for (const file of files) {
    zip.addFile(file.path, path.basename(file.path));
  }

  zip.addBuffer(Buffer.from(stamp, 'utf-8'), STAMP_FILENAME, { compress: false });

  for (const entry of extras) {
    const buffer = typeof entry.content === 'string' ? Buffer.from(entry.content, 'utf-8') : entry.content;
    zip.addBuffer(buffer, entry.name, { compress: entry.compress ?? false });
  }

  return new Promise((resolve, reject) => {
    const outStream = fs.createWriteStream(zipPath);
    let settled = false;
    const fail = (error: Error) => {
      if (settled) {
        return;
      }
      settled = true;
      outStream.destroy();
      reject(error);
    };
    zip.outputStream.on('error', fail);
    outStream.on('error', fail);
    outStream.on('close', () => {
      if (settled) {
        return;
      }
      settled = true;
      resolve(zipPath);
    });
    zip.outputStream.pipe(outStream);
    zip.end();
  });
}

function ensureFilesAvailable(files: SizedFile[]): void {
  if (files.length === 0) {
    throw new Error('pack_error_no_files');
  }
}

async function collectGroups(context: PackStrategyContext): Promise<SizedFile[][]> {
  const { files, options, progress, emitToast } = context;
  const rawMaxBytes = options.maxArchiveSizeMB * 1024 * 1024;
  const maxSizeBytes = rawMaxBytes > ZIP_OVERHEAD_BYTES ? rawMaxBytes - ZIP_OVERHEAD_BYTES : rawMaxBytes;
  const splitThresholdBytes = options.splitStereoThresholdMB
    ? options.splitStereoThresholdMB * 1024 * 1024
    : undefined;
  const forcedSplitSet = options.splitStereoFiles ? new Set(options.splitStereoFiles) : undefined;
  const expanded = await expandFiles(files, {
    maxSizeBytes,
    splitThresholdBytes,
    progress,
    emitToast,
    registerTempFile: context.registerTempFile,
    forceSplit: forcedSplitSet
  });
  return bestFitPack(expanded, maxSizeBytes);
}

async function runZipStrategy(context: PackStrategyContext): Promise<StrategyResult> {
  ensureFilesAvailable(context.files);

  const groups = await collectGroups(context);
  const total = groups.length;
  context.progress.start({ total, message: 'pack_progress_preparing' });

  const archives: string[] = [];

  for (let index = 0; index < total; index += 1) {
    const group = groups[index];
    const zipName = `stems-${String(index + 1).padStart(2, '0')}`;
    context.progress.tick({ state: 'packing', percent: total === 0 ? 0 : Math.floor((index / total) * 100), currentArchive: zipName });
    const packedAt = new Date().toISOString();
    const { extras, stamp } = createMetadataEntries(context.options.metadata, context.options.locale, packedAt);
    const archivePath = await createBrandedZip(zipName, group, context.options.outputDir, [...context.extras, ...extras], stamp);
    archives.push(archivePath);
    context.progress.fileDone({ currentArchive: zipName, message: 'pack_progress_packing' });
  }

  context.progress.done({ message: 'pack_progress_done' });
  return { archives };
}

export const zipBestFitStrategy: PackStrategy = (context) => runZipStrategy(context);

export function describeSizedFile(file: SizedFile): string {
  return `${path.basename(file.path)} (${toMb(file.size)} MB, ${sniffFileKind(file)})`;
}
