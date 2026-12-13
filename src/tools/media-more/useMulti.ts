import { useCallback, useEffect, useRef, useState } from 'react'
import { CancelledError, MediaError } from '../media/ffmpeg.ts'
import { toResult, type ResultFile } from '../media/useJob.ts'
import { cancelMulti, releaseMulti, runMulti, type MultiContext, type MultiPlan, type MultiStage } from './ffmpeg.ts'

export type MultiState =
  | { status: 'idle' }
  | { status: 'running'; stage: MultiStage; progress: number }
  | { status: 'done'; results: ResultFile[] }
  | { status: 'error'; message: string; log?: string }

/** Trạng thái + điều khiển cho một việc ffmpeg nhiều file nguồn. */
export function useMulti() {
  const [state, setState] = useState<MultiState>({ status: 'idle' })
  const urls = useRef<string[]>([])
  const running = useRef(false)

  const release = () => {
    urls.current.forEach((u) => URL.revokeObjectURL(u))
    urls.current = []
  }

  useEffect(
    () => () => {
      if (running.current) cancelMulti()
      else releaseMulti()
      release()
    },
    [],
  )

  const run = useCallback(
    async (files: File[], plan: (ctx: MultiContext, onPrepare: (f: number) => void) => MultiPlan | Promise<MultiPlan>) => {
      release()
      running.current = true
      let stage: MultiStage = 'engine'
      setState({ status: 'running', stage, progress: 0 })
      try {
        const outputs = await runMulti(files, plan, {
          onStage: (s) => {
            stage = s
            setState({ status: 'running', stage: s, progress: 0 })
          },
          onProgress: (progress) => setState({ status: 'running', stage, progress }),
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
    },
    [],
  )

  const cancel = useCallback(() => cancelMulti(), [])

  const reset = useCallback(() => {
    if (running.current) cancelMulti()
    release()
    setState({ status: 'idle' })
  }, [])

  return { state, run, cancel, reset }
}
