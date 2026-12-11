import { useCallback, useEffect, useRef, useState } from 'react'
import {
  cancelJob,
  CancelledError,
  MediaError,
  runJob,
  type JobContext,
  type JobOutput,
  type JobPlan,
} from './ffmpeg.ts'

export interface ResultFile {
  name: string
  url: string
  size: number
  mime: string
  blob: Blob
  label?: string
}

export type JobState =
  | { status: 'idle' }
  | { status: 'running'; stage: 'engine' | 'work'; progress: number }
  | { status: 'done'; results: ResultFile[] }
  | { status: 'error'; message: string; log?: string }

export function toResult(o: JobOutput): ResultFile {
  return {
    name: o.downloadName,
    url: URL.createObjectURL(o.blob),
    size: o.blob.size,
    mime: o.mime,
    blob: o.blob,
    label: o.label,
  }
}

/** Trạng thái + điều khiển cho một việc ffmpeg trên một trang công cụ. */
export function useJob() {
  const [state, setState] = useState<JobState>({ status: 'idle' })
  const urls = useRef<string[]>([])
  const running = useRef(false)

  const release = () => {
    urls.current.forEach((u) => URL.revokeObjectURL(u))
    urls.current = []
  }

  useEffect(
    () => () => {
      if (running.current) cancelJob()
      release()
    },
    [],
  )

  const run = useCallback(async (file: File, plan: (ctx: JobContext) => JobPlan) => {
    release()
    running.current = true
    setState({ status: 'running', stage: 'engine', progress: 0 })
    try {
      const outputs = await runJob(file, plan, {
        onStage: (stage) => setState({ status: 'running', stage, progress: 0 }),
        onProgress: (progress) => setState({ status: 'running', stage: 'work', progress }),
      })
      const results = outputs.map(toResult)
      urls.current = results.map((r) => r.url)
      setState({ status: 'done', results })
    } catch (e) {
      if (e instanceof CancelledError) setState({ status: 'idle' })
      else {
        setState({
          status: 'error',
          message: e instanceof Error ? e.message : String(e),
          log: e instanceof MediaError ? e.log : undefined,
        })
      }
    } finally {
      running.current = false
    }
  }, [])

  const cancel = useCallback(() => cancelJob(), [])

  const reset = useCallback(() => {
    if (running.current) cancelJob()
    release()
    setState({ status: 'idle' })
  }, [])

  return { state, run, cancel, reset }
}
