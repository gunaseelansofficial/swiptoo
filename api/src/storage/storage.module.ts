import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Global,
  Injectable,
  Logger,
  Module,
  NotFoundException,
  Req,
  Res,
} from '@nestjs/common';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from '@aws-sdk/client-s3';
import { Throttle } from '@nestjs/throttler';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import type { Readable } from 'node:stream';
import type { Request, Response } from 'express';
import { EnvService } from '../config/env.module';
import { USER_ROLES } from '../shared/constants';
import { CurrentUser, Public, type AuthenticatedUser } from '../common/decorators/auth.decorators';

export interface UploadedFileInput {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

export interface SaveImageOptions {
  scope?: 'public' | 'private';
  folder?: string;
}

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const SAFE_KEY_SEGMENT_REGEX = /^[a-zA-Z0-9._-]+$/;

/**
 * Validates file magic bytes match JPEG, PNG, or WebP signatures.
 */
export function hasValidImageMagicBytes(buffer: Buffer | undefined): boolean {
  if (!buffer || buffer.length < 12) return false;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return true;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return true;
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return true;
  }
  return false;
}

export function sanitizeObjectKey(rawKey: string): string | null {
  if (!rawKey || rawKey.includes('\0') || rawKey.includes('\\')) return null;
  const normalized = rawKey.replace(/^\/+/, '').trim();
  if (!normalized || normalized.startsWith('..') || normalized.includes('/../')) return null;
  const segments = normalized.split('/');
  if (segments.some((seg) => !seg || seg === '.' || seg === '..' || !SAFE_KEY_SEGMENT_REGEX.test(seg))) {
    return null;
  }
  return segments.join('/');
}

export function extractS3Key(urlOrPath: string): string | null {
  if (!urlOrPath) return null;
  const mediaPublicIdx = urlOrPath.indexOf('/api/v1/media/public/');
  if (mediaPublicIdx !== -1) {
    return sanitizeObjectKey(urlOrPath.slice(mediaPublicIdx + '/api/v1/media/public/'.length));
  }
  const mediaPrivateIdx = urlOrPath.indexOf('/api/v1/media/private/');
  if (mediaPrivateIdx !== -1) {
    return sanitizeObjectKey(urlOrPath.slice(mediaPrivateIdx + '/api/v1/media/private/'.length));
  }
  for (const prefix of ['public/', 'private/', 'uploads/']) {
    const idx = urlOrPath.indexOf(prefix);
    if (idx !== -1) {
      return sanitizeObjectKey(urlOrPath.slice(idx));
    }
  }
  return null;
}

export const imageFileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: (error: Error | null, acceptFile: boolean) => void,
) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();
  if (ALLOWED_EXTENSIONS.has(ext) && ALLOWED_MIME_TYPES.has(mime)) {
    cb(null, true);
  } else {
    cb(new BadRequestException('Only image files (jpg, jpeg, png, webp) are allowed'), false);
  }
};

export interface S3ObjectStreamResult {
  body: Readable;
  contentType: string;
  etag?: string;
  contentLength?: number;
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3Client: S3Client | null;
  private readonly driver: 'local' | 's3';
  private readonly localDir: string;
  private readonly bucket: string;
  private readonly region: string;
  private readonly publicBaseUrl: string;
  private readonly usesStaticCredentials: boolean;

