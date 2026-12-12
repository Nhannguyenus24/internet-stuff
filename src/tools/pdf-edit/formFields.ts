import {
  PDFBool,
  PDFCheckBox,
  PDFDropdown,
  PDFName,
  PDFOptionList,
  PDFRadioGroup,
  PDFTextField,
  StandardFonts,
  type PDFDocument,
} from 'pdf-lib'

export type FieldInfo =
  | { name: string; kind: 'text'; value: string; multiline: boolean; maxLength?: number }
  | { name: string; kind: 'check'; value: boolean }
  | { name: string; kind: 'choice'; value: string; options: string[] }

export type FieldValues = Record<string, string | boolean>

/** Các ô của form PDF (AcroForm) mà người dùng điền được; bỏ qua ô chỉ đọc, nút bấm, ô chữ ký. */
export function readFields(doc: PDFDocument): FieldInfo[] {
  let fields
  try {
    fields = doc.getForm().getFields()
  } catch {
    return []
  }
  const out: FieldInfo[] = []
  for (const f of fields) {
    try {
      if (f.isReadOnly()) continue
      const name = f.getName()
      if (f instanceof PDFTextField) {
        out.push({
          name,
          kind: 'text',
          value: f.getText() ?? '',
          multiline: f.isMultiline(),
          maxLength: f.getMaxLength(),
        })
      } else if (f instanceof PDFCheckBox) {
        out.push({ name, kind: 'check', value: f.isChecked() })
      } else if (f instanceof PDFDropdown || f instanceof PDFOptionList) {
        out.push({ name, kind: 'choice', value: f.getSelected()[0] ?? '', options: f.getOptions() })
      } else if (f instanceof PDFRadioGroup) {
        out.push({ name, kind: 'choice', value: f.getSelected() ?? '', options: f.getOptions() })
      }
    } catch {
      // ô hỏng: bỏ qua
    }
  }
  return out
}

/**
 * Điền giá trị vào form. Ô có ký tự ngoài bảng mã của Helvetica (vd tiếng Việt có dấu) không tự vẽ
 * được hình hiển thị → bật NeedAppearances để trình đọc PDF tự vẽ lại. Trả về true nếu cần lưu với
 * `updateFieldAppearances: false`.
 */
export async function fillFields(doc: PDFDocument, values: FieldValues): Promise<boolean> {
  const form = doc.getForm()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  let needAppearances = false
  for (const [name, value] of Object.entries(values)) {
    let f
    try {
      f = form.getField(name)
    } catch {
      continue
    }
    try {
      if (f instanceof PDFTextField && typeof value === 'string') {
        f.setText(value || undefined)
        try {
          f.updateAppearances(font)
        } catch {
          needAppearances = true
        }
      } else if (f instanceof PDFCheckBox) {
        if (value) f.check()
        else f.uncheck()
      } else if ((f instanceof PDFDropdown || f instanceof PDFOptionList) && typeof value === 'string') {
        if (value) f.select(value)
        else f.clear()
        try {
          f.updateAppearances(font)
        } catch {
          needAppearances = true
        }
      } else if (f instanceof PDFRadioGroup && typeof value === 'string') {
        if (value) f.select(value)
        else f.clear()
      }
    } catch {
      needAppearances = true
    }
  }
  if (needAppearances) form.acroForm.dict.set(PDFName.of('NeedAppearances'), PDFBool.True)
  return needAppearances
}
