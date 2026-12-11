export const VIDEO_ACCEPT = 'video/*,.mkv,.avi,.mov,.flv,.wmv,.ts,.m4v,.webm,.3gp'
export const AUDIO_ACCEPT = 'audio/*,.m4a,.flac,.ogg,.opus,.wma,.aac,.wav,.mp3'

const VIDEO_EXT = /\.(mp4|m4v|mov|mkv|avi|webm|flv|wmv|ts|3gp|mpe?g)$/i

export function isVideoFile(file: File): boolean {
  return file.type.startsWith('video/') || (!file.type.startsWith('audio/') && VIDEO_EXT.test(file.name))
}
