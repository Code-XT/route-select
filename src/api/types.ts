export type Filter = unknown[];

export interface VndbImage {
  id: string;
  url: string;
  dims: [number, number];
  sexual: number;
  violence: number;
  votecount: number;
  thumbnail?: string;
  thumbnail_dims?: [number, number];
}

export interface VnTitle {
  lang: string;
  title: string;
  latin: string | null;
  main: boolean;
  official: boolean;
}

export interface VnRelation {
  id: string;
  title?: string;
  relation: string;
  relation_official?: boolean;
}

export interface VnTag {
  id: string;
  name: string;
  category?: string;
  spoiler: number;
  rating: number;
  lie?: boolean;
}

export interface VnStaffCredit {
  id: string;
  name: string;
  role: string;
  note?: string | null;
}

export interface VnVaCredit {
  note?: string | null;
  character: { id: string; name: string };
  staff: { id: string; name: string };
}

export interface Vn {
  id: string;
  title: string;
  alttitle: string | null;
  titles?: VnTitle[];
  aliases?: string[];
  olang?: string;
  devstatus?: number;
  image: VndbImage | null;
  screenshots?: VndbImage[];
  relations?: VnRelation[];
  tags?: VnTag[];
  developers?: { id: string; name: string }[];
  staff?: VnStaffCredit[];
  va?: VnVaCredit[];
  description?: string | null;
  length?: number | null;
  length_minutes?: number | null;
  length_votes?: number;
  rating: number | null;
  average?: number | null;
  votecount: number;
  popularity?: number;
  released: string | null;
  languages?: string[];
  platforms?: string[];
}

export interface ReleaseVn {
  id: string;
  title: string;
  rtype?: string;
}

export interface ReleaseLanguage {
  lang: string;
  title?: string | null;
  latin?: string | null;
  mtl?: boolean;
  main?: boolean;
}

export interface ReleaseProducer {
  id: string;
  name: string;
  developer?: boolean;
  publisher?: boolean;
}

export interface Release {
  id: string;
  title: string;
  alttitle: string | null;
  languages: ReleaseLanguage[];
  platforms: string[];
  media?: { medium: string; qty: number }[];
  released: string | null;
  minage: number | null;
  uncensored: boolean | null;
  official: boolean;
  patch: boolean;
  freeware: boolean;
  has_ero?: boolean;
  notes?: string | null;
  images?: (VndbImage & { type?: string })[];
  extlinks?: ExtLink[];
  vns?: ReleaseVn[];
  producers?: ReleaseProducer[];
  resolution?: [number, number] | 'non-standard' | null;
  engine?: string | null;
  voiced?: number | null;
}

export interface ExtLink {
  url: string;
  label: string;
  name: string;
  id: string;
}

export interface Trait {
  id: string;
  name: string;
  group_id: string | null;
  group_name: string | null;
  spoiler: number;
  lie?: boolean;
  sexual?: boolean;
  aliases?: string[];
  description?: string;
  searchable?: boolean;
  applicable?: boolean;
  char_count?: number;
}

export interface Character {
  id: string;
  name: string;
  original: string | null;
  aliases?: string[];
  description?: string | null;
  image: VndbImage | null;
  blood_type?: string | null;
  sex?: [string | null, string | null] | null;
  gender?: [string | null, string | null] | null;
  birthday?: [number, number] | null;
  height?: number | null;
  weight?: number | null;
  bust?: number | null;
  waist?: number | null;
  hips?: number | null;
  cup?: string | null;
  age?: number | null;
  traits?: Trait[];
  vns?: CharacterVn[];
  eye_color?: string | null;
  hair_color?: string | null;
}

export interface CharacterVn {
  id: string;
  title?: string;
  role?: string;
  spoiler?: number;
  notes?: string | null;
}

export interface StaffAlias {
  aid: number;
  name: string;
  latin: string | null;
  ismain: boolean;
}

export interface Staff {
  id: string;
  aid?: number;
  ismain?: boolean;
  name: string;
  original: string | null;
  lang?: string;
  gender?: string | null;
  description?: string | null;
  extlinks?: ExtLink[];
  aliases?: StaffAlias[];
}

export interface Producer {
  id: string;
  name: string;
  original: string | null;
  aliases?: string[];
  lang?: string;
  type?: string;
  description?: string | null;
  extlinks?: ExtLink[];
}

export interface Tag {
  id: string;
  name: string;
  aliases?: string[];
  description?: string;
  category?: string;
  searchable?: boolean;
  applicable?: boolean;
  vn_count?: number;
}

export interface Quote {
  id: string;
  quote: string;
  score?: number;
  vn?: { id: string; title: string } | null;
  character?: { id: string; name: string } | null;
}

export interface UlistEntry {
  id: string;
  vote: number | null;
  notes: string | null;
  started: string | null;
  finished: string | null;
  added: number;
  lastmod: number;
  labels: { id: number; label: string }[];
  vn: Vn;
}

export interface UlistLabel {
  id: number;
  private: boolean;
  label: string;
  count?: number;
}

export interface AuthInfo {
  id: string;
  username: string;
  permissions: ('listread' | 'listwrite' | string)[];
}

export interface QueryResponse<T> {
  results: T[];
  more: boolean;
  count?: number;
}

export interface QueryBody {
  filters?: Filter;
  fields: string;
  sort?: string;
  reverse?: boolean;
  results?: number;
  page?: number;
  count?: boolean;
  user?: string;
}
