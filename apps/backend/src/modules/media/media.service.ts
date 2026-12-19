import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { MediaEntityType } from '@prisma/client';
import { env, isCloudinaryConfigured } from '../../config/env';
import { prisma } from '../../config/prisma';
import { BadRequestError, NotFoundError } from '../../utils/errors';
import { logger } from '../../config/logger';

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export interface UploadedImageResult {
  publicId: string;
  url: string;
  width: number;
  height: number;
  bytes: number;
  format: string;
}

/**
 * Storage provider abstraction so Cloudinary can be swapped out
 * in the future (e.g. AWS S3 / R2) without modifying Product Management.
 */
export interface ImageStorageProvider {
  uploadImage(buffer: Buffer, folder: string, originalName: string): Promise<UploadedImageResult>;
  deleteImage(publicId: string): Promise<boolean>;
  buildOptimizedUrl(publicId: string, options?: { width?: number; height?: number }): string;
}

class CloudinaryStorageProvider implements ImageStorageProvider {
  async uploadImage(buffer: Buffer, folder: string, originalName: string): Promise<UploadedImageResult> {
    if (!isCloudinaryConfigured) {
      throw new BadRequestError(
        'Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend .env.',
      );
    }

    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `${env.CLOUDINARY_FOLDER}/${folder}`,
          resource_type: 'image',
          use_filename: false,
          unique_filename: true,
          transformation: [{ quality: 'auto', fetch_format: 'auto' }],
          context: { originalName: originalName.slice(0, 100) },
        },
        (error, res) => {
          if (error || !res) {
            reject(error || new Error('Cloudinary upload failed'));
            return;
          }
          resolve(res);
        },
      );
      stream.end(buffer);
    });

    return {
      publicId: result.public_id,
      url: result.secure_url,
      width: result.width,
      height: result.height,
      bytes: result.bytes,
      format: result.format,
    };
  }

  async deleteImage(publicId: string): Promise<boolean> {
    if (!isCloudinaryConfigured || publicId.startsWith('seed/')) {
      return false;
    }
    try {
      const res = await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
      return res.result === 'ok';
    } catch (err) {
      logger.warn({ err, publicId }, 'Failed to delete image from Cloudinary');
      return false;
    }
  }

  buildOptimizedUrl(publicId: string, options?: { width?: number; height?: number }): string {
    if (!isCloudinaryConfigured) return '';
    return cloudinary.url(publicId, {
      secure: true,
      fetch_format: 'auto',
      quality: 'auto',
      crop: options?.width || options?.height ? 'limit' : undefined,
      width: options?.width,
      height: options?.height,
    });
  }
}

const storageProvider: ImageStorageProvider = new CloudinaryStorageProvider();

export const mediaService = {
  provider: storageProvider,

  async uploadFile(
    file: Express.Multer.File,
    options: { entityType: MediaEntityType; altText?: string; uploadedBy?: string },
  ) {
    const folder = options.entityType.toLowerCase();
    const uploaded = await storageProvider.uploadImage(file.buffer, folder, file.originalname);

    const asset = await prisma.mediaAsset.create({
      data: {
        cloudinaryPublicId: uploaded.publicId,
        imageUrl: uploaded.url,
        altText: options.altText || file.originalname.replace(/\.[^.]+$/, ''),
        originalName: file.originalname,
        mimeType: file.mimetype,
        bytes: uploaded.bytes,
        width: uploaded.width,
        height: uploaded.height,
        format: uploaded.format,
        entityType: options.entityType,
        uploadedBy: options.uploadedBy,
      },
    });

    return {
      id: asset.id,
      cloudinaryPublicId: asset.cloudinaryPublicId,
      imageUrl: asset.imageUrl,
      altText: asset.altText,
      originalName: asset.originalName,
      mimeType: asset.mimeType,
      bytes: asset.bytes,
      width: asset.width,
      height: asset.height,
      format: asset.format,
      entityType: asset.entityType,
      createdAt: asset.createdAt.toISOString(),
    };
  },

  async deleteAssetById(id: string) {
    const asset = await prisma.mediaAsset.findUnique({ where: { id } });
    if (!asset) throw new NotFoundError('Media asset not found');

    // Prevent deleting assets still actively linked to product images
    const usageCount = await prisma.productImage.count({
      where: { cloudinaryPublicId: asset.cloudinaryPublicId },
    });
    if (usageCount > 0) {
      throw new BadRequestError('This image is currently attached to a product. Detach it from the product first.');
    }

    await storageProvider.deleteImage(asset.cloudinaryPublicId);
    await prisma.mediaAsset.delete({ where: { id } });
    return true;
  },

  async safeDeleteFromCloud(publicId: string) {
    return storageProvider.deleteImage(publicId);
  },
};
