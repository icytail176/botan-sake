import zh from '../../data/zh-CN.json';
import { withBase, statusLabel, type Product, type Appearance } from './catalog';

export type Language = 'ja' | 'zh';
export const route = (lang: Language, path = '') =>
  withBase(lang === 'zh' ? 'zh/' + path : path);

const categories: Record<string, string> = {
  ワイン: '葡萄酒', ビール: '啤酒', 日本酒: '日本酒', 焼酎: '烧酒',
  ウイスキー: '威士忌', ジン: '金酒', その他: '其他', 未分類: '未分类',
};

export function ui(lang: Language) {
  const t = (ja: string, cn: string) => lang === 'zh' ? cn : ja;
  return {
    t,
    link: (path = '') => route(lang, path),
    category: (key: string) => t(key, categories[key] ?? key),
    volume: (number: number) => t(`第${number}巻`, `第${number}卷`),
    chapter: (number: number) => t(`第${number}話`, `第${number}话`),
    status: (key: Appearance['status']) => t(statusLabel(key), {
      confirmed: '已核对', uncertain: '酒款待确认', unreviewed: '尚未核对',
    }[key]),
  };
}

interface Paragraph { text: string; note?: string }
interface Translation {
  description?: Paragraph;
  tastingNotes: (Paragraph & { attribution: string })[];
  background: Paragraph[];
  versionNotes: Record<string, string>;
}

const translations: Record<string, Translation> = zh.products;
const translate = (dictionary: Record<string, string>, text: string) =>
  Object.hasOwn(dictionary, text) ? dictionary[text]! : text;

// Only localize text. The catalog owns IDs, numbers, source links and their order.
export function productCopy(original: Product, lang: Language) {
  const copy = translations[original.id];
  if (lang === 'ja' || !copy) return { product: original, fallback: lang === 'zh' };
  const paragraph = <T extends Paragraph>(source: T, translation?: Paragraph) => ({
    ...source,
    text: translation?.text ?? source.text,
    note: source.note ? translation?.note ?? source.note : undefined,
  });
  const product: Product = {
    ...original,
    specifications: Object.fromEntries(Object.entries(original.specifications).map(([key, spec]) =>
      [key, spec && {
        ...spec,
        label: translate(zh.labels, spec.label),
        value: translate(zh.values, spec.value),
        note: spec.note && translate(zh.notes, spec.note),
      }]
    )),
    description: original.description && paragraph(original.description, copy.description),
    tastingNotes: original.tastingNotes.map((entry, i) => ({
      ...paragraph(entry, copy.tastingNotes[i]),
      attribution: copy.tastingNotes[i]?.attribution ?? entry.attribution,
    })),
    background: original.background.map((entry, i) => paragraph(entry, copy.background[i])),
    specificationSources: original.specificationSources.map(source => ({
      ...source,
      versionNote: source.versionNote && (copy.versionNotes[source.id] ?? source.versionNote),
    })),
  };
  return { product, fallback: false };
}
