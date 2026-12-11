import DataToClassPage from './DataToClassPage.tsx'

// Trang riêng cho các ngôn ngữ hay được tìm nhất; đều là cùng một công cụ với ngôn ngữ chọn sẵn.
export const JsonToJava = () => <DataToClassPage preset="java" />
export const JsonToCSharp = () => <DataToClassPage preset="cs" />
export const JsonToPython = () => <DataToClassPage preset="python" />
export const JsonToGo = () => <DataToClassPage preset="go" />
export const JsonToKotlin = () => <DataToClassPage preset="kotlin" />
export const JsonToSwift = () => <DataToClassPage preset="swift" />
export const JsonToSchema = () => <DataToClassPage preset="schema" />
