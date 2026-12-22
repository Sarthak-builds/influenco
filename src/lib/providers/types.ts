export interface RawPost {
  igPostId: string;
  username: string;
  caption: string;
  hashtags: string[];
  likes: number;
  comments: number;
  mediaType: "image" | "video" | "carousel";
  postedAt: string; // ISO
}

export interface RawProfile {
  username: string;
  fullName?: string;
  bio: string;
  followers: number;
  following: number;
  posts: number;
  countryCode?: string;
  language?: string;
  publicEmail?: string;
}

export interface DiscoveryProvider {
  searchByHashtag(tags: string[], limit: number): Promise<RawPost[]>;
  searchByKeyword(q: string, limit: number): Promise<RawProfile[]>;
  getProfiles(usernames: string[]): Promise<RawProfile[]>;
  getPosts(username: string, n: number): Promise<RawPost[]>;
  /** What this instance has spent, in US cents. Absent for free providers. */
  spentCents?(): number;
}
