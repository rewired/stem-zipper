export const DEFAULT_MAX_SIZE_MB = 48;
export const MAX_SIZE_LIMIT_MB = 50;
export const SUPPORTED_EXTENSIONS = ['.wav', '.flac', '.mp3', '.aiff', '.ogg', '.aac', '.m4a', '.opus', '.wma'] as const;
export const LOSSY_EXTENSIONS = ['.mp3', '.m4a', '.aac', '.ogg', '.opus', '.wma'] as const;
export const EXISTING_ARCHIVE_PATTERN = /^stems(?:-.*)?\.(?:zip|7z(?:\.\d{3})?)$/i;
