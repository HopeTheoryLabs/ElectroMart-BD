import React, { useEffect, useState } from 'react';
import { Camera, Download, HardDrive, Loader2 } from 'lucide-react';
import { BASE_PRODUCTS, type ProductItem } from '../data/catalog';

type StudioImageSize = '1K' | '2K' | '4K';
type StudioAspectRatio = '4:3' | '1:1' | '16:9' | '3:4';

interface PhotoStudioViewProps {
  initialProduct: ProductItem | null;
  hasWorkspaceToken: boolean;
  onSavePhotoToDrive: (fileName: string, dataUrl: string) => void;
}

export function PhotoStudioView({
  initialProduct,
  hasWorkspaceToken,
  onSavePhotoToDrive,
}: PhotoStudioViewProps) {
  const [selectedSkuId, setSelectedSkuId] = useState<number>(initialProduct?.i ?? 0);
  const [prompt, setPrompt] = useState(
    'Flat-lay overhead studio hardware photograph on a light neutral concrete surface, crisp diffused daylight showing copper solder pads and pin headers, editorial electronics catalog lighting'
  );
  const [imageSize, setImageSize] = useState<StudioImageSize>('2K');
  const [aspectRatio, setAspectRatio] = useState<StudioAspectRatio>('4:3');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    imageUrl: string;
    imageSize: StudioImageSize;
    aspectRatio: StudioAspectRatio;
    productName: string;
  } | null>(null);

  useEffect(() => {
    if (initialProduct) {
      setSelectedSkuId(initialProduct.i);
      setPrompt(
        `Studio product macro photography of ${initialProduct.n} on a uniform cool pale-gray matte surface, showing exact PCB traces, connectors, and included accessories (${initialProduct.box || 'single board unit'}), soft architectural studio lighting`
      );
    }
  }, [initialProduct]);

  const selectedProduct = BASE_PRODUCTS.find((p) => p.i === selectedSkuId) ?? BASE_PRODUCTS[0];

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (prompt.trim().length < 5) {
      setError('Enter a brief art-direction prompt describing the studio shot.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/ai/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          imageSize,
          aspectRatio,
          productContext: selectedProduct?.n,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Image generation failed.');
      }
      setResult({
        imageUrl: data.imageUrl,
        imageSize: data.imageSize,
        aspectRatio: data.aspectRatio,
        productName: selectedProduct?.title || 'ElectroMartBD Hardware',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate studio image.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const link = document.createElement('a');
    link.href = result.imageUrl;
    link.download = `electromartbd-${selectedProduct.sku.toLowerCase()}-${result.imageSize.toLowerCase()}.png`;
    link.click();
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1.5 border-b border-[#D5D7D2] dark:border-[#252932] pb-6">
        <div className="text-xs font-mono text-[#C93E0E] dark:text-[#FF6428]">
          Commercial Hardware Photography · 1K / 2K / 4K
        </div>
        <h1 className="text-3xl font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-[-0.025em]">
          Catalog Photo Studio
        </h1>
        <p className="text-sm text-[#5A6068] dark:text-[#9198A4] max-w-2xl">
          Produce high-resolution storefront hardware shots, kit flat-lays, and hero frames for any ElectroMartBD SKU, then download or archive directly to Google Drive.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-px bg-[#D5D7D2] dark:bg-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] items-stretch">
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-5 bg-white dark:bg-[#111317] p-6 sm:p-7 space-y-5"
        >
          <div>
            <label htmlFor="studio-product-select" className="block text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] mb-1.5">
              Catalog product reference
            </label>
            <select
              id="studio-product-select"
              value={selectedSkuId}
              onChange={(e) => setSelectedSkuId(Number(e.target.value))}
              className="w-full h-10 px-3 rounded-[2px] bg-white dark:bg-[#181B20] border border-[#B8BCB5] dark:border-[#363C47] text-sm text-[#101214] dark:text-[#F3F4F6] focus:border-[#101214] dark:focus:border-[#FF6428] focus:outline-none"
            >
              {BASE_PRODUCTS.map((item) => (
                <option key={item.i} value={item.i}>
                  {item.sku} — {item.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] mb-1.5">
              Output resolution
            </span>
            <div
              className="grid grid-cols-3 gap-px bg-[#D5D7D2] dark:bg-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]"
              role="group"
              aria-label="Output image resolution"
            >
              {(['1K', '2K', '4K'] as const).map((size) => (
                <button
                  key={size}
                  type="button"
                  aria-pressed={imageSize === size}
                  onClick={() => setImageSize(size)}
                  className={`h-10 px-3 text-xs font-mono font-bold transition-colors whitespace-nowrap ${
                    imageSize === size
                      ? 'bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214]'
                      : 'bg-white dark:bg-[#181B20] text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
            <p className="text-xs text-[#5A6068] dark:text-[#9198A4] mt-1.5">
              1K for rapid catalog thumbnails · 2K for detail zoom · 4K for hero banners & print spec sheets.
            </p>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] mb-1.5">
              Aspect ratio
            </span>
            <div className="grid grid-cols-4 gap-px bg-[#D5D7D2] dark:bg-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
              {(['4:3', '1:1', '16:9', '3:4'] as const).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  aria-pressed={aspectRatio === ratio}
                  onClick={() => setAspectRatio(ratio)}
                  className={`h-10 text-xs font-mono font-semibold transition-colors whitespace-nowrap ${
                    aspectRatio === ratio
                      ? 'bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214]'
                      : 'bg-white dark:bg-[#181B20] text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="studio-prompt" className="block text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] mb-1.5">
              Lighting & staging direction
            </label>
            <textarea
              id="studio-prompt"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[2px] bg-white dark:bg-[#181B20] border border-[#B8BCB5] dark:border-[#363C47] text-sm text-[#101214] dark:text-[#F3F4F6] focus:border-[#101214] dark:focus:border-[#FF6428] focus:outline-none"
            />
          </div>

          {error && (
            <div className="p-3.5 rounded-[2px] bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-900/60 text-xs text-red-800 dark:text-red-300 leading-relaxed">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 px-5 rounded-[2px] bg-[#F2541B] text-[#101214] text-sm font-bold hover:bg-[#FF6428] transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Rendering {imageSize} studio photo…</span>
              </>
            ) : (
              <>
                <Camera className="w-4 h-4" aria-hidden="true" />
                <span>Render {imageSize} studio image</span>
              </>
            )}
          </button>
        </form>

        {/* Optical Preview Stage */}
        <div className="lg:col-span-7 bg-white dark:bg-[#111317] p-6 sm:p-7 space-y-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-4 border-b border-[#EAEAE6] dark:border-[#20242C] pb-3.5">
            <div className="text-sm font-bold text-[#101214] dark:text-[#F3F4F6]">
              Optical Capture Stage
            </div>
            <div className="text-xs font-mono text-[#5A6068] dark:text-[#9198A4]">
              {selectedProduct.sku} · {imageSize} · {aspectRatio}
            </div>
          </div>

          <div className="aspect-[4/3] w-full rounded-[2px] bg-[#EAEAE6] dark:bg-[#0D0F12] border border-[#D5D7D2] dark:border-[#252932] overflow-hidden flex items-center justify-center">
            {loading ? (
              <div className="text-center space-y-2 p-6">
                <Loader2 className="w-6 h-6 animate-spin text-[#C93E0E] dark:text-[#FF6428] mx-auto" />
                <p className="text-sm font-semibold text-[#101214] dark:text-[#F3F4F6]">
                  Composing {imageSize} hardware photograph…
                </p>
                <p className="text-xs text-[#5A6068] dark:text-[#9198A4]">
                  Rendering calibrated studio lighting and lens geometry
                </p>
              </div>
            ) : result ? (
              <img
                src={result.imageUrl}
                alt={`Generated studio photograph of ${result.productName}`}
                className="w-full h-full object-contain bg-[#EAEAE6] dark:bg-[#0D0F12]"
              />
            ) : (
              <div className="text-center max-w-sm p-8 space-y-2">
                <Camera className="w-7 h-7 text-[#5A6068] dark:text-[#9198A4] mx-auto opacity-60" aria-hidden="true" />
                <p className="text-sm font-bold text-[#101214] dark:text-[#F3F4F6]">
                  Ready for studio capture
                </p>
                <p className="text-xs text-[#5A6068] dark:text-[#9198A4] leading-relaxed">
                  Select a catalog SKU, configure resolution and framing ratio, and render publication-grade hardware imagery.
                </p>
              </div>
            )}
          </div>

          {result && (
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleDownload}
                className="h-10 px-4 rounded-[2px] bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-bold hover:bg-[#F2541B] dark:hover:bg-[#FF6428] hover:text-[#101214] inline-flex items-center gap-2 whitespace-nowrap transition-colors"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download {result.imageSize} PNG</span>
              </button>
              {hasWorkspaceToken && (
                <button
                  type="button"
                  onClick={() =>
                    onSavePhotoToDrive(
                      `ElectroMartBD-${selectedProduct.sku}-${result.imageSize}.png`,
                      result.imageUrl
                    )
                  }
                  className="h-10 px-4 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] text-[#101214] dark:text-[#F3F4F6] text-xs font-semibold hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] inline-flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  <HardDrive className="w-4 h-4 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
                  <span>Archive to Google Drive</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
