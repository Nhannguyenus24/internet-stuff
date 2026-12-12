import { useCallback, useEffect, useState } from 'react'
import { t } from '../../i18n/index.ts'

/** Lý do không mở được thiết bị, viết cho người dùng đọc. */
export function mediaErrorMessage(e: unknown, kind: 'audio' | 'video'): string {
  if (!window.isSecureContext) {
    return t('Trình duyệt chỉ cho dùng micro/camera trên trang HTTPS hoặc localhost.')
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return t('Trình duyệt này không hỗ trợ truy cập micro/camera.')
  }
  const name = e instanceof DOMException ? e.name : ''
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return kind === 'audio'
        ? t('Bạn đã chặn quyền dùng micro. Bấm biểu tượng ổ khoá cạnh thanh địa chỉ để cho phép, rồi thử lại.')
        : t('Bạn đã chặn quyền dùng camera. Bấm biểu tượng ổ khoá cạnh thanh địa chỉ để cho phép, rồi thử lại.')
    case 'NotFoundError':
    case 'OverconstrainedError':
      return kind === 'audio' ? t('Không tìm thấy micro nào.') : t('Không tìm thấy camera nào (hoặc camera không hỗ trợ độ phân giải đã chọn).')
    case 'NotReadableError':
    case 'AbortError':
      return kind === 'audio'
        ? t('Micro đang bị ứng dụng khác chiếm hoặc bị lỗi phần cứng. Hãy đóng ứng dụng đó rồi thử lại.')
        : t('Camera đang bị ứng dụng khác chiếm (Zoom, Teams, Meet…) hoặc bị lỗi phần cứng. Hãy đóng ứng dụng đó rồi thử lại.')
    default:
      return e instanceof Error ? e.message : String(e)
  }
}

export const stopStream = (s: MediaStream | null) => s?.getTracks().forEach((tr) => tr.stop())

/** Danh sách thiết bị theo loại; tự cập nhật khi cắm/rút. Tên thiết bị chỉ có sau khi đã cấp quyền. */
export function useDevices(kind: MediaDeviceKind): { devices: MediaDeviceInfo[]; refresh: () => void } {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const refresh = useCallback(() => {
    navigator.mediaDevices
      ?.enumerateDevices()
      .then((list) => setDevices(list.filter((d) => d.kind === kind && d.deviceId)))
      .catch(() => {})
  }, [kind])
  useEffect(() => {
    refresh()
    const md = navigator.mediaDevices
    md?.addEventListener('devicechange', refresh)
    return () => md?.removeEventListener('devicechange', refresh)
  }, [refresh])
  return { devices, refresh }
}

export const deviceLabel = (d: MediaDeviceInfo, i: number, kind: 'audio' | 'video') =>
  d.label || (kind === 'audio' ? t('Micro {n}', { n: i + 1 }) : t('Camera {n}', { n: i + 1 }))
