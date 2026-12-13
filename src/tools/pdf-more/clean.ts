import { PDFArray, PDFDict, PDFName, PDFNumber, PDFRef, PDFStream, type PDFDocument, type PDFObject, type PDFPage } from 'pdf-lib'

/**
 * Xoá mọi đối tượng không còn được tham chiếu từ trailer (Root, Info, Encrypt). pdf-lib ghi ra TẤT CẢ đối tượng
 * đã đọc, kể cả đối tượng mồ côi và phiên bản cũ trong các lần lưu nối tiếp — nên phải dọn thì nội dung đã che
 * hay thông tin đã xoá mới thật sự biến mất khỏi file.
 */
export function collectGarbage(doc: PDFDocument) {
  const ctx = doc.context
  const seen = new Set<PDFRef>()
  const stack: PDFObject[] = [ctx.trailerInfo.Root, ctx.trailerInfo.Info, ctx.trailerInfo.Encrypt].filter(
    (x): x is PDFObject => !!x,
  )
  while (stack.length > 0) {
    const obj = stack.pop()!
    if (obj instanceof PDFRef) {
      if (seen.has(obj)) continue
      seen.add(obj)
      const target = ctx.lookup(obj)
      if (target) stack.push(target)
    } else if (obj instanceof PDFDict) {
      for (const [, v] of obj.entries()) stack.push(v)
    } else if (obj instanceof PDFArray) {
      for (const v of obj.asArray()) stack.push(v)
    } else if (obj instanceof PDFStream) {
      stack.push(obj.dict)
    }
  }
  for (const [ref] of ctx.enumerateIndirectObjects()) {
    if (!seen.has(ref)) ctx.delete(ref)
  }
}

/** Xoá các trường form có ô (widget) nằm trên trang — giá trị của trường cũng là chữ có thể lộ. */
export function removeFormFieldsOn(doc: PDFDocument, page: PDFPage) {
  if (!doc.catalog.has(PDFName.of('AcroForm'))) return
  const annots = new Set(page.node.Annots()?.asArray() ?? [])
  const form = doc.getForm()
  for (const field of form.getFields()) {
    const here = field.acroField.getWidgets().some((w) => {
      const ref = doc.context.getObjectRef(w.dict)
      return w.P() === page.ref || (ref !== undefined && annots.has(ref))
    })
    if (!here) continue
    try {
      form.removeField(field)
    } catch {
      // trường hỏng: bỏ qua — ô của nó vẫn bị xoá cùng trang
    }
  }
}

/**
 * Xoá sạch nội dung trang nhưng GIỮ đối tượng trang (để liên kết, mục lục trỏ tới trang vẫn đúng), đặt lại thành
 * trang trắng `width × height` không xoay. Sau đó gọi `collectGarbage` để bỏ nội dung cũ khỏi file.
 */
export function wipePage(page: PDFPage, width: number, height: number) {
  const leaf = page.node
  for (const key of leaf.keys()) {
    const name = key.asString()
    if (name !== '/Type' && name !== '/Parent') leaf.delete(key)
  }
  const ctx = leaf.context
  leaf.set(PDFName.of('MediaBox'), ctx.obj([0, 0, width, height]))
  // Các thuộc tính này kế thừa được từ nút cha — đặt rõ để không bị CropBox/Rotate cũ áp lên
  leaf.set(PDFName.of('CropBox'), ctx.obj([0, 0, width, height]))
  leaf.set(PDFName.of('Rotate'), PDFNumber.of(0))
  leaf.set(PDFName.of('Resources'), ctx.obj({}))
}

/** Bỏ cây cấu trúc (tagged PDF): nó có thể chứa chữ thay thế (/Alt, /ActualText) của phần đã che. */
export function dropStructureTree(doc: PDFDocument) {
  for (const key of ['StructTreeRoot', 'MarkInfo']) doc.catalog.delete(PDFName.of(key))
}
