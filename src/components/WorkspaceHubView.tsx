import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Loader2,
  PackagePlus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ProductItem } from '../data/catalog';
import {
  fetchDriveFileBlobUrl,
  fetchDriveFileText,
  listDriveFiles,
  readSpreadsheetPreview,
  WorkspaceAuthError,
  type DriveFileItem,
} from '../lib/workspaceApi';
import {
  matchDriveImagesToProducts,
  parseDriveCatalogContent,
} from '../utils/driveCatalog';
import { GoogleSignInButton } from './BrandMark';

interface WorkspaceHubViewProps {
  isCheckingAuth: boolean;
  user: User | null;
  workspaceToken: string | null;
  isSigningIn: boolean;
  authNotice: string | null;
  products: ProductItem[];
  preselectedProductId: number | null;
  driveHeroAssigned: boolean;
  driveAssignedCount: number;
  driveImportedCount: number;
  ordersCount: number;
  cartCount: number;
  onSignIn: () => void;
  onTokenExpired: () => void;
  onAssignDriveHero: (blobUrl: string, fileName: string) => void;
  onAssignDriveProductImage: (productId: number, blobUrl: string, fileName: string) => void;
  onImportDriveProducts: (items: ProductItem[], sourceName: string) => void;
  onResetDriveMedia: () => void;
  onExportCatalogSheet: () => void;
  onExportOrdersSheet: () => void;
  onExportCartSheet: () => void;
  onUploadStoreSummaryToDrive: () => void;
  onRequestDeleteDriveFile: (file: DriveFileItem, onDeleted: () => void) => void;
}

