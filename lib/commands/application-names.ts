/** Closed aliases only: installed-package discovery must still verify a launcher. */
const knownApplications = [
  { name: 'youtube', packageName: 'com.google.android.youtube', aliases: ['youtube', 'you tube'] },
  { name: 'chrome', packageName: 'com.android.chrome', aliases: ['chrome', 'google chrome', 'googlechrome'] },
  { name: 'drive', packageName: 'com.google.android.apps.docs', aliases: ['drive', 'google drive', 'googledrive', 'gdrive'] },
  { name: 'settings', packageName: 'com.android.settings', aliases: ['settings', 'cai dat'] },
] as const;
const foldName = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().trim().replace(/\s+/g, ' ');
export const applicationPackageAliases: Readonly<Record<string, string>> = Object.freeze(Object.fromEntries(knownApplications.flatMap(app => app.aliases.map(alias => [alias, app.packageName]))));
export function knownApplicationPackage(name: string): string | undefined {
  const key = foldName(name);
  return Object.hasOwn(applicationPackageAliases, key) ? applicationPackageAliases[key] : undefined;
}
export function canonicalApplicationName(name: string): string {
  const key = foldName(name);
  return knownApplications.find(app => (app.aliases as readonly string[]).includes(key))?.name ?? key;
}
// Notes is a family, not a guessed Samsung package on every Android phone.
export const isNotesApplicationName = (name: string) => /^(?:notes?|ghi chu)$/.test(foldName(name));
export const knownNotesPackages: readonly string[] = Object.freeze(['com.miui.notes', 'com.samsung.android.app.notes', 'com.google.android.keep']);
