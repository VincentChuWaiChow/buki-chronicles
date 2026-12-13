import periodsJson from './data/periods.json';
import artifactsJson from './data/artifacts.json';
import sourcesJson from './data/sources.json';
import assetsJson from './data/assets.json';

export interface Names { en: string; ja: string; romaji: string; pronunciation?: string }
export interface Sourced { text: string; sources: string[] }
export interface Source { title: string; publisher: string; url: string; kind: string; accessed: string }

export interface Period {
  id: string;
  name: Names;
  dates: string;
  sortYear: number;
  status: 'open' | 'planned';
  datesVerified: boolean;
  dateNote: string;
  sources: string[];
  introduction?: string[];
  introductionSources?: string[];
  developments?: Sourced[];
}

export interface Annotation { id: string; anchor: string; term: Names; text: string; sources: string[] }
/** A model parameter. Measured ones carry a source and the museum's own label; the key's suffix gives the unit. */
export interface Param { value: number; note: string; source?: string; label?: string }

export interface Artifact {
  id: string;
  periodId: string;
  name: Names;
  dating: string;
  /** Heading over the annotated features, e.g. 'Features of the blade' or 'Parts of the gun'. */
  featuresHeading: string;
  summary: Sourced;
  sections: (Sourced & { heading: string })[];
  model: {
    /** Which builder in scripts/build-models.mjs makes the schematic GLB. */
    form: 'curved-blade' | 'spear-head' | 'matchlock';
    src: string;
    still?: string;
    /** Pixel size of the still, written by scripts/render-stills.mjs. */
    stillSize?: { width: number; height: number };
    kind: string;
    label: string;
    description: string;
    alt: string;
    parameters: { measured: Record<string, Param>; assumed: Record<string, Param> };
  };
  /** AI-generated video extras, each shown in a labelled dialog. Empty when there are none. */
  clips: Clip[];
  /** A museum's own photograph of a comparable object, shown first where one may be reused. */
  museumPhoto?: MuseumPhoto;
  /** An AI-generated, photorealistic illustration of the type of object, shown labelled beside the facts. */
  photo?: Photo;
  annotations: Annotation[];
}

export interface Photo {
  /** Large WebP; `srcSmall` is the same image at half the width for narrow screens. */
  src: string;
  srcSmall: string;
  width: number;
  height: number;
  alt: string;
  /** Where the image departs from the evidence: what was generated rather than taken from a record. */
  description: string;
}

/** A photograph from a museum's open-access collection: `description` says how the object relates to the exhibit. */
export interface MuseumPhoto extends Photo {
  museum: { objectId: number; title: string; date: string; accession: string; credit: string; url: string };
}

export interface Clip {
  id: string;
  /** Visible text of the toolbar button that opens the clip. */
  button: string;
  src: string;
  poster: string;
  width: number;
  height: number;
  durationS: number;
  /** Set for a seamless 360° turn, so the video repeats instead of stopping. */
  loop?: boolean;
  label: string;
  description: string;
}

export interface Asset {
  path: string;
  type: string;
  origin: string;
  label: string;
  rights: string;
  generation?: Record<string, unknown>;
  /** For museum photographs: the object, the image file it was cut from, and what the project changed. */
  museum?: Record<string, unknown>;
}

export const periods = (periodsJson as Period[]).slice().sort((a, b) => a.sortYear - b.sortYear);
// Exhibits differ in their parameter keys, so the JSON literal type is a union TypeScript cannot compare
// with Artifact directly; tests/data.test.mjs checks the shape instead.
export const artifacts = artifactsJson as unknown as Artifact[];
export const sources = sourcesJson as Record<string, Source>;
export const assets = assetsJson as Asset[];

export const periodById = (id: string) => periods.find((p) => p.id === id);
export const artifactById = (id: string) => artifacts.find((a) => a.id === id);
export const artifactsForPeriod = (id: string) => artifacts.filter((a) => a.periodId === id);
export const assetByPath = (path: string) => assets.find((a) => a.path === path);
