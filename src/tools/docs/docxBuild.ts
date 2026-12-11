import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx'
import type { PdfText } from './pdfText.ts'

const HEADINGS = {
  1: HeadingLevel.HEADING_1,
  2: HeadingLevel.HEADING_2,
  3: HeadingLevel.HEADING_3,
} as const

export interface DocxOptions {
  /** Bắt đầu mỗi trang PDF trên một trang Word mới */
  keepPageBreaks: boolean
}

export async function buildDocx(pdf: PdfText, o: DocxOptions): Promise<Blob> {
  const children: Paragraph[] = []
  let firstPageWithContent = true
  for (const page of pdf.pages) {
    page.blocks.forEach((block, i) => {
      children.push(
        new Paragraph({
          heading: block.kind === 'heading' ? HEADINGS[block.level ?? 3] : undefined,
          pageBreakBefore: o.keepPageBreaks && i === 0 && !firstPageWithContent,
          spacing: { after: 160 },
          children: block.runs.map(
            (r) =>
              new TextRun({
                text: r.text,
                // tiêu đề đã có kiểu Heading của Word lo phần đậm
                bold: (r.bold && block.kind !== 'heading') || undefined,
                italics: r.italic || undefined,
              }),
          ),
        }),
      )
    })
    if (page.blocks.length > 0) firstPageWithContent = false
  }
  const doc = new Document({
    title: pdf.title || undefined,
    creator: pdf.author || undefined,
    sections: [{ children }],
  })
  const blob = await Packer.toBlob(doc)
  return new Blob([blob], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })
}
