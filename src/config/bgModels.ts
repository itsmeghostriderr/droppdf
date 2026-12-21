export type BgModelId = 'isnet_quint8' | 'isnet_fp16' | 'isnet';

export interface BgModelMeta {
  id: BgModelId;
  tierLabel: 'Fast' | 'Balanced' | 'High';
  name: string;
  description: string;
  /** Exact size in bytes if known from bundled resources.json, or approximate download size. */
  approxBytes: number;
  sizeLabel: string;
  /** True if included in local public/bg-removal/resources.json right now. */
  bundledLocally: boolean;
}

export const IMGLY_DATA_CDN_BASE =
  'https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/';

/**
 * Exact size of bundled isnet_quint8 measured from public/bg-removal/resources.json (11 chunks).
 * isnet_fp16 and isnet are NOT bundled in public/bg-removal/ by default so first web load stays small;
 * they can be downloaded on demand from the official IMG.LY package CDN when online.
 */
export const BG_MODELS: BgModelMeta[] = [
  {
    id: 'isnet_quint8',
    tierLabel: 'Fast',
    name: 'Fast (ISNet Quantized)',
    description: 'Bundled locally — 100% offline, fastest startup, smallest memory footprint.',
    approxBytes: 44_348_940,
    sizeLabel: '42.3 MB (bundled)',
    bundledLocally: true,
  },
  {
    id: 'isnet_fp16',
    tierLabel: 'Balanced',
    name: 'Balanced (ISNet FP16)',
    description: 'Sharper hair & subject edges. Optional on-demand pack (falls back to Fast offline).',
    approxBytes: 84_000_000,
    sizeLabel: '~80 MB (optional pack)',
    bundledLocally: false,
  },
  {
    id: 'isnet',
    tierLabel: 'High',
    name: 'High (ISNet Full FP32)',
    description: 'Highest precision model for complex edges. Optional large on-demand pack.',
    approxBytes: 170_000_000,
    sizeLabel: '~162 MB (optional pack)',
    bundledLocally: false,
  },
];

export const DEFAULT_BG_MODEL: BgModelId = 'isnet_fp16';

export interface BgResourceEntry {
  chunks?: { name: string; offsets?: [number, number] }[];
  size?: number;
}

export interface LocalBgAvailability {
  bundledModels: Set<BgModelId>;
  modelBytes: Partial<Record<BgModelId, number>>;
  onnxBytes: number;
}

let cachedAvailability: LocalBgAvailability | null = null;

export async function inspectLocalBgResources(): Promise<LocalBgAvailability> {
  if (cachedAvailability) return cachedAvailability;
  const fallback: LocalBgAvailability = {
    bundledModels: new Set<BgModelId>(['isnet_quint8']),
    modelBytes: { isnet_quint8: 44_348_940 },
    onnxBytes: 34_907_704,
  };
  if (typeof fetch === 'undefined') return fallback;

  try {
    const resp = await fetch('/bg-removal/resources.json');
    if (!resp.ok) return fallback;
    const map = (await resp.json()) as Record<string, BgResourceEntry>;
    const bundledModels = new Set<BgModelId>();
    const modelBytes: Partial<Record<BgModelId, number>> = {};
    let onnxBytes = 0;

    for (const [key, entry] of Object.entries(map)) {
      const size = entry.size ?? 0;
      if (key === '/models/isnet_quint8') {
        bundledModels.add('isnet_quint8');
        modelBytes.isnet_quint8 = size;
      } else if (key === '/models/isnet_fp16') {
        bundledModels.add('isnet_fp16');
        modelBytes.isnet_fp16 = size;
      } else if (key === '/models/isnet') {
        bundledModels.add('isnet');
        modelBytes.isnet = size;
      } else if (key.startsWith('/onnxruntime-web/')) {
        onnxBytes += size;
      }
    }

    if (bundledModels.size === 0) return fallback;
    cachedAvailability = { bundledModels, modelBytes, onnxBytes };
    return cachedAvailability;
  } catch {
    return fallback;
  }
}

export function getBgModelMeta(id: BgModelId): BgModelMeta {
  return BG_MODELS.find((m) => m.id === id) ?? BG_MODELS[0];
}

export async function isBgModelCachedInBrowser(modelId: BgModelId): Promise<boolean> {
  const availability = await inspectLocalBgResources();
  if (availability.bundledModels.has(modelId)) return true;
  if (typeof caches === 'undefined') return false;
  try {
    const cache = await caches.open('droppdf-bg-models-v1');
    const marker = await cache.match(`/__droppdf_model_ready/${modelId}`);
    return Boolean(marker);
  } catch {
    return false;
  }
}

export async function downloadOptionalBgModel(
  modelId: BgModelId,
  onProgress?: (percent: number, message: string) => void,
): Promise<void> {
  const availability = await inspectLocalBgResources();
  if (availability.bundledModels.has(modelId)) {
    onProgress?.(100, 'Already bundled locally.');
    return;
  }
  const { preload } = await import('@imgly/background-removal');
  onProgress?.(5, `Downloading ${modelId} model pack...`);
  await preload({
    publicPath: IMGLY_DATA_CDN_BASE,
    model: modelId,
    progress: (_key, current, total) => {
      if (total > 0) {
        const pct = Math.min(98, Math.round((current / total) * 100));
        onProgress?.(pct, `Downloading ${modelId}... ${pct}%`);
      }
    },
  });

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open('droppdf-bg-models-v1');
      await cache.put(
        `/__droppdf_model_ready/${modelId}`,
        new Response('ready', { status: 200 }),
      );
    } catch {
      // ignore storage quota errors
    }
  }
  onProgress?.(100, `${modelId} ready offline.`);
}
