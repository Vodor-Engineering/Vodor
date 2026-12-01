// The shop's own written content (FAQ and policy). Products and categories come from the API (api.ts).
import contentJson from "@/data/content.json";
import { BRAND } from "./shop";

export const content = contentJson;

export const rebrand = (s: string) => s.replaceAll("MaisonVarro", BRAND);
