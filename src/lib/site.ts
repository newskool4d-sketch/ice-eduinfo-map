import { ACTIVE_PROFILE } from "./profiles";

/** Where the app is published. VWorld's key is registered for this address. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL
  || (ACTIVE_PROFILE.id === "incheon" ? "https://ice-eduinfo-map.vercel.app" : "https://jb-edu-map.vercel.app");

/**
 * VWorld's key for the basemap and the buildings. The page uses it, so anyone can
 * read it. Built into the page; an empty string is the same as no key.
 */
export const VWORLD_KEY = process.env.NEXT_PUBLIC_VWORLD_KEY;
