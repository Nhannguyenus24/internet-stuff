// onnxruntime-web khai báo kiểu ở types.d.ts nhưng trường "exports" không trỏ tới, nên TypeScript không tự tìm thấy
declare module 'onnxruntime-web' {
  export * from 'onnxruntime-common'
}
