// Compile → Word (.docx). Walks the Markdown structure (via marked's lexer) and builds real
// Word headings, paragraphs, lists, quotes, tables and embedded images.
import fs from 'node:fs/promises';
import path from 'node:path';
import { Lexer, type Token, type Tokens } from 'marked';
import { imageSize } from 'image-size';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type ParagraphChild,
} from 'docx';
import { abs } from './project';
import { bodyMarkdown, type CompileOptions, type Item } from './compile';
import { resolveFromDocPosix } from './pathsPosix';
import { WIKI_LINK } from './links';

const HEADINGS = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6];
const DOCX_IMG: Record<string, 'png' | 'jpg' | 'gif' | 'bmp'> = { '.png': 'png', '.jpg': 'jpg', '.jpeg': 'jpg', '.gif': 'gif', '.bmp': 'bmp' };
const MAX_W = 560; // points-ish width that fits a portrait page

type Style = { bold?: boolean; italics?: boolean; strike?: boolean; code?: boolean };
type Ctx = { root: string; docPath: string };

async function imageRun(ctx: Ctx, href: string, alt: string): Promise<ParagraphChild> {
  const rel = resolveFromDocPosix(ctx.docPath, href);
  const type = DOCX_IMG[path.extname(rel).toLowerCase()];
  if (!type || /^[a-z]+:/i.test(href)) return new TextRun({ text: `[image: ${alt || path.basename(rel)}]`, italics: true });
  try {
    const data = await fs.readFile(abs(ctx.root, rel));
    const dim = imageSize(data);
    const w = Math.min(MAX_W, dim.width ?? MAX_W);
    const h = Math.round(((dim.height ?? w) / (dim.width ?? w)) * w);
    return new ImageRun({ type, data, transformation: { width: w, height: h }, altText: { name: alt || 'image', description: alt, title: alt } });
  } catch {
    return new TextRun({ text: `[missing image: ${rel}]`, italics: true });
  }
}

async function inline(tokens: Token[] | undefined, ctx: Ctx, style: Style = {}): Promise<ParagraphChild[]> {
  const out: ParagraphChild[] = [];
  for (const t of tokens ?? []) {
    switch (t.type) {
      case 'strong':
        out.push(...(await inline((t as Tokens.Strong).tokens, ctx, { ...style, bold: true })));
        break;
      case 'em':
        out.push(...(await inline((t as Tokens.Em).tokens, ctx, { ...style, italics: true })));
        break;
      case 'del':
        out.push(...(await inline((t as Tokens.Del).tokens, ctx, { ...style, strike: true })));
        break;
      case 'codespan':
        out.push(new TextRun({ text: (t as Tokens.Codespan).text, font: 'Consolas', ...style }));
        break;
      case 'link':
        out.push(...(await inline((t as Tokens.Link).tokens, ctx, style)));
        break;
      case 'image':
        out.push(await imageRun(ctx, (t as Tokens.Image).href, (t as Tokens.Image).text));
        break;
      case 'br':
        out.push(new TextRun({ text: '', break: 1 }));
        break;
      case 'text': {
        const tt = t as Tokens.Text;
        if (tt.tokens?.length) out.push(...(await inline(tt.tokens, ctx, style)));
        else out.push(new TextRun({ text: decode(tt.text), bold: style.bold, italics: style.italics, strike: style.strike }));
        break;
      }
      case 'escape':
        out.push(new TextRun({ text: (t as Tokens.Escape).text, ...style }));
        break;
      default:
        if ('text' in t && typeof t.text === 'string') out.push(new TextRun({ text: decode(t.text), ...style }));
    }
  }
  return out;
}

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

