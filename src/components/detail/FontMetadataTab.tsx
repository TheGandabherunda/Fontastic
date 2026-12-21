import React from 'react';
import type { FontItem, FontLicense } from '@shared/types';
import { useShallow } from 'zustand/react/shallow';
import { CustomDropdown } from '@/components/ui/custom-dropdown';
import { resolveTagColor, useResolvedTheme } from '@/lib/themePalettes';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

const LICENSE_TYPES: Array<{ value: FontLicense['license_type']; label: string }> = [
  { value: 'Commercial', label: 'Commercial' },
  { value: 'Open Source', label: 'Open Source' },
  { value: 'Trial', label: 'Trial' },
  { value: 'Custom', label: 'Custom' },
];

function computeLicenseBadge(license: FontLicense): { label: string; className: string } | null {
  if (
    license.seats_total !== null &&
    license.seats_used !== null &&
    license.seats_used > license.seats_total
  ) {
    return {
      label: `Over Seat Limit (${license.seats_used}/${license.seats_total})`,
      className: 'bg-red-500/15 text-red-700 dark:text-red-300',
    };
  }
  if (license.expires_at) {
    const daysLeft = Math.ceil(
      (new Date(license.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    );
    if (daysLeft < 0) {
      return {
        label: 'License Expired',
        className: 'bg-red-500/15 text-red-700 dark:text-red-300',
      };
    }
    if (daysLeft <= 30) {
      return {
        label: `Expires in ${daysLeft}d`,
        className: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
      };
    }
  }
  return {
    label: 'Active License',
    className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  };
}

export function FontMetadataTab({ font }: { font: FontItem }) {
  const resolvedTheme = useResolvedTheme();
  const {
    tags,
    selectedFontTags,
    fontLicenses,
    addTagToFont,
    removeTagFromFont,
    upsertLicense,
    removeLicense,
  } = useFontStore(
    useShallow((s) => ({
      tags: s.tags,
      selectedFontTags: s.selectedFontTags,
      fontLicenses: s.fontLicenses,
      addTagToFont: s.addTagToFont,
      removeTagFromFont: s.removeTagFromFont,
      upsertLicense: s.upsertLicense,
      removeLicense: s.removeLicense,
    }))
  );

  const familyKey = font.google_family || font.family;
  const existingLicense = fontLicenses.find((l) => l.font_family === familyKey) ?? null;

  const [editingLicense, setEditingLicense] = React.useState(false);
  const [licenseType, setLicenseType] = React.useState<FontLicense['license_type']>(
    existingLicense?.license_type ?? 'Commercial'
  );
  const [seatsUsed, setSeatsUsed] = React.useState(
    existingLicense?.seats_used != null ? String(existingLicense.seats_used) : ''
  );
  const [seatsTotal, setSeatsTotal] = React.useState(
    existingLicense?.seats_total != null ? String(existingLicense.seats_total) : ''
  );
  const [expiresAt, setExpiresAt] = React.useState(existingLicense?.expires_at ?? '');
  const [vendor, setVendor] = React.useState(existingLicense?.vendor ?? '');
  const [notes, setNotes] = React.useState(existingLicense?.notes ?? '');

  React.useEffect(() => {
    setEditingLicense(false);
    setLicenseType(existingLicense?.license_type ?? 'Commercial');
    setSeatsUsed(existingLicense?.seats_used != null ? String(existingLicense.seats_used) : '');
    setSeatsTotal(existingLicense?.seats_total != null ? String(existingLicense.seats_total) : '');
    setExpiresAt(existingLicense?.expires_at ?? '');
    setVendor(existingLicense?.vendor ?? '');
    setNotes(existingLicense?.notes ?? '');
  }, [familyKey, existingLicense]);

  const assignedIds = new Set(selectedFontTags.map((t) => t.id));

  let languages: string[] = [];
  if (font.languages) {
    try {
      languages = JSON.parse(font.languages) as string[];
    } catch {
      languages = [];
    }
  }

  const rows: Array<[string, string | null | undefined]> = [
    ['Full Name', font.full_name],
    ['PostScript Name', font.postscript_name],
    ['Category', font.category || undefined],
    ['Foundry', font.foundry],
    ['Designer', font.designer],
    ['Version', font.version_str],
    ['x-Height Ratio', font.x_height_ratio ? font.x_height_ratio.toFixed(3) : undefined],
    ['Cap-Height Ratio', font.cap_height_ratio ? font.cap_height_ratio.toFixed(3) : undefined],
    ['Stroke Contrast', font.contrast_level || undefined],
    ['File Size', `${(font.file_size / 1024).toFixed(1)} KB`],
    ['System Status', font.installed_in_windows ? 'Installed on system' : 'Managed by Fontastic'],
    ['File Path', font.file_path],
    ['SHA-256', font.content_hash],
  ];

  const handleSaveLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedUsed = seatsUsed.trim() ? parseInt(seatsUsed, 10) : null;
    const parsedTotal = seatsTotal.trim() ? parseInt(seatsTotal, 10) : null;
    await upsertLicense({
      font_family: familyKey,
      license_type: licenseType,
      seats_used: parsedUsed !== null && !Number.isNaN(parsedUsed) ? Math.max(0, parsedUsed) : null,
      seats_total:
        parsedTotal !== null && !Number.isNaN(parsedTotal) ? Math.max(0, parsedTotal) : null,
      expires_at: expiresAt.trim() || null,
      vendor: vendor.trim() || null,
      notes: notes.trim() || null,
    });
    setEditingLicense(false);
  };

  const licenseBadge = existingLicense ? computeLicenseBadge(existingLicense) : null;

  return (
    <div className="space-y-5 text-xs">
      <div className="space-y-2">
        <div className="font-semibold text-foreground">Tags</div>
        {tags.length === 0 ? (
          <p className="text-muted-foreground">
            Create tags in the left sidebar to assign them here.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => {
              const active = assignedIds.has(tag.id);
              return (
                <button
                  key={tag.id}
                  onClick={() =>
                    active
                      ? void removeTagFromFont(font.id, tag.id)
                      : void addTagToFont(font.id, tag.id)
                  }
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-card text-muted-foreground hover:bg-accent hover:text-foreground'
                  )}
                >
                  <span
                    className={cn(
                      'h-2 w-2 rounded-full',
                      active && (!tag.color || tag.color === 'neutral') && 'bg-primary-foreground'
                    )}
                    style={
                      active && (!tag.color || tag.color === 'neutral')
                        ? undefined
                        : { backgroundColor: resolveTagColor(tag.color, resolvedTheme) }
                    }
                  />
                  <span>{tag.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {languages.length > 0 && (
        <div className="space-y-1.5">
          <div className="font-semibold text-foreground">Supported Scripts</div>
          <div className="flex flex-wrap gap-1">
            {languages.map((lang) => (
              <span
                key={lang}
                className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
              >
                {lang}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2 border-t pt-3">
        <div className="font-semibold text-foreground">Metadata</div>
        <dl className="space-y-2">
          {rows.map(([label, val]) =>
            val ? (
              <div key={label} className="grid grid-cols-[115px_1fr] gap-2">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="break-all font-mono text-[11px]">{val}</dd>
              </div>
            ) : null
          )}
        </dl>
      </div>

      <div className="space-y-2.5 border-t pt-3" data-testid="font-license-tracker">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-foreground">License &amp; Seat Tracking</span>
            {licenseBadge && (
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10.5px] font-semibold',
                  licenseBadge.className
                )}
              >
                {licenseBadge.label}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setEditingLicense((prev) => !prev)}
            className="rounded-lg bg-muted px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-accent"
          >
            {editingLicense ? 'Cancel' : existingLicense ? 'Edit License' : 'Track License'}
          </button>
        </div>

        {!editingLicense && existingLicense && (
          <div className="space-y-1.5 rounded-xl bg-card p-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div>
                <div className="text-[10px] text-muted-foreground">Type</div>
                <div className="font-medium">{existingLicense.license_type}</div>
              </div>
              <div>
                <div className="text-[10px] text-muted-foreground">Seats</div>
                <div className="font-mono">
                  {existingLicense.seats_used ?? '—'} / {existingLicense.seats_total ?? '—'}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-muted-foreground">Expires</div>
                <div className="font-mono">{existingLicense.expires_at || 'Perpetual'}</div>
              </div>
              <div>
                <div className="text-[10px] text-muted-foreground">Vendor</div>
                <div className="truncate">{existingLicense.vendor || '—'}</div>
              </div>
            </div>
            {existingLicense.notes && (
              <p className="pt-1 text-[11px] text-muted-foreground">{existingLicense.notes}</p>
            )}
          </div>
        )}

        {editingLicense && (
          <form
            onSubmit={(e) => void handleSaveLicense(e)}
            className="space-y-3 rounded-xl bg-card p-3.5"
          >
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="space-y-1">
                <span className="block text-[10.5px] text-muted-foreground">License Type</span>
                <CustomDropdown
                  value={licenseType}
                  onChange={(v) => setLicenseType(v as FontLicense['license_type'])}
                  options={LICENSE_TYPES}
                  ariaLabel="License type"
                  searchPlaceholder="Search type..."
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10.5px] text-muted-foreground">Seats Used</label>
                <input
                  type="number"
                  min={0}
                  value={seatsUsed}
                  onChange={(e) => setSeatsUsed(e.target.value)}
                  placeholder="e.g. 2"
                  aria-label="Seats used"
                  className="h-8 w-full rounded-xl bg-muted px-2.5 text-xs outline-none focus:bg-accent"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10.5px] text-muted-foreground">Total Seats</label>
                <input
                  type="number"
                  min={0}
                  value={seatsTotal}
                  onChange={(e) => setSeatsTotal(e.target.value)}
                  placeholder="e.g. 5"
                  aria-label="Total seats"
                  className="h-8 w-full rounded-xl bg-muted px-2.5 text-xs outline-none focus:bg-accent"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10.5px] text-muted-foreground">Expires On</label>
                <input
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  aria-label="License expiration date"
                  className="h-8 w-full rounded-xl bg-muted px-2.5 text-xs outline-none focus:bg-accent"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="Vendor or Foundry URL..."
                aria-label="License vendor"
                className="h-8 rounded-xl bg-muted px-2.5 text-xs outline-none focus:bg-accent"
              />
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="License key / invoice / notes..."
                aria-label="License notes"
                className="h-8 rounded-xl bg-muted px-2.5 text-xs outline-none focus:bg-accent"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              {existingLicense && (
                <button
                  type="button"
                  onClick={() => {
                    void removeLicense(familyKey);
                    setEditingLicense(false);
                  }}
                  className="rounded-xl bg-muted px-3 py-1.5 text-xs font-medium text-destructive hover:bg-accent"
                >
                  Clear License
                </button>
              )}
              <button
                type="submit"
                className="rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                Save License
              </button>
            </div>
          </form>
        )}
      </div>

      {font.license && (
        <div className="space-y-1.5 border-t pt-3">
          <div className="font-semibold text-foreground">Embedded Font License</div>
          <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-card p-3 text-[11px] text-muted-foreground">
            {font.license}
          </pre>
        </div>
      )}
    </div>
  );
}
