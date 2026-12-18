import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { extname } from 'node:path';
import { diskStorage } from 'multer';
import { AuthGuard } from '../common/auth.guard';

export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? 'uploads';
mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['application/pdf', '.pdf'],
]);

/**
 * Photo/paper uploads (NID, licence, vehicle photos and papers).
 * Stored on local disk with long random names; move to S3/R2 when traffic grows.
 */
@Controller('uploads')
@UseGuards(AuthGuard)
export class UploadsController {
  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 6 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => cb(null, ALLOWED.has(file.mimetype)),
      storage: diskStorage({
        destination: UPLOAD_DIR,
        filename: (_req, file, cb) =>
          cb(
            null,
            `${randomBytes(16).toString('hex')}${ALLOWED.get(file.mimetype) ?? extname(file.originalname)}`,
          ),
      }),
    }),
  )
  upload(@UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Upload a JPG, PNG, WEBP or PDF up to 6 MB');
    return { url: `/uploads/${file.filename}` };
  }
}