export function WorkspaceHubView({
  isCheckingAuth,
  user,
  workspaceToken,
  isSigningIn,
  authNotice,
  products,
  preselectedProductId,
  driveHeroAssigned,
  driveAssignedCount,
  driveImportedCount,
  ordersCount,
  cartCount,
  onSignIn,
  onTokenExpired,
  onAssignDriveHero,
  onAssignDriveProductImage,
  onImportDriveProducts,
  onResetDriveMedia,
  onExportCatalogSheet,
  onExportOrdersSheet,
  onExportCartSheet,
  onUploadStoreSummaryToDrive,
  onRequestDeleteDriveFile,
}: WorkspaceHubViewProps) {
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [filterMode, setFilterMode] = useState<'all' | 'images' | 'catalog'>(
    preselectedProductId !== null ? 'images' : 'all'
  );
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [filesError, setFilesError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [targetProductId, setTargetProductId] = useState<number>(preselectedProductId ?? 0);
  const [busyFileId, setBusyFileId] = useState<string | null>(null);
  const [autoMatching, setAutoMatching] = useState(false);
  const [imageThumbs, setImageThumbs] = useState<Record<string, string>>({});

  const [sheetPreview, setSheetPreview] = useState<{
    title: string;
    sheetName: string;
    rows: string[][];
  } | null>(null);
  const [loadingSheet, setLoadingSheet] = useState(false);

  useEffect(() => {
    if (preselectedProductId !== null) {
      setTargetProductId(preselectedProductId);
      setFilterMode('images');
    }
  }, [preselectedProductId]);

  const loadFiles = useCallback(
    async (queryText?: string, mode: 'all' | 'images' | 'catalog' = filterMode) => {
      if (!workspaceToken) return;
      setLoadingFiles(true);
      setFilesError(null);
      try {
        const files = await listDriveFiles(workspaceToken, queryText, mode);
        setDriveFiles(files);
      } catch (err) {
        if (err instanceof WorkspaceAuthError) {
          onTokenExpired();
        }
        setFilesError(err instanceof Error ? err.message : 'Unable to load Google Drive files.');
      } finally {
        setLoadingFiles(false);
      }
    },
    [workspaceToken, filterMode, onTokenExpired]
  );

  useEffect(() => {
    if (workspaceToken) {
      void loadFiles(searchTerm, filterMode);
    } else {
      setDriveFiles([]);
      setSheetPreview(null);
    }
  }, [workspaceToken, filterMode, loadFiles]);

  useEffect(() => {
    if (!workspaceToken) return;
    let cancelled = false;
    const imageFiles = driveFiles
      .filter((f) => f.mimeType.startsWith('image/'))
      .slice(0, 8);

    const loadMissingThumbs = async () => {
      for (const imgFile of imageFiles) {
        if (cancelled || imageThumbs[imgFile.id]) continue;
        try {
          const url = await fetchDriveFileBlobUrl(workspaceToken, imgFile.id);
          if (!cancelled) {
            setImageThumbs((prev) => ({ ...prev, [imgFile.id]: url }));
          }
        } catch {
          // Ignore individual thumbnail failures
        }
      }
    };
    void loadMissingThumbs();
    return () => {
      cancelled = true;
    };
  }, [driveFiles, workspaceToken]);

  const handleInspectSheet = async (file: DriveFileItem) => {
    if (!workspaceToken) return;
    setLoadingSheet(true);
    setFilesError(null);
    try {
      const preview = await readSpreadsheetPreview(workspaceToken, file.id);
      setSheetPreview(preview);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        onTokenExpired();
      }
      setFilesError(err instanceof Error ? err.message : 'Unable to read spreadsheet.');
    } finally {
      setLoadingSheet(false);
    }
  };

  const handleApplyImage = async (file: DriveFileItem, mode: 'hero' | 'product') => {
    if (!workspaceToken) return;
    setBusyFileId(file.id);
    setFilesError(null);
    try {
      const blobUrl = imageThumbs[file.id] || (await fetchDriveFileBlobUrl(workspaceToken, file.id));
      if (!imageThumbs[file.id]) {
        setImageThumbs((prev) => ({ ...prev, [file.id]: blobUrl }));
      }
      if (mode === 'hero') {
        onAssignDriveHero(blobUrl, file.name);
        setStatusNotice(`Applied "${file.name}" as the live Storefront Hero image.`);
      } else {
        onAssignDriveProductImage(targetProductId, blobUrl, file.name);
        const prod = products.find((p) => p.i === targetProductId);
        setStatusNotice(`Applied "${file.name}" to ${prod?.title || `Product #${targetProductId}`}.`);
      }
    } catch (err) {
      if (err instanceof WorkspaceAuthError) onTokenExpired();
      setFilesError(err instanceof Error ? err.message : 'Unable to fetch Drive image.');
    } finally {
      setBusyFileId(null);
    }
  };

  const handleAutoMatchDriveImages = async () => {
    if (!workspaceToken) return;
    setAutoMatching(true);
    setFilesError(null);
    setStatusNotice(null);
    try {
      const images = await listDriveFiles(workspaceToken, searchTerm, 'images');
      const matches = matchDriveImagesToProducts(images, products);
      if (matches.length === 0) {
        setStatusNotice(
          `Scanned ${images.length} Drive image${images.length === 1 ? '' : 's'} — no automatic SKU or component filename matches found. Use "Use on Product" or "Set Hero" on any image below.`
        );
        return;
      }
      let applied = 0;
      for (const match of matches) {
        const blobUrl = imageThumbs[match.fileId] || (await fetchDriveFileBlobUrl(workspaceToken, match.fileId));
        if (match.target === 'hero') {
          onAssignDriveHero(blobUrl, match.fileName);
        } else {
          onAssignDriveProductImage(match.target, blobUrl, match.fileName);
        }
        applied++;
      }
      setStatusNotice(
        `Matched and applied ${applied} Google Drive image${applied === 1 ? '' : 's'} to your live storefront.`
      );
    } catch (err) {
      if (err instanceof WorkspaceAuthError) onTokenExpired();
      setFilesError(err instanceof Error ? err.message : 'Auto-matching Drive images failed.');
    } finally {
      setAutoMatching(false);
    }
  };

  const handleImportCatalogFile = async (file: DriveFileItem) => {
    if (!workspaceToken) return;
    setBusyFileId(file.id);
    setFilesError(null);
    setStatusNotice(null);
    try {
      const rawText = await fetchDriveFileText(workspaceToken, file);
      const nextStartId = products.reduce((max, p) => Math.max(max, p.i), 99) + 1;
      const imported = parseDriveCatalogContent(rawText, file.name, nextStartId);
      if (imported.length === 0) {
        setFilesError(
          `No valid product rows found in "${file.name}". Ensure columns or fields include product name and BDT price.`
        );
        return;
      }
      onImportDriveProducts(imported, file.name);
      setStatusNotice(
        `Imported ${imported.length} product listing${imported.length === 1 ? '' : 's'} from "${file.name}" into the catalog.`
      );
    } catch (err) {
      if (err instanceof WorkspaceAuthError) onTokenExpired();
      setFilesError(err instanceof Error ? err.message : 'Unable to import file from Google Drive.');
    } finally {
      setBusyFileId(null);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="bg-white dark:bg-[#111317] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] p-12 flex items-center justify-center gap-3 text-sm text-[#5A6068] dark:text-[#9198A4]">
        <Loader2 className="w-4 h-4 animate-spin text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
        <span>Checking Google Workspace connection…</span>
      </div>
    );
  }

  // Strictly gated signed-out connect screen — zero fake or seeded Drive/Sheets data
  if (!user || !workspaceToken) {
    return (
      <div className="max-w-2xl mx-auto bg-white dark:bg-[#111317] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] overflow-hidden">
        <div className="p-8 sm:p-10 space-y-6">
          <div className="space-y-2">
            <div className="text-xs font-mono text-[#C93E0E] dark:text-[#FF6428]">
              Google Drive & Google Sheets Integration
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-[-0.025em]">
              Connect Your Google Drive Media & Spreadsheets
            </h1>
            <p className="text-sm text-[#5A6068] dark:text-[#9198A4] leading-relaxed">
              Sign in with Google to browse your real Drive hardware photographs, assign product or hero images to the live storefront, import JSON/CSV/Sheets product catalogs, and export orders or BOMs. Every write or deletion requires confirmation.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#D5D7D2] dark:bg-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
            <div className="bg-[#FAFAF8] dark:bg-[#181B20] p-4 space-y-1.5">
              <div className="text-sm font-bold text-[#101214] dark:text-[#F3F4F6] flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
                <span>Drive Images & Assets</span>
              </div>
              <p className="text-xs text-[#5A6068] dark:text-[#9198A4] leading-relaxed">
                Load verified product photos and hero banners from Drive, or match filenames like ESP32, Uno, SG90, and rover directly to catalog SKUs.
              </p>
            </div>
            <div className="bg-[#FAFAF8] dark:bg-[#181B20] p-4 space-y-1.5">
              <div className="text-sm font-bold text-[#101214] dark:text-[#F3F4F6] flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
                <span>Sheets & Ledger Sync</span>
              </div>
              <p className="text-xs text-[#5A6068] dark:text-[#9198A4] leading-relaxed">
                Import custom JSON/CSV/Sheet product rows into the storefront, or export your inventory, orders, and cart BOM to Google Sheets.
              </p>
            </div>
          </div>

          {authNotice && (
            <div className="p-3.5 rounded-[2px] bg-[#FBF6F3] dark:bg-[#211712] border border-[#E8C5B3] dark:border-[#573321] text-xs text-[#101214] dark:text-[#F3F4F6]">
              {authNotice}
            </div>
          )}

          <div className="pt-1 flex flex-wrap items-center gap-4">
            <GoogleSignInButton
              onClick={onSignIn}
              disabled={isSigningIn}
              label={isSigningIn ? 'Connecting Google…' : 'Sign in with Google'}
            />
            <span className="text-xs text-[#5A6068] dark:text-[#9198A4]">
              {user
                ? `Signed in as ${user.email} — reconnect to refresh Drive & Sheets access.`
                : 'Popup sign-in with in-memory token protection.'}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#D5D7D2] dark:border-[#252932] pb-6">
        <div className="space-y-1">
          <div className="text-xs font-mono text-[#C93E0E] dark:text-[#FF6428]">
            Connected · {user.email}
          </div>
          <h1 className="text-3xl font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-[-0.025em]">
            Google Drive Media & Workspace
          </h1>
          <p className="text-sm text-[#5A6068] dark:text-[#9198A4]">
            Load live product imagery and JSON/CSV/Sheets catalogs from your Google Drive, or export ledgers and BOM spreadsheets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void handleAutoMatchDriveImages()}
            disabled={autoMatching}
            className="h-10 px-4 rounded-[2px] bg-[#F2541B] text-[#101214] text-xs font-bold hover:bg-[#FF6428] inline-flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            {autoMatching ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>Auto-match Drive photos</span>
          </button>
          <button
            type="button"
            onClick={() => void loadFiles(searchTerm, filterMode)}
            disabled={loadingFiles}
            className="h-10 px-4 rounded-[2px] bg-white dark:bg-[#111317] border border-[#B8BCB5] dark:border-[#363C47] text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] inline-flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Active Drive Storefront Status Bar */}
      {(driveHeroAssigned || driveAssignedCount > 0 || driveImportedCount > 0) && (
        <div className="bg-white dark:bg-[#111317] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-[#101214] dark:text-[#F3F4F6] font-medium">
            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
              <Check className="w-4 h-4" aria-hidden="true" />
              Active Drive storefront overrides:
            </span>
            {driveHeroAssigned && <span>Custom Hero Banner</span>}
            {driveAssignedCount > 0 && (
              <span>
                {driveAssignedCount} product photo{driveAssignedCount === 1 ? '' : 's'}
              </span>
            )}
            {driveImportedCount > 0 && (
              <span>
                {driveImportedCount} imported catalog item{driveImportedCount === 1 ? '' : 's'}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onResetDriveMedia}
            className="text-xs font-semibold text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6] inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset to defaults</span>
          </button>
        </div>
      )}

      {statusNotice && (
        <div className="p-4 rounded-[2px] bg-[#FBF6F3] dark:bg-[#211712] border border-[#E8C5B3] dark:border-[#573321] text-sm text-[#101214] dark:text-[#F3F4F6]">
          {statusNotice}
        </div>
      )}

      {filesError && (
        <div className="p-4 rounded-[2px] bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-900/60 text-sm text-red-800 dark:text-red-300 flex items-center justify-between gap-4">
          <span>{filesError}</span>
          <button
            type="button"
            onClick={onSignIn}
            className="h-8 px-3 rounded-[2px] bg-white dark:bg-[#181B20] border border-red-300 dark:border-red-800 text-xs font-semibold text-red-900 dark:text-red-200 whitespace-nowrap"
          >
            Reconnect Google
          </button>
        </div>
      )}

      {/* Quick Export Matrix (hairline joined) */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-[#D5D7D2] dark:bg-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
        <button
          type="button"
          onClick={onExportCatalogSheet}
          className="text-left p-5 bg-white dark:bg-[#111317] hover:bg-[#FAFAF8] dark:hover:bg-[#181B20] transition-colors space-y-2"
        >
          <FileSpreadsheet className="w-4 h-4 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
          <div className="text-sm font-bold text-[#101214] dark:text-[#F3F4F6]">
            Export {products.length}-SKU Catalog
          </div>
          <p className="text-xs text-[#5A6068] dark:text-[#9198A4] leading-relaxed">
            Create a Google Sheet with SKUs, prices, stock counts, and safety notes.
          </p>
        </button>

        <button
          type="button"
          onClick={onExportOrdersSheet}
          className="text-left p-5 bg-white dark:bg-[#111317] hover:bg-[#FAFAF8] dark:hover:bg-[#181B20] transition-colors space-y-2"
        >
          <FileSpreadsheet className="w-4 h-4 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
          <div className="text-sm font-bold text-[#101214] dark:text-[#F3F4F6]">
            Export Orders Ledger ({ordersCount})
          </div>
          <p className="text-xs text-[#5A6068] dark:text-[#9198A4] leading-relaxed">
            Sync placed orders, delivery zones, and totals to Google Sheets.
          </p>
        </button>

        <button
          type="button"
          onClick={onExportCartSheet}
          className="text-left p-5 bg-white dark:bg-[#111317] hover:bg-[#FAFAF8] dark:hover:bg-[#181B20] transition-colors space-y-2"
        >
          <FileSpreadsheet className="w-4 h-4 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
          <div className="text-sm font-bold text-[#101214] dark:text-[#F3F4F6]">
            Export Cart BOM ({cartCount})
          </div>
          <p className="text-xs text-[#5A6068] dark:text-[#9198A4] leading-relaxed">
            Convert your active shopping cart into a shareable Google Sheet BOM.
          </p>
        </button>

        <button
          type="button"
          onClick={onUploadStoreSummaryToDrive}
          className="text-left p-5 bg-white dark:bg-[#111317] hover:bg-[#FAFAF8] dark:hover:bg-[#181B20] transition-colors space-y-2"
        >
          <Upload className="w-4 h-4 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
          <div className="text-sm font-bold text-[#101214] dark:text-[#F3F4F6]">
            Save Spec Brief to Drive
          </div>
          <p className="text-xs text-[#5A6068] dark:text-[#9198A4] leading-relaxed">
            Upload a timestamped ElectroMartBD order & inventory manifest to Drive.
          </p>
        </button>
      </section>

      {/* Live Google Drive Media & Files Browser + Sheet Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-px bg-[#D5D7D2] dark:bg-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] items-stretch">
        <section className="lg:col-span-7 bg-white dark:bg-[#111317] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#101214] dark:text-[#F3F4F6] flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-[#5A6068] dark:text-[#9198A4]" aria-hidden="true" />
              <span>Google Drive Assets</span>
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadFiles(searchTerm, filterMode);
              }}
              className="flex items-center gap-1.5"
            >
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#5A6068] dark:text-[#9198A4] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <label htmlFor="drive-search" className="sr-only">
                  Search Google Drive files
                </label>
                <input
                  id="drive-search"
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search Drive…"
                  className="h-9 pl-8 pr-3 rounded-[2px] bg-white dark:bg-[#181B20] border border-[#B8BCB5] dark:border-[#363C47] text-xs text-[#101214] dark:text-[#F3F4F6] placeholder:text-[#787F8A] dark:placeholder:text-[#6B7280] focus:border-[#101214] dark:focus:border-[#FF6428] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="h-9 px-3.5 rounded-[2px] bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-bold hover:bg-[#F2541B] dark:hover:bg-[#FF6428] hover:text-[#101214] whitespace-nowrap transition-colors"
              >
                Search
              </button>
            </form>
          </div>

          {/* Filter Mode Tabs + Target Product Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#D5D7D2] dark:border-[#252932]">
            <div className="flex items-center gap-4">
              {(
                [
                  ['all', 'All files'],
                  ['images', 'Images'],
                  ['catalog', 'Sheets / CSV / JSON'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFilterMode(mode)}
                  className={`pb-1 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    filterMode === mode
                      ? 'border-[#F2541B] text-[#101214] dark:text-[#F3F4F6]'
                      : 'border-transparent text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="drive-target-product" className="text-xs text-[#5A6068] dark:text-[#9198A4] whitespace-nowrap">
                Apply image to:
              </label>
              <select
                id="drive-target-product"
                value={targetProductId}
                onChange={(e) => setTargetProductId(Number(e.target.value))}
                className="h-8 px-2.5 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] bg-white dark:bg-[#181B20] text-xs text-[#101214] dark:text-[#F3F4F6] max-w-[200px]"
              >
                {products.map((p) => (
                  <option key={p.i} value={p.i}>
                    {p.sku} · {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loadingFiles ? (
            <div className="space-y-2 py-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-14 rounded-[2px] bg-[#EAEAE6] dark:bg-[#181B20] animate-pulse" />
              ))}
            </div>
          ) : driveFiles.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#5A6068] dark:text-[#9198A4]">
              No matching files found in your Google Drive for this filter.
            </div>
          ) : (
            <div className="divide-y divide-[#D5D7D2] dark:divide-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
              {driveFiles.map((file) => {
                const isSheet = file.mimeType === 'application/vnd.google-apps.spreadsheet';
                const isImage = file.mimeType.startsWith('image/');
                const isCatalogImportable =
                  isSheet ||
                  file.mimeType === 'application/json' ||
                  file.mimeType === 'text/csv' ||
                  file.name.toLowerCase().endsWith('.json') ||
                  file.name.toLowerCase().endsWith('.csv');
                const isBusy = busyFileId === file.id;

                return (
                  <div key={file.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {isImage && imageThumbs[file.id] ? (
                        <img
                          src={imageThumbs[file.id]}
                          alt={file.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-[2px] object-cover border border-[#D5D7D2] dark:border-[#252932] shrink-0 bg-white"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-[2px] border border-[#D5D7D2] dark:border-[#252932] bg-[#F2F2EF] dark:bg-[#181B20] flex items-center justify-center shrink-0 text-[#5A6068] dark:text-[#9198A4]">
                          {isImage ? (
                            <ImageIcon className="w-4 h-4" aria-hidden="true" />
                          ) : isSheet ? (
                            <FileSpreadsheet className="w-4 h-4 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
                          ) : (
                            <HardDrive className="w-4 h-4" aria-hidden="true" />
                          )}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[#101214] dark:text-[#F3F4F6] truncate">
                          {file.name}
                        </div>
                        <div className="text-xs text-[#5A6068] dark:text-[#9198A4] font-mono">
                          {isSheet ? 'Google Sheet' : file.mimeType.split('/').pop()}
                          {file.modifiedTime ? ` · ${file.modifiedTime.slice(0, 10)}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                      {isImage && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleApplyImage(file, 'product')}
                            className="h-8 px-2.5 rounded-[2px] bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-semibold hover:bg-[#F2541B] dark:hover:bg-[#FF6428] hover:text-[#101214] whitespace-nowrap disabled:opacity-50"
                          >
                            {isBusy ? 'Loading…' : 'Use on Product'}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleApplyImage(file, 'hero')}
                            className="h-8 px-2.5 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] whitespace-nowrap disabled:opacity-50"
                          >
                            Set Hero
                          </button>
                        </>
                      )}

                      {isCatalogImportable && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleImportCatalogFile(file)}
                          className="h-8 px-2.5 rounded-[2px] bg-[#FBF6F3] dark:bg-[#211712] border border-[#E8C5B3] dark:border-[#573321] text-xs font-semibold text-[#C93E0E] dark:text-[#FF6428] hover:border-[#F2541B] inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
                        >
                          <PackagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Import</span>
                        </button>
                      )}

                      {isSheet && (
                        <button
                          type="button"
                          onClick={() => void handleInspectSheet(file)}
                          className="h-8 px-2.5 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] whitespace-nowrap"
                        >
                          Preview
                        </button>
                      )}

                      {file.webViewLink && (
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${file.name} in Google Drive`}
                          className="w-8 h-8 rounded-[2px] border border-[#D5D7D2] dark:border-[#252932] text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6] flex items-center justify-center"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          onRequestDeleteDriveFile(file, () => {
                            setDriveFiles((prev) => prev.filter((item) => item.id !== file.id));
                          })
                        }
                        aria-label={`Delete ${file.name} from Google Drive`}
                        className="w-8 h-8 rounded-[2px] border border-[#D5D7D2] dark:border-[#252932] text-[#5A6068] dark:text-[#9198A4] hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-900 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Live Google Sheet Preview Panel */}
        <section className="lg:col-span-5 bg-white dark:bg-[#111317] p-6 space-y-4">
          <h2 className="text-base font-bold text-[#101214] dark:text-[#F3F4F6]">
            Spreadsheet Preview
          </h2>
          {loadingSheet ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-[#5A6068] dark:text-[#9198A4]">
              <Loader2 className="w-4 h-4 animate-spin text-[#C93E0E] dark:text-[#FF6428]" />
              <span>Reading sheet values…</span>
            </div>
          ) : sheetPreview ? (
            <div className="space-y-3">
              <div className="text-xs font-mono text-[#5A6068] dark:text-[#9198A4]">
                {sheetPreview.title} · Tab: {sheetPreview.sheetName}
              </div>
              {sheetPreview.rows.length === 0 ? (
                <p className="text-sm text-[#5A6068] dark:text-[#9198A4]">
                  This sheet tab is currently empty.
                </p>
              ) : (
                <div className="overflow-x-auto border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
                  <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                    <tbody>
                      {sheetPreview.rows.slice(0, 12).map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className={
                            rIdx === 0
                              ? 'bg-[#F2F2EF] dark:bg-[#181B20] font-semibold text-[#101214] dark:text-[#F3F4F6]'
                              : 'border-t border-[#D5D7D2] dark:border-[#252932] text-[#5A6068] dark:text-[#9198A4]'
                          }
                        >
                          {row.slice(0, 5).map((cell, cIdx) => (
                            <td key={cIdx} className="px-3 py-2 max-w-[140px] truncate">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-[#5A6068] dark:text-[#9198A4] leading-relaxed">
              Select <strong className="text-[#101214] dark:text-[#F3F4F6]">Preview</strong> on any Google Sheet in your Drive list to inspect live cells here, or select <strong className="text-[#101214] dark:text-[#F3F4F6]">Import</strong> on any Google Sheet, CSV, or JSON catalog file to merge products directly into the storefront.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
