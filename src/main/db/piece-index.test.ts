import { describe, expect, it } from 'vitest'
import type { Piece } from '../../shared/piece.js'
import { openDatabase } from './open-database.js'
import { PieceIndex } from './piece-index.js'

function piece(id: string, sourceId: string, topics: string[] = []): Piece {
  return { id, sourceId, text: `text ${id}`, trace: { start: 0, end: 4, quote: 'text' }, topics }
}

describe('PieceIndex', () => {
  const index = (): PieceIndex => new PieceIndex(openDatabase())

  it('stores pieces with their trace and topics, read back by id', () => {
    const idx = index()
    idx.replaceSourcePieces('s1', [piece('p1', 's1', ['arch', 'storage'])])
    expect(idx.get('p1')).toEqual(piece('p1', 's1', ['arch', 'storage']))
    expect(idx.count()).toBe(1)
  })

  it('returns undefined for an unknown piece', () => {
    expect(index().get('nope')).toBeUndefined()
  })

  it('lists pieces by topic for browsing', () => {
    const idx = index()
    idx.replaceSourcePieces('s1', [piece('p1', 's1', ['arch']), piece('p2', 's1', ['storage'])])
    idx.replaceSourcePieces('s2', [piece('p3', 's2', ['arch'])])
    expect(
      idx
        .byTopic('arch')
        .map((p) => p.id)
        .sort(),
    ).toEqual(['p1', 'p3'])
    expect(idx.byTopic('storage').map((p) => p.id)).toEqual(['p2'])
    expect(idx.byTopic('none')).toEqual([])
  })

  it('replaces a source’s pieces (and their topics) on re-index, leaving others', () => {
    const idx = index()
    idx.replaceSourcePieces('s1', [piece('p1', 's1', ['t'])])
    idx.replaceSourcePieces('s2', [piece('p2', 's2')])
    // Re-index s1 with a different piece: p1 (and its topics) gone, p2 intact.
    idx.replaceSourcePieces('s1', [piece('p3', 's1')])
    expect(idx.get('p1')).toBeUndefined()
    expect(idx.get('p2')).toBeDefined()
    expect(idx.get('p3')).toBeDefined()
    expect(idx.count()).toBe(2)
  })
})
