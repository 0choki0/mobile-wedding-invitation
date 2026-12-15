import { randomBytes } from 'node:crypto'

export function createJobQueue({ sanitize = String, onActive = () => {}, maxPending = 6 } = {}) {
  const jobs = [], pending = []
  let active = null
  function pump() {
    if (active || !pending.length) return
    const { job, action } = pending.shift()
    active = job; job.status = 'running'; job.startedAt = new Date().toISOString(); onActive(job)
    const log = text => { job.log = (job.log + sanitize(text)).slice(-30000) }
    Promise.resolve().then(() => action(log)).then(result => {
      job.status = 'success'; job.result = result
    }).catch(error => {
      job.status = 'error'; job.error = sanitize(error.message); log('\n' + job.error)
    }).finally(() => {
      job.finishedAt = new Date().toISOString(); active = null; onActive(null); pump()
    })
  }
  return {
    jobs,
    get waiting() { return pending.length },
    add(type, action) {
      if (pending.length >= maxPending) throw new Error('대기 중인 요청이 많습니다. 앞선 작업이 끝나면 다시 시도해주세요.')
      const job = { id: randomBytes(10).toString('hex'), type, status: 'queued', log: '', submittedAt: new Date().toISOString() }
      jobs.unshift(job)
      while (jobs.length > 30 && !['queued', 'running'].includes(jobs.at(-1).status)) jobs.pop()
      pending.push({ job, action }); pump()
      return job
    }
  }
}