  constructor(private readonly envService: EnvService) {
    this.driver = this.envService.get('STORAGE_DRIVER');
    this.localDir = path.resolve(process.cwd(), this.envService.get('LOCAL_UPLOAD_DIR'));
    this.bucket = (this.envService.get('S3_BUCKET') || '').trim();
    this.region = (this.envService.get('S3_REGION') || '').trim();
    this.publicBaseUrl = (this.envService.get('S3_PUBLIC_BASE_URL') || '').trim().replace(/\/$/, '');

    if (this.driver === 's3') {
      const keyId = (this.envService.get('S3_ACCESS_KEY_ID') || '').trim();
      const secret = (this.envService.get('S3_SECRET_ACCESS_KEY') || '').trim();
      const endpoint = (this.envService.get('S3_ENDPOINT') || '').trim();

      if (!this.bucket || !this.region) {
        throw new Error('S3 storage driver selected, but S3_BUCKET or S3_REGION is missing');
      }
      if (Boolean(keyId) !== Boolean(secret)) {
        throw new Error(
          'Incomplete S3 credentials: provide both S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY, or leave both empty to use IAM role authentication',
        );
      }

      const clientConfig: S3ClientConfig = {
        region: this.region,
      };

      if (endpoint) {
        clientConfig.endpoint = endpoint;
        clientConfig.forcePathStyle = true;
      }

      // Omit explicit credentials when static keys are absent so AWS SDK v3 uses
      // the default credential provider chain (EC2 IAM instance role / IMDSv2).
      if (keyId && secret) {
        clientConfig.credentials = {
          accessKeyId: keyId,
          secretAccessKey: secret,
        };
        this.usesStaticCredentials = true;
      } else {
        this.usesStaticCredentials = false;
      }

      this.s3Client = new S3Client(clientConfig);
      this.logger.log(
        `S3 storage initialized (bucket=${this.bucket}, region=${this.region}, auth=${this.usesStaticCredentials ? 'static' : 'default-credential-chain'})`,
      );
    } else {
      this.s3Client = null;
      this.usesStaticCredentials = false;
      fs.mkdirSync(this.localDir, { recursive: true });
    }
  }

  getDriver(): 'local' | 's3' {
    return this.driver;
  }

  isUsingStaticCredentials(): boolean {
    return this.usesStaticCredentials;
  }