async function blocks(tokens: Token[], ctx: Ctx, baseLevel: number, quote = false, listLevel = 0): Promise<(Paragraph | Table)[]> {
  const out: (Paragraph | Table)[] = [];
  const indent = quote ? { left: 480 } : undefined;
  for (const t of tokens) {
    switch (t.type) {
      case 'heading': {
        const h = t as Tokens.Heading;
        out.push(new Paragraph({ heading: HEADINGS[Math.min(5, baseLevel + h.depth - 1)], children: await inline(h.tokens, ctx) }));
        break;
      }
      case 'paragraph':
        out.push(new Paragraph({ children: await inline((t as Tokens.Paragraph).tokens, ctx, quote ? { italics: true } : {}), indent, spacing: { after: 160 } }));
        break;
      case 'blockquote':
        out.push(...(await blocks((t as Tokens.Blockquote).tokens, ctx, baseLevel, true, listLevel)));
        break;
      case 'list': {
        const l = t as Tokens.List;
        for (const item of l.items) {
          const [first, ...rest] = item.tokens;
          const runs = first && (first.type === 'text' || first.type === 'paragraph') ? await inline((first as Tokens.Text).tokens ?? [first], ctx) : [];
          out.push(
            new Paragraph({
              children: runs,
              ...(l.ordered ? { numbering: { reference: 'gs-numbers', level: Math.min(listLevel, 2) } } : { bullet: { level: Math.min(listLevel, 2) } }),
            }),
          );
          const restTokens = first && (first.type === 'text' || first.type === 'paragraph') ? rest : item.tokens;
          for (const r of restTokens) {
            if (r.type === 'list') out.push(...(await blocks([r], ctx, baseLevel, quote, listLevel + 1)));
            else out.push(...(await blocks([r], ctx, baseLevel, quote, listLevel)));
          }
        }
        break;
      }
      case 'code':
        for (const line of (t as Tokens.Code).text.split('\n')) out.push(new Paragraph({ children: [new TextRun({ text: line, font: 'Consolas', size: 19 })] }));
        break;
      case 'hr':
        out.push(new Paragraph({ children: [], border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'BBBBBB', space: 1 } } }));
        break;
      case 'table': {
        const tb = t as Tokens.Table;
        const cell = async (c: Tokens.TableCell, header: boolean) =>
          new TableCell({ children: [new Paragraph({ children: await inline(c.tokens, ctx, header ? { bold: true } : {}) })] });
        const rows = [new TableRow({ tableHeader: true, children: await Promise.all(tb.header.map((c) => cell(c, true))) })];
        for (const r of tb.rows) rows.push(new TableRow({ children: await Promise.all(r.map((c) => cell(c, false))) }));
        out.push(new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } }));
        out.push(new Paragraph({ children: [] }));
        break;
      }
      case 'html':
        // Inline HTML like <br> from string tables: keep the text only.
        if ((t as Tokens.HTML).text.replace(/<[^>]+>/g, '').trim()) out.push(new Paragraph({ children: [new TextRun((t as Tokens.HTML).text.replace(/<[^>]+>/g, ''))] }));
        break;
      case 'space':
        break;
      default:
        if ('text' in t && typeof t.text === 'string' && t.text.trim()) out.push(new Paragraph({ children: [new TextRun(decode(t.text))] }));
    }
  }
  return out;
}

export async function buildDocx(root: string, items: Item[], opts: CompileOptions, projectTitle: string): Promise<Buffer> {
  const children: (Paragraph | Table)[] = [];
  if (opts.titlePage) {
    children.push(
      new Paragraph({ children: [], spacing: { before: 3600 } }),
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: projectTitle, bold: true, size: 64 })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `Compiled ${new Date().toLocaleDateString()}`, color: '777777' })] }),
    );
  }
  let first = true;
  for (const it of items) {
    if (it.kind === 'folder') {
      const brk = opts.pageBreaks && it.depth === 0 && (!first || opts.titlePage);
      children.push(new Paragraph({ heading: HEADINGS[Math.min(5, it.depth)], pageBreakBefore: brk, children: [new TextRun(it.title)] }));
      first = false;
      continue;
    }
    const d = it.doc;
    children.push(new Paragraph({ heading: HEADINGS[Math.min(5, it.depth)], children: [new TextRun(d.meta.title)] }));
    if (opts.synopsis && d.meta.synopsis) children.push(new Paragraph({ children: [new TextRun({ text: String(d.meta.synopsis), italics: true, color: '666666' })] }));
    const md = bodyMarkdown(d).replace(WIKI_LINK, (_m, t: string, l?: string) => (l ?? t).trim());
    children.push(...(await blocks(new Lexer({ gfm: true }).lex(md), { root, docPath: d.path }, Math.min(5, it.depth + 1))));
  }
  const doc = new Document({
    creator: 'GitScribe',
    title: projectTitle,
    styles: { default: { document: { run: { font: 'Georgia', size: 23 } } } },
    numbering: {
      config: [
        {
          reference: 'gs-numbers',
          levels: [0, 1, 2].map((level) => ({ level, format: 'decimal' as const, text: `%${level + 1}.`, alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } } })),
        },
      ],
    },
    sections: [{ children }],
  });
  return Packer.toBuffer(doc);
}
