import { z } from 'zod';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { logger } from '../config/logger.js';
import { Brand } from '../models/Brand.model.js';
import { Category } from '../models/Category.model.js';
import { Product } from '../models/Product.model.js';
import { BRANDS_DATA, CATEGORIES_DATA, PRODUCTS_DATA } from './catalog.data.js';
import { seedProductSchema } from '../validators/catalog.validator.js';

const validateCatalogDataset = () => {
  z.array(seedProductSchema).parse(PRODUCTS_DATA);
};

export const seedCatalogRecords = async ({ insertMissingOnly = false } = {}) => {
  validateCatalogDataset();

  const brandMap = new Map();
  for (const brandItem of BRANDS_DATA) {
    const doc = insertMissingOnly
      ? await Brand.findOneAndUpdate(
          { slug: brandItem.slug },
          { $setOnInsert: brandItem },
          { upsert: true, new: true, runValidators: true }
        )
      : await Brand.findOneAndUpdate(
          { slug: brandItem.slug },
          { $set: brandItem },
          { upsert: true, new: true, runValidators: true }
        );
    brandMap.set(brandItem.slug, doc._id);
  }

  const categoryMap = new Map();
  for (const categoryItem of CATEGORIES_DATA) {
    const doc = insertMissingOnly
      ? await Category.findOneAndUpdate(
          { slug: categoryItem.slug },
          { $setOnInsert: categoryItem },
          { upsert: true, new: true, runValidators: true }
        )
      : await Category.findOneAndUpdate(
          { slug: categoryItem.slug },
          { $set: categoryItem },
          { upsert: true, new: true, runValidators: true }
        );
    categoryMap.set(categoryItem.slug, doc._id);
  }

  for (const productItem of PRODUCTS_DATA) {
    const brandId = brandMap.get(productItem.brandSlug);
    const categoryId = categoryMap.get(productItem.categorySlug);
    if (!brandId || !categoryId) {
      throw new Error(`Missing brand or category reference for ${productItem.slug}`);
    }

    const productPayload = { ...productItem };
    delete productPayload.brandSlug;
    delete productPayload.categorySlug;

    const fullPayload = {
      ...productPayload,
      brand: brandId,
      category: categoryId,
    };

    if (insertMissingOnly) {
      await Product.findOneAndUpdate(
        { slug: productItem.slug },
        { $setOnInsert: fullPayload },
        { upsert: true, new: true, runValidators: true }
      );
    } else {
      await Product.findOneAndUpdate(
        { slug: productItem.slug },
        { $set: fullPayload },
        { upsert: true, new: true, runValidators: true }
      );
    }
  }
};

export const runSeed = async () => {
  validateCatalogDataset();

  const connected = await connectDatabase();
  if (!connected) {
    throw new Error('Cannot seed MongoDB because MONGODB_URI is not configured or reachable.');
  }

  try {
    await seedCatalogRecords({ insertMissingOnly: false });

    logger.info('Database seed completed.', {
      brands: BRANDS_DATA.length,
      categories: CATEGORIES_DATA.length,
      products: PRODUCTS_DATA.length,
    });
  } finally {
    await disconnectDatabase();
  }
};

const isDirectExecution =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));

if (isDirectExecution) {
  runSeed().catch((err) => {
    logger.error('Seed failed.', { error: err.message });
    process.exit(1);
  });
}