  async saveImage(file: UploadedFileInput, options: SaveImageOptions = {}): Promise<string> {
    if (!hasValidImageMagicBytes(file.buffer)) {
      throw new BadRequestException('Invalid image file signature. Only jpg, png, and webp images are accepted.');
    }

    const scope = options.scope === 'private' ? 'private' : 'public';
    const rawFolder = (options.folder || (scope === 'private' ? 'misc' : 'uploads')).replace(/^\/+|\/+$/g, '');
    const safeFolder = sanitizeObjectKey(rawFolder) || (scope === 'private' ? 'misc' : 'uploads');
    const safeName = (file.originalname || 'image.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
    const uniqueName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeName}`;
    const key = `${scope}/${safeFolder}/${uniqueName}`;

    if (this.driver === 's3' && this.s3Client) {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: file.buffer,
          ContentType: file.mimetype,
          CacheControl: scope === 'public' ? 'public, max-age=86400' : 'private, max-age=300',
        }),
      );

      // Private assets must ALWAYS be delivered through the authenticated media proxy.
      if (scope === 'private') {
        return `/api/v1/media/private/${key}`;
      }
      // If an explicit public base URL (e.g. CloudFront OAC) is configured, use it.
      if (this.publicBaseUrl) {
        return `${this.publicBaseUrl}/${key}`;
      }
      // Otherwise serve through our private-bucket-compatible streaming proxy.
      return `/api/v1/media/public/${key}`;
    }

    const diskPath = path.join(this.localDir, uniqueName);
    await fs.promises.mkdir(this.localDir, { recursive: true });
    await fs.promises.writeFile(diskPath, file.buffer);
    return scope === 'private' ? `/api/v1/media/private/uploads/${uniqueName}` : `uploads/${uniqueName}`;
  }

  async getObjectStream(key: string): Promise<S3ObjectStreamResult> {
    const safeKey = sanitizeObjectKey(key);
    if (!safeKey) {
      throw new BadRequestException('Invalid object key');
    }

    if (this.driver === 's3' && this.s3Client) {
      try {
        const res = await this.s3Client.send(
          new GetObjectCommand({
            Bucket: this.bucket,
            Key: safeKey,
          }),
        );
        if (!res.Body) {
          throw new NotFoundException('Media object not found');
        }
        return {
          body: res.Body as Readable,
          contentType: res.ContentType || 'application/octet-stream',
          etag: res.ETag,
          contentLength: res.ContentLength,
        };
      } catch (err: unknown) {
        const code = (err as { name?: string; $metadata?: { httpStatusCode?: number } })?.name;
        const status = (err as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
        if (code === 'NoSuchKey' || code === 'NotFound' || status === 404) {
          throw new NotFoundException('Media object not found');
        }
        this.logger.error(`Failed to retrieve S3 object ${safeKey}: ${code || 'UnknownError'}`);
        throw err;
      }
    }

    // Local development fallback
    const filename = safeKey.startsWith('uploads/') ? safeKey.slice('uploads/'.length) : path.basename(safeKey);
    const fullPath = path.resolve(this.localDir, filename);
    if (!fullPath.startsWith(this.localDir + path.sep) || !fs.existsSync(fullPath)) {
      throw new NotFoundException('Media object not found');
    }
    const stat = await fs.promises.stat(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const contentType =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return {
      body: fs.createReadStream(fullPath),
      contentType,
      contentLength: stat.size,
      etag: `"${stat.size}-${Math.floor(stat.mtimeMs)}"`,
    };
  }

  async deleteImage(urlOrPath: string): Promise<void> {
    if (!urlOrPath) return;

    if (this.driver === 's3' && this.s3Client) {
      const key = extractS3Key(urlOrPath);
      if (!key) return;
      try {
        await this.s3Client.send(
          new DeleteObjectCommand({
            Bucket: this.bucket,
            Key: key,
          }),
        );
      } catch (err) {
        this.logger.warn(`Failed to delete S3 object ${key}: ${(err as Error)?.message || 'UnknownError'}`);
      }
      return;
    }

    const key = extractS3Key(urlOrPath);
    if (key && key.startsWith('uploads/')) {
      const filename = key.slice('uploads/'.length);
      const fullPath = path.resolve(this.localDir, filename);
      if (fullPath.startsWith(this.localDir + path.sep) && fs.existsSync(fullPath)) {
        await fs.promises.unlink(fullPath).catch((err) => {
          this.logger.warn(`Failed to delete local upload ${filename}: ${(err as Error)?.message}`);
        });
      }
    }
  }
}

@Controller('media')
export class MediaController {
  constructor(private readonly storageService: StorageService) {}

  @Public()
  @Throttle({ default: { limit: 180, ttl: 60_000 } })
  @Get('public/*path')
  async servePublic(@Req() req: Request, @Res() res: Response): Promise<void> {
    const rawPath = (req.params as Record<string, string | string[]>).path;
    const key = Array.isArray(rawPath) ? rawPath.join('/') : rawPath;
    const safeKey = sanitizeObjectKey(key || '');
    if (!safeKey || (!safeKey.startsWith('public/') && !safeKey.startsWith('uploads/'))) {
      throw new BadRequestException('Invalid public media path');
    }

    const obj = await this.storageService.getObjectStream(safeKey);
    if (obj.etag && req.headers['if-none-match'] === obj.etag) {
      obj.body.destroy?.();
      res.status(304).end();
      return;
    }

    res.setHeader('Content-Type', obj.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    if (obj.etag) res.setHeader('ETag', obj.etag);
    if (obj.contentLength !== undefined) res.setHeader('Content-Length', String(obj.contentLength));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    obj.body.pipe(res);
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('private/*path')
  async servePrivate(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const rawPath = (req.params as Record<string, string | string[]>).path;
    const key = Array.isArray(rawPath) ? rawPath.join('/') : rawPath;
    const safeKey = sanitizeObjectKey(key || '');
    if (!safeKey || !safeKey.startsWith('private/')) {
      throw new BadRequestException('Invalid private media path');
    }

    const isAdmin = user.role === USER_ROLES.ADMIN;
    const isOwner = safeKey.split('/').includes(user.id);
    if (!isAdmin && !isOwner) {
      throw new ForbiddenException('You are not authorized to access this private asset');
    }

    const obj = await this.storageService.getObjectStream(safeKey);
    if (obj.etag && req.headers['if-none-match'] === obj.etag) {
      obj.body.destroy?.();
      res.status(304).end();
      return;
    }

    res.setHeader('Content-Type', obj.contentType);
    res.setHeader('Cache-Control', 'private, max-age=300');
    if (obj.etag) res.setHeader('ETag', obj.etag);
    if (obj.contentLength !== undefined) res.setHeader('Content-Length', String(obj.contentLength));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    obj.body.pipe(res);
  }
}

@Global()
@Module({
  controllers: [MediaController],
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
