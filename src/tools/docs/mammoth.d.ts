// Bản dựng sẵn cho trình duyệt của mammoth (không kéo theo module Node).
declare module 'mammoth/mammoth.browser.min.js' {
  interface MammothMessage {
    type: 'warning' | 'error'
    message: string
  }
  interface MammothResult {
    value: string
    messages: MammothMessage[]
  }
  const mammoth: {
    convertToHtml(input: { arrayBuffer: ArrayBuffer }, options?: object): Promise<MammothResult>
  }
  export default mammoth
}
