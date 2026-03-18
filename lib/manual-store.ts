/**
 * 수동 입력 상품 저장소 (JSON 파일 기반)
 * data/manual-products.json 에 저장
 */
import fs from 'fs';
import path from 'path';
import { ManualProduct } from './types';

const DATA_DIR = path.join(process.cwd(), 'data');
const FILE_PATH = path.join(DATA_DIR, 'manual-products.json');

function ensureFile() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(FILE_PATH)) fs.writeFileSync(FILE_PATH, JSON.stringify([], null, 2), 'utf-8');
}

export function readManualProducts(): ManualProduct[] {
  ensureFile();
  try {
    const raw = fs.readFileSync(FILE_PATH, 'utf-8');
    return JSON.parse(raw) as ManualProduct[];
  } catch {
    return [];
  }
}

export function writeManualProducts(products: ManualProduct[]): void {
  ensureFile();
  fs.writeFileSync(FILE_PATH, JSON.stringify(products, null, 2), 'utf-8');
}

export function upsertManualProduct(product: ManualProduct): ManualProduct {
  const products = readManualProducts();
  const idx = products.findIndex((p) => p.id === product.id);
  const now = new Date().toISOString();

  if (idx >= 0) {
    products[idx] = { ...product, updatedAt: now };
  } else {
    const newId = `manual_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    products.push({ ...product, id: newId, source: 'manual', updatedAt: now });
  }

  writeManualProducts(products);
  return products.find((p) => p.id === product.id || p.productName === product.productName)!;
}

export function deleteManualProduct(id: string): boolean {
  const products = readManualProducts();
  const filtered = products.filter((p) => p.id !== id);
  if (filtered.length === products.length) return false;
  writeManualProducts(filtered);
  return true;
}
