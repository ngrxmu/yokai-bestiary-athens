import test from 'node:test'
import assert from 'node:assert/strict'
import { useAccount, read, write } from '../public/storage.js'

test('同一浏览器内的账号各自保存牌组、设置、档案、战绩和房间，保留独立版数据', () => {
  const store = new Map()
  const storage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  }
  for (const key of ['athensTrialDecks', 'athensSettings', 'athensProfile', 'athensHistory', 'athensRoom', 'athensResume']) {
    write(key, 'local', storage)
    useAccount({ id: '1' })
    assert.equal(read(key, null, storage), null)
    write(key, 'first', storage)
    useAccount({ id: '2' })
    assert.equal(read(key, null, storage), null)
    write(key, 'second', storage)
    write(key, null, storage)
    useAccount({ id: '1' })
    assert.equal(read(key, null, storage), 'first')
    useAccount(null)
    assert.equal(read(key, null, storage), 'local')
    assert.equal(store.get(key), '"local"')
  }
})
